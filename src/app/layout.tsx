import { SITE } from "@/lib/site";
// src/app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { OG_IMAGE } from "@/lib/metadata";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  other: {
    "google-adsense-account": "ca-pub-5409512073649722",
  },

  title: {
    default: `${SITE.name} | 무료 금융·부동산 계산기`,
    template: `%s | ${SITE.name}`,
  },

  description:
    "대출이자·원리금·전세대출·중도상환·취득세·월세 vs 전세 계산기를 무료로 제공합니다. 복잡한 금융·부동산 계산을 쉽고 빠르게.",

  keywords: [
    "대출이자계산기",
    "원리금균등상환",
    "원금균등상환",
    "전세대출계산기",
    "중도상환계산기",
    "취득세계산기",
    "월세전세비교",
    "부동산계산기",
    "금융계산기",
    "머니계산기",
  ],

  // 소유권 인증 유지를 위해 광고 설정 변경 시에도 인증값을 보존합니다.
  verification: {
    google: "esF2Zr1HJuwM5slp-24iq4uYhUHTAeTz49oERjMm73k",
    other: {
      "naver-site-verification": "bc4843cbf5606163e8d5e3a5433f37cfdb974828",
    },
  },

  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  publisher: SITE.name,

  openGraph: {
    title: `${SITE.name} | 무료 금융·부동산 계산기`,
    description: "대출이자·원리금·취득세·월세 vs 전세 계산기를 무료로 이용하세요.",
    url: SITE.url,
    siteName: SITE.name,
    locale: "ko_KR",
    type: "website",
    // 각 페이지는 buildMetadata 로 자기 openGraph 를 만들어 덮어쓴다.
    // 여기는 그걸 빠뜨린 페이지가 생겼을 때의 기본값이다.
    images: [OG_IMAGE],
  },

  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} | 무료 금융·부동산 계산기`,
    description: "대출이자·원리금·취득세·월세 vs 전세 계산기를 무료로 이용하세요.",
    images: [OG_IMAGE.url],
  },

  robots: { index: true, follow: true },

  alternates: { canonical: SITE.url },

  category: "finance",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only fixed left-4 top-4 z-[60] rounded-lg bg-brand-700 px-4 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:px-4 focus:py-3"
        >
          본문으로 바로가기
        </a>
        <Header />
        <main id="main-content" tabIndex={-1} className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
