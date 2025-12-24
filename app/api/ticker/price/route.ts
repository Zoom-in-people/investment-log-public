import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tickers } = body; // ["TQQQ", "005930.KS"]

    if (!tickers || tickers.length === 0) return NextResponse.json({ prices: {} });

    const prices: any = {};

    // 야후는 여러 개를 한 번에 요청하면 잘 막히므로, 하나씩 병렬로 요청합니다.
    const promises = tickers.map(async (ticker: string) => {
      try {
        // v8 차트 API 사용 (가장 안정적)
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`;
        
        const res = await fetch(url, {
          next: { revalidate: 60 }, // 1분 캐시
          headers: {
             'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
          }
        });

        const data = await res.json();
        const result = data.chart.result[0];
        
        // 현재가 (regularMarketPrice) 추출
        const price = result.meta.regularMarketPrice;
        
        // 가격이 있으면 저장
        if (price) {
          prices[ticker] = price;
        }
      } catch (e) {
        console.error(`Error fetching ${ticker}:`, e);
        // 실패해도 다른 종목은 계속 진행
      }
    });

    // 모든 요청이 끝날 때까지 기다림
    await Promise.all(promises);

    return NextResponse.json({ prices });

  } catch (error) {
    console.error('Price API Error:', error);
    return NextResponse.json({ prices: {} });
  }
}