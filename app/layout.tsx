import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import "../public/assets/site-typography.css";
import "./experience/cinematic.css";
import "../public/assets/site-navigation.css";
import "./experience/news-gate.css";
import "./studio/system.css";
import "../public/theme/site-theme.css";
import "../public/theme/milk.css";
import "../public/theatre/site.css";
import "../public/theme/site-pixel.css";
import { ExperienceProvider } from "./experience/Motion";
import { HomeEffectsProvider } from "./experience/HomeEffects";
import AboutPushTransition from "./experience/AboutPushTransition";
import PageArrival from "./experience/PageArrival";
import { SiteHeader, SiteFooter } from "./experience/SiteChrome";
import BottleGauge from "./milk/BottleGauge";
import { LocaleProvider, PageLanguage } from "./i18n/LocaleProvider";
import { getSiteLanguage } from "./i18n/site-language";

export const metadata: Metadata = {
  title: "Yibiao · 量仔与奶蛙",
  description:
    "量仔的前沿新闻与技术实践。跟进密码、协议、标准、网络安全与 AI 的新进展，探索真实算法实验与角色故事。",
  other: { "codex-preview": "development" },
  icons: {
    icon: "/assets/liangzai-mark.svg",
    shortcut: "/assets/liangzai-mark.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale, messages } = await getSiteLanguage();
  const initialPixel = (await cookies()).get("liangzai-home-pixel")?.value === "1";
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#F6F5EF" suppressHydrationWarning />
        {/* Synchronous by design: a saved theme must apply before the first paint. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme/site-theme.js?v=20261203-pixels" />
        <script defer type="module" src="/theatre/playhouse.js" />
      </head>
      <body className="studio-theme">
        <LocaleProvider locale={locale} chrome={messages.chrome}>
          <HomeEffectsProvider>
            <ExperienceProvider>
              <PageArrival />
              <AboutPushTransition />
              <SiteHeader initialPixel={initialPixel} />
              <PageLanguage>{children}</PageLanguage>
              <SiteFooter />
              <BottleGauge />
            </ExperienceProvider>
          </HomeEffectsProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
