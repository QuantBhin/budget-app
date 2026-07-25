export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ error: 'API key not configured' });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `은행 카톡 메시지를 파싱해서 JSON으로만 반환해줘.

메시지:
${message}

추출할 정보:
- amount: 금액을 숫자로만 (예: 1800, 59603, 7500)
- merchant: 가맹점명/사용처 (예: 주식회사 케이밴코리, 네이버페이, 스타벅스)
- card: 카드사 (KB국민카드면 "국민", 삼성카드면 "삼성", 현대카드면 "현대")
- date: 날짜 (YYYY-MM-DD 형식, 2026년 기준. 예: 07/24 18:55 → 2026-07-24, 07/22 21:42 → 2026-07-22)

카테고리 자동 판단 (가맹점명으로 판단):
- 카페: 스타벅스, 커피, 카페, 아메리카노 등
- 외식: 음식점, 식당, 밥, 라면, 한끼밥상, 한끼마당 등
- 마트: 마트, 편의점, CU, GS25 등
- 고정비: 월세, 전기료, 가스료, 인터넷료, 핸드폰료 등
- 투자: 주식, 펀드, ETF, 암호화폐 등
- 기타: 위에 해당 안 하는 것

응답 형식 (JSON만, 다른 텍스트 없음):
{"amount": 1800, "merchant": "주식회사 케이밴코리", "category": "기타", "card": "국민"}

주의:
- KB국민카드: "KB국민체크(4054)" 또는 "KB국민카드" → card: "국민"
- 삼성카드: "삼성2686" 또는 "삼성카드" → card: "삼성"
- 현대카드: "현대카드" → card: "현대"
- 금액에는 "원", "개월" 같은 단위 제거하고 숫자만
- 누적금액은 무시하고 이번 거래 금액만 추출`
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
