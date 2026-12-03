import Link from "next/link";
import { homeWorlds, type HomeWorld } from "./worlds";
import "./world-switch.css";

export default function WorldSwitch({ active, chinese }: { active: HomeWorld; chinese: boolean }) {
  return (
    <nav className="home-world-switch" data-active-world={active} aria-label={chinese ? "首页风格" : "Homepage styles"}>
      <div className="home-world-switch-inner">
        <span className="home-world-switch-label">{chinese ? "换个逛法" : "Explore differently"}</span>
        {homeWorlds.map((world) => (
          <Link key={world.id} href={world.href} prefetch={false} aria-current={active === world.id ? "page" : undefined}>
            <span aria-hidden="true">{world.mark}</span> {chinese ? world.name : world.english}
          </Link>
        ))}
        <Link prefetch={false} href="/?style=shakespeare" data-open-theatre>
          {chinese ? "莎士比亚剧场" : "Shakespeare Theatre"}
        </Link>
      </div>
    </nav>
  );
}
