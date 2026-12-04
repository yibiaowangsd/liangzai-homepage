"use client";

import { useSearchParams } from "next/navigation";
import { useSiteLanguage } from "../i18n/LocaleProvider";
import { homeWorlds, resolveHomeWorld } from "./worlds";
import "./world-switch.css";

export default function WorldSwitch({ mode }: { mode: string }) {
  const { chrome: { settings, homeStyles } } = useSiteLanguage();
  const params = useSearchParams();
  const worlds = params.getAll("world");
  const world = resolveHomeWorld(worlds.length === 1 ? worlds[0] : undefined);
  const active = mode === "shakespeare" || world === "original" ? mode : world;

  function choose(value: string) {
    const layout = homeWorlds.find(item => item.id === value);
    if (layout && layout.id !== world) {
      window.dispatchEvent(new CustomEvent("liangzai:home-style", { detail: "original" }));
      window.location.assign(layout.href);
    } else if (!layout && world !== "original") {
      window.location.assign("/?style=" + value);
    } else {
      window.dispatchEvent(new CustomEvent("liangzai:home-style", { detail: layout ? "original" : value }));
      if (value === "shakespeare") {
        window.scrollTo({ top: 0, behavior: "instant" });
        document.querySelector("milk-playhouse")?.shadowRoot?.querySelector<HTMLElement>(".rail")?.focus({ preventScroll: true });
      }
    }
  }

  return (
    <label className="site-pixel-toggle home-style-picker">
      <span aria-hidden="true" className="site-pixel-mark" />
      <span aria-hidden="true" className="home-style-caption">{homeStyles.button}</span>
      <select aria-label={homeStyles.label} value={active} onChange={event => choose(event.currentTarget.value)}>
        <option value="original">{homeStyles.original}</option>
        <option value="pixel">{settings.pixel}</option>
        {homeWorlds.slice(1).map(item =>
          <option key={item.id} value={item.id}>{homeStyles[item.id]}</option>
        )}
        <option value="shakespeare">{settings.shakespeare}</option>
      </select>
    </label>
  );
}
