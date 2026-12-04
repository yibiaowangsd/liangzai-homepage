import type { Metadata } from "next";
import QuantumHome from "./QuantumHome";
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
  const { world } = await searchParams;
  const active = resolveHomeWorld(world);
  if (active === "original") return <QuantumHome />;
  return (
    <div className="home-world-alt" data-active-world={active} lang="zh-CN">
      {active === "town" ? <Town /> : active === "paper" ? <Paper /> : active === "radio" ? <Radio /> : <Origami />}
    </div>
  );
}
