// app/auth/callback/page.tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
// 경로 수정: @ 대신 상대 경로 사용 (안전빵)
import { supabase } from '../../../lib/supabase'; 
// 타입 추가: Supabase에서 제공하는 타입을 가져옵니다.
import { AuthChangeEvent, Session } from '@supabase/supabase-js';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    // 변수 뒤에 : 타입 을 붙여서 에러를 없앱니다.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        router.replace('/dashboard');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="text-center">
        <h2 className="text-xl font-bold text-gray-700">로그인 처리 중...</h2>
        <p className="text-gray-500">잠시만 기다려 주세요.</p>
      </div>
    </div>
  );
}