import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "내 투자 장부",
  description: "나만의 투자 자산 관리 대시보드",
  manifest: "/manifest.json", // 👈 방금 만든 설정 파일 연결
  icons: {
    apple: "/icon.png", // 아이폰용 아이콘
  },
};

// 👈 모바일 화면 설정 (확대 방지, 테마 컬러)
export const viewport: Viewport = {
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={inter.className}>{children}</body>
    </html>
  );
}