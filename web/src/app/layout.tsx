import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "게임 모아",
  description: "서브컬쳐 게임 일정을 한 달력에 모아 봅니다",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
