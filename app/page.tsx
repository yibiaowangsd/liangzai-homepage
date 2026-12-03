import type { Metadata } from "next";
import QuantumHome from "./QuantumHome";
import WorldSwitch from "./home-worlds/WorldSwitch";
import { resolveHomeWorld } from "./home-worlds/worlds";
import Town from "./home-worlds/Town";
import Paper from "./home-worlds/Paper";
import Radio from "./home-worlds/Radio";
import Origami from "./home-worlds/Origami";
import { locales } from "./i18n/locales";
import { getSiteLanguage } from "./i18n/site-language";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, messages } = await getSiteLanguage();
  const { title, description, siteName, imageAlt } = messages.home.metadata;
  const image = { url: "https://wangyibiao.com/assets/cinematic/vault-entrance-v2.webp", width: 1672, height: 941, alt: imageAlt };
  return {
    title,
    description,
    alternates: { canonical: "https://wangyibiao.com/" },
    openGraph: { title, description, url: "https://wangyibiao.com/", siteName, locale: locales[locale].openGraph, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ world?: string | string[] }> }) {
  const [{ world }, { locale }] = await Promise.all([searchParams, getSiteLanguage()]);
  const active = resolveHomeWorld(world);
  return (
    <>
      <WorldSwitch active={active} chinese={locale === "zh-CN"} />
      {active === "original" ? <QuantumHome /> :
        <div className="home-world-alt" lang="zh-CN">
          {active === "town" ? <Town /> : active === "paper" ? <Paper /> : active === "radio" ? <Radio /> : <Origami />}
        </div>}
    </>
  );
}
