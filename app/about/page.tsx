import type { Metadata } from "next";
import Link from "next/link";
import { getSiteLanguage } from "../i18n/site-language";
import "./about.css";

export async function generateMetadata(): Promise<Metadata> {
  return (await getSiteLanguage()).messages.about.metadata;
}

const directions = [
  ["pqc", "/pqc-arsenal"],
  ["protocols", "/research"],
  ["engineering", "/tracking"],
] as const;

export default async function About() {
  const { messages: { about, chrome } } = await getSiteLanguage();
  return (
    <main id="main-content" className="site-width profile">
      <header>
        <p lang="en">Wang Yibiao</p>
        <h1>{chrome.brand.name}</h1>
        <p>{about.bio}</p>
        <a id="contact" href="https://github.com/yibiaowangsd" target="_blank" rel="noreferrer">{about.contact}</a>
      </header>
      <div>
        <section id="focus">
          <h2>{about.focus.title}</h2>
          {directions.map(([id, href]) =>
            <article key={id}>
              <h3>{about.focus[id].title}</h3>
              <p>{about.focus[id].description}</p>
              <Link prefetch={false} href={href}>{chrome.destinations[href].name}</Link>
            </article>
          )}
        </section>
        <section id="journey">
          <h2>{about.journey.title}</h2>
          <dl>
            {(["work", "master", "bachelor"] as const).map(id => {
              const item = about.journey[id];
              return <div key={id}>
                <dt>{item.period}</dt>
                <dd><strong>{item.place}</strong><p>{item.type} · {item.detail}</p></dd>
              </div>;
            })}
          </dl>
        </section>
      </div>
    </main>
  );
}
