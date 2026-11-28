import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bellous | 내 옷에서 시작하는 나다운 스타일",
  description:
    "내 옷으로 만드는 새로운 조합. 한 옷 중심 코디, 코디 개선, 구매 전 확인, 참고룩 재현을 Bellous에서 준비하고 있어요.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
