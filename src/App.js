import React, { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import './App.css';

function App() {
  const [data, setData] = useState({
    '2026-07': {
      budget: 760301,
      transactions: [
        { date: '2026-07-22', amount: 700000, merchant: '월세', category: '고정비', card: '현대' },
        { date: '2026-07-22', amount: 600000, merchant: '투자', category: '투자', card: '현대' },
        { date: '2026-07-24', amount: 7500, merchant: '스타벅스', category: '카페', card: '삼성' },
        { date: '2026-07-24', amount: 12000, merchant: '한끼밥상', category: '외식', card: '삼성' },
        { date: '2026-07-25', amount: 3301, merchant: '마트', category: '마트', card: '삼성' },
      ]
    }
  });

  const [selectedMonth, setSelectedMonth] = useState(null);
  const [messageInput, setMessageInput] = useState('');
  const [parseError, setParseError] = useState('');
  const [loading, setLoading] = useState(false);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const parseKakaoMessage = async (message) => {
    try {
      setLoading(true);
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
        console.error('API Error:', result.error);
        return null;
      }

      const content = result.content[0].text;
      const jsonMatch = content.match(/\{[^}]+\}/);
      
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return null;
    } catch (error) {
      console.error('파싱 실패:', error);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleAddTransaction = async () => {
    if (!messageInput.trim()) {
      setParseError('메시지를 입력해주세요');
      return;
    }

    setParseError('');
    const parsed = await parseKakaoMessage(messageInput);

    if (!parsed) {
      setParseError('메시지를 파싱할 수 없습니다. 은행 카톡 메시지를 확인해주세요.');
      return;
    }

    const newTransaction = {
      date: parsed.date || new Date().toISOString().slice(0, 10),
      amount: parsed.amount || 0,
      merchant: parsed.merchant || '미상',
      category: parsed.category || '기타',
      card: parsed.card || '기타'
    };

    setData(prev => ({
      ...prev,
      [currentMonth]: {
        ...prev[currentMonth] || { budget: 760301, transactions: [] },
        transactions: [...(prev[currentMonth]?.transactions || []), newTransaction]
      }
    }));

    setMessageInput('');
  };

  const getMonthStats = (month) => {
    const monthData = data[month];
    if (!monthData) return null;

    const total = monthData.transactions.reduce((sum, t) => sum + t.amount, 0);
    const remaining = monthData.budget - total;
    const percentage = Math.round((total / monthData.budget) * 100);

    return { total, remaining, percentage };
  };

  const getCategoryBreakdown = (month) => {
    const monthData = data[month];
    if (!monthData) return [];

    const categories = {};
    monthData.transactions.forEach(t => {
      categories[t.category] = (categories[t.category] || 0) + t.amount;
    });

    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  };

  const getTop5 = (month) => {
    const monthData = data[month];
    if (!monthData) return [];
    return [...monthData.transactions]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  };

  const currentStats = getMonthStats(currentMonth);
  const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#4a3aa7'];

  return (
    <div className="container">
      <div className="header">
        <h1>가계부</h1>
        <p>당신의 재정 현황을 한눈에 확인하세요</p>
      </div>

      <div className="input-box">
        <label className="input-label">💬 카톡 메시지 붙여넣기</label>
        <textarea
          value={messageInput}
          onChange={(e) => setMessageInput(e.target.value)}
          placeholder="은행 카톡 메시지를 여기 붙여넣으세요..."
          className="message-input"
        />
        {parseError && <p className="error">⚠️ {parseError}</p>}
        <button
          onClick={handleAddTransaction}
          disabled={loading}
          className="add-btn"
        >
          {loading ? '처리 중...' : '+ 추가'}
        </button>
      </div>

      {!selectedMonth && (
        <>
          {currentStats && (
            <div className="summary-cards">
              <div className="card">
                <p className="card-label">총 사용</p>
                <p className="card-value">{currentStats.total.toLocaleString()}원</p>
              </div>
              <div className="card">
                <p className="card-label">사용률</p>
                <p className="card-value" style={{ color: '#2a78d6' }}>
                  {currentStats.percentage}%
                </p>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: Math.min(currentStats.percentage, 100) + '%' }}
                  />
                </div>
              </div>
              <div className="card">
                <p className="card-label">남은 예산</p>
                <p className="card-value">{Math.max(currentStats.remaining, 0).toLocaleString()}원</p>
              </div>
            </div>
          )}

          <div className="month-section">
            <h3>📅 이전 내역</h3>
            <div className="month-buttons">
              {Object.keys(data).sort().reverse().map(month => {
                const stats = getMonthStats(month);
                return (
                  <button
                    key={month}
                    onClick={() => setSelectedMonth(month)}
                    className="month-btn"
                  >
                    {month} · {stats?.percentage}%
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {selectedMonth && (
        <div className="detail-view">
          <button
            onClick={() => setSelectedMonth(null)}
            className="back-btn"
          >
            ← 돌아가기
          </button>

          <h2 className="month-title">{selectedMonth} 가계부</h2>

          {getMonthStats(selectedMonth) && (
            <div className="section">
              <div className="detail-summary">
                <div>
                  <p className="card-label">총 사용</p>
                  <p className="card-value">
                    {getMonthStats(selectedMonth).total.toLocaleString()}원
                  </p>
                </div>
                <div>
                  <p className="card-label">남은 예산</p>
                  <p className="card-value" style={{ color: '#1baf7a' }}>
                    {Math.max(getMonthStats(selectedMonth).remaining, 0).toLocaleString()}원
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="section">
            <h3>🏆 Top 5 사용처</h3>
            <div className="top5-list">
              {getTop5(selectedMonth).map((item, idx) => (
                <div key={idx} className="top5-item">
                  <div>
                    <p className="top5-name">{idx + 1}. {item.merchant}</p>
                    <p className="top5-category">{item.category}</p>
                  </div>
                  <p className="top5-amount">{item.amount.toLocaleString()}원</p>
                </div>
              ))}
            </div>
          </div>

          <div className="section">
            <h3>📋 거래 내역</h3>
            <div className="transaction-list">
              {data[selectedMonth]?.transactions
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .map((item, idx) => (
                  <div key={idx} className="transaction-item">
                    <div className="transaction-info">
                      <p className="transaction-name">{item.merchant}</p>
                      <p className="transaction-meta">
                        {item.date} · {item.category}
                      </p>
                    </div>
                    <p className="transaction-amount">
                      -{item.amount.toLocaleString()}원
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
