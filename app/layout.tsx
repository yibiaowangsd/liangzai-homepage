import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader, SiteFooter } from "./experience/SiteChrome";
import { LocaleProvider, PageLanguage } from "./i18n/LocaleProvider";
import { getSiteLanguage } from "./i18n/site-language";

export const metadata: Metadata = {
  title: "王一彪 · 抗量子密码与安全协议",
  description: "王一彪的密码工程笔记，涵盖抗量子算法、安全协议、迁移实践与实验验证。",
  other: { "codex-preview": "development" },
  icons: { icon: "/assets/liangzai-mark.svg" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getSiteLanguage();
  return (
    <html lang={locale}>
      <head>
        <meta name="theme-color" content="#faf9f6" />
        <script async type="module" src="/assets/visitor-room.js?v=2" />
      </head>
      <body>
        <LocaleProvider locale={locale} chrome={messages.chrome}>
          <SiteHeader />
          <PageLanguage>{children}</PageLanguage>
          <SiteFooter />
        </LocaleProvider>
      </body>
    </html>
  );
}
