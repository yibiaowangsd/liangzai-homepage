"use client";
import { createElement } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSiteLanguage } from "../i18n/LocaleProvider";
import LanguagePicker from "../i18n/LanguagePicker";
import { primaryRoutes } from "./project-groups";
import JumpNavigation from "./JumpNavigation";

export function SiteHeader() {
  const path = usePathname();
  const { locale, chrome } = useSiteLanguage();
  const section = path.startsWith("/topics") ? "/news"
    : path.startsWith("/tracking") ? "/knowledge"
    : path.startsWith("/pqc-arsenal") || path.startsWith("/naiwa-certificate") ? "/pqc-practice"
    : path;
  return (
    <>
      <a className="skip-link" href="#main-content">{chrome.brand.skip}</a>
      <header className="site-chrome" id="site-top">
        <div className="site-width masthead" data-localized={locale !== "zh-CN" || undefined}>
          <Link prefetch={false} className="brand" href="/" aria-label={chrome.brand.home} aria-current={path === "/" ? "page" : undefined}>
            <Image unoptimized src="/assets/liangzai-mark.svg" width={32} height={32} alt="" />
            {chrome.brand.name}
          </Link>
          <nav className="desktop-nav" aria-label={chrome.nav.label}>
            {primaryRoutes.map(href => {
              const current = path === href ? "page" : section === href || section.startsWith(href + "/") ? "location" : undefined;
              const name = chrome.destinations[href].name;
              return href === "/pqc-practice"
                ? <a key={href} href={href} aria-current={current}>{name}</a>
                : <Link prefetch={false} key={href} href={href} aria-current={current}>{name}</Link>;
            })}
          </nav>
          <div className="chrome-actions">
            {createElement("visitor-room")}
            <JumpNavigation key={path} />
            <LanguagePicker />
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  const { chrome } = useSiteLanguage();
  return (
    <footer className="site-footer">
      <div className="site-width">
        <span>© 2026 {chrome.brand.name}</span>
        <nav aria-label={chrome.footer.nav}>
          <Link prefetch={false} href="/notebook">{chrome.destinations["/notebook"].name}</Link>
          <Link prefetch={false} href="/news/subscribe">{chrome.destinations["/news/subscribe"].name}</Link>
          <a href="https://github.com/yibiaowangsd/liangzai-homepage" rel="noreferrer" target="_blank">{chrome.footer.source}</a>
          <a href="#site-top">{chrome.footer.top}</a>
        </nav>
      </div>
    </footer>
  );
}
