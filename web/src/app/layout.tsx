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
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        {/* 저장한 화면 모드를 첫 화면이 그려지기 전에 적용한다 */}
        <script dangerouslySetInnerHTML={{ __html: "try{const t=localStorage.getItem('game-moa:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}" }} />
        {children}
      </body>
    </html>
  );
}
