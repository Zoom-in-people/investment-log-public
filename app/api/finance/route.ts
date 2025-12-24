import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // 1. 무료 환율 API (Frankfurter)를 사용합니다. (별도 키 필요 없음)
    // next: { revalidate: 3600 } -> 1시간마다 갱신 (너무 자주 부르면 차단될 수 있음)
    const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=KRW', {
      next: { revalidate: 3600 } 
    });

    if (!res.ok) {
      throw new Error('API 호출 실패');
    }

    const data = await res.json();
    
    // 2. 받아온 데이터에서 KRW 값을 꺼냅니다.
    const rate = data.rates.KRW;

    return NextResponse.json({ rate });

  } catch (error) {
    console.error('환율 조회 실패:', error);
    // 3. 만약 이 API도 실패하면 0을 보내서 로딩중 표시가 계속 뜨거나 0으로 나오게 함
    return NextResponse.json({ rate: 0 }); 
  }
}