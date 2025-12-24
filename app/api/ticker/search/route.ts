import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = decodeURIComponent(searchParams.get('query') || '');

  if (!query) return NextResponse.json({ error: '검색어 필요' });

  try {
    let candidates: any[] = [];

    // ---------------------------------------------------------
    // 1단계: 다음(Daum) 증권 검색 (한국 주식/ETF 검색용 ⭐)
    // ---------------------------------------------------------
    try {
      const daumUrl = `https://finance.daum.net/api/search/stocks?q=${encodeURIComponent(query)}`;
      
      const resDaum = await fetch(daumUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36',
          'Referer': 'https://finance.daum.net/' // 다음은 이 헤더가 필수입니다
        }
      });

      if (resDaum.ok) {
        const dataDaum = await resDaum.json();
        // dataDaum.data 배열에 결과가 있음
        if (dataDaum.data && dataDaum.data.length > 0) {
          const daumResults = dataDaum.data.map((item: any) => {
            // item.symbolCode: "A005930" (A가 붙어있음)
            // item.name: "삼성전자"
            // item.market: "KOSPI" or "KOSDAQ"
            
            // 1. 티커 변환 (A 제거)
            const rawCode = item.symbolCode.replace('A', '');
            
            // 2. 야후 파이낸스용 접미사(.KS / .KQ) 붙이기
            let yahooTicker = rawCode;
            if (item.market === 'KOSPI') yahooTicker = `${rawCode}.KS`;
            else if (item.market === 'KOSDAQ') yahooTicker = `${rawCode}.KQ`;

            return {
              ticker: yahooTicker,
              name: item.name,
              exch: item.market
            };
          });
          candidates = [...candidates, ...daumResults];
        }
      }
    } catch (e) {
      console.error('Daum search error:', e);
    }

    // ---------------------------------------------------------
    // 2단계: 야후 파이낸스 (미국 주식 검색용)
    // ---------------------------------------------------------
    // 한국어 검색 결과가 3개 미만이거나, 영어가 포함된 경우 야후도 찾아봄
    if (candidates.length < 3) {
      try {
        const yahooUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=5&newsCount=0`;
        const resYahoo = await fetch(yahooUrl, {
           headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        const dataYahoo = await resYahoo.json();

        if (dataYahoo.quotes && dataYahoo.quotes.length > 0) {
          const yahooResults = dataYahoo.quotes
            .filter((q: any) => q.quoteType === 'EQUITY' || q.quoteType === 'ETF')
            .map((q: any) => ({
              ticker: q.symbol,
              name: q.shortname || q.longname || q.symbol,
              exch: q.exchDisp || 'US'
            }));
          
          // 중복 제거 후 추가
          const existingTickers = new Set(candidates.map(c => c.ticker));
          yahooResults.forEach((y: any) => {
            if (!existingTickers.has(y.ticker)) {
              candidates.push(y);
            }
          });
        }
      } catch (e) {
        // 야후 실패시 무시
      }
    }

    return NextResponse.json({ candidates });

  } catch (error) {
    console.error('Search API Error:', error);
    return NextResponse.json({ error: 'API 호출 실패' });
  }
}