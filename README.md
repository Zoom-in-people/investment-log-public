# 📈 심플 투자 기록장 (Lite Version)

복잡한 기능은 빼고, 핵심만 남긴 주식 투자 기록 앱입니다.
내 Supabase와 연동하여 데이터를 안전하게 관리하세요.

## ✨ 주요 기능
- 💰 **자산 대시보드:** 총 자산, 수익률, 환율 연동, 목표 달성 그래프
- 📝 **투자 기록:** 주식 매수/매도/배당 기록, 입출금 내역 관리
- 📊 **자동 계산:** 포트폴리오 비중 차트, 자산 성장 그래프
- 📱 **모바일 최적화:** 앱처럼 사용 가능한 PWA 지원
- 💾 **데이터 백업:** 엑셀(CSV) 다운로드 지원

## 🚀 내 것으로 만들기 (설치 방법)

이 프로젝트는 **Vercel**을 통해 무료로 배포하여 사용할 수 있습니다.

### 1. Supabase 설정 (데이터베이스)
1. [Supabase](https://supabase.com/) 가입 및 새 프로젝트 생성.
2. **SQL Editor** 메뉴에서 `schema.sql` 파일 내용을 복사해 실행(Run).
3. **Project Settings -> API** 에서 `URL`과 `anon public key` 복사해두기.
4. **Authentication -> Providers** 에서 **Google** 활성화 (선택사항) 또는 Email 로그인 사용.

### 2. Vercel 배포 (웹사이트 만들기)
아래 버튼을 누르면 자동으로 내 Vercel 계정에 복사됩니다.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZoom-in-people%2Finvestment-log-public&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY)

1. 위 버튼 클릭 후 GitHub 로그인.
2. 저장소 이름 설정 후 **Create**.
3. 아까 복사한 Supabase 정보 입력 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. **Deploy** 클릭하면 끝!

---
Made by Zoom-in-people