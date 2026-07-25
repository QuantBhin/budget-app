export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `은행 카톡 메시지에서 다음을 추출해서 JSON으로만 반환해줘:
- amount (숫자로만, 예: 7500)
- merchant (가맹점명)
- card (카드사: 현대 or 삼성 or 기타)
- date (날짜, YYYY-MM-DD)

메시지:
${message}

응답 형식만:
{"amount": 7500, "merchant": "스타벅스", "category": "카페", "card": "삼성"}

카테고리는 자동 판단: 카페, 외식, 마트, 고정비, 투자, 기타`
        }]
      })
    });

    const result = await response.json();
    
    if (result.error) {
      return res.status(500).json({ error: 'Claude API error', details: result.error });
    }

    const content = result.content[0].text;
    const jsonMatch = content.match(/\{[^}]+\}/);

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return res.status(200).json(parsed);
    }

    return res.status(400).json({ error: 'Could not parse message' });
  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
