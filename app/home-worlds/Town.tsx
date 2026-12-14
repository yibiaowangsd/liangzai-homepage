import Link from "next/link";
import "./Town.css";

const places = [
  { id: "news", name: "晨报摊", number: "01", href: "/news", x: 26, y: 35.8, color: "terracotta", hours: "08:10", by: "奶蛙", copy: "街口刚挂出新一期，先挑一条读。" },
  { id: "lab", name: "量仔工坊", number: "02", href: "/pqc-practice", x: 53, y: 26.7, color: "pine", hours: "12:30", by: "量仔", copy: "做一次真正的封装、解封与验签。" },
  { id: "ca", name: "奶蛙证书局", number: "03", href: "/naiwa-certificate", x: 79, y: 37.8, color: "honey", hours: "14:00", by: "奶蛙", copy: "递交申请、领证，再读懂每个字段。" },
  { id: "family", name: "奶家广场", number: "04", href: "/milk-family/naiwa", x: 46.5, y: 64.2, color: "rose", hours: "18:00", by: "奶家", copy: "从奶蛙的小传开始，认识这里的居民。" },
  { id: "research", name: "研究阅览室", number: "05", href: "/research", x: 21.3, y: 73, color: "lilac", hours: "全天", by: "量仔", copy: "翻开实测笔记，查看过程和证据。" },
  { id: "cinema", name: "露天放映厅", number: "06", href: "/storybook", x: 75.5, y: 77.8, color: "navy", hours: "21:30", by: "奶蛙", copy: "落座，翻开十一页的《星际漫游》。" },
] as const;

const trees = [[37,120],[59,146],[92,202],[36,245],[130,335],[108,356],[146,527],[93,510],[230,547],[302,520],[366,109],[324,126],[423,74],[466,82],[569,75],[620,118],[659,106],[717,132],[858,123],[879,164],[959,223],[954,265],[887,387],[853,433],[913,505],[947,518],[893,552],[624,518],[580,552],[444,558],[505,534],[345,423],[324,336],[190,279],[397,333],[580,349],[631,270],[731,293],[714,392],[514,417],[393,518]] as const;

function TownMap() {
  return (
    <svg className="town-map-art" viewBox="0 0 1000 600" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="town-map-grid" width="27" height="27" patternUnits="userSpaceOnUse"><path d="M27 0H0v27" fill="none" stroke="#88947b" strokeOpacity=".22" strokeWidth="1" /></pattern>
        <pattern id="town-map-grass" width="31" height="27" patternUnits="userSpaceOnUse"><path d="m4 16 2 4m3-9v4m15 7 2-3" stroke="#72866b" strokeOpacity=".45" strokeLinecap="round" /></pattern>
        <g id="town-tree">
          <ellipse cy="13" rx="12" ry="5" fill="#435640" opacity=".20" />
          <path d="M-2 15h4V3h-4z" fill="#856953" />
          <path d="M-14 4c-2-5 1-10 6-11C-9-17 6-20 9-8c7 1 9 9 3 14-6 5-19 6-26-2Z" fill="#7c9267" stroke="#405840" strokeWidth="1.5"/>
          <path d="M-7-3c3-1 5 0 7 4 1-1 3-5 7-6M0 1v10" fill="none" stroke="#52684c" strokeWidth="1.15" strokeLinecap="round" />
        </g>
        <g id="town-reeds"><path d="m0 12 1-11m3 11 6-13m-1 13 6-8M-5 12l-2-9" fill="none" stroke="#718369" strokeWidth="2" strokeLinecap="round"/></g>
        <g id="town-window"><rect width="22" height="24" rx="2" fill="#fbde98" stroke="#454b3b" strokeWidth="2"/><path d="M11 1v22M1 12h20" stroke="#454b3b" strokeWidth="1.4"/></g>
      </defs>
      <rect width="1000" height="600" fill="#dfe4be"/>
      <rect width="1000" height="600" fill="url(#town-map-grid)"/>
      <path d="M0 94c146 51 131 10 254-19C320 59 397 70 372 0H0ZM706 0c-36 47 5 102 96 122 39 9 130-28 198 6V0ZM0 363c54 45 106 78 120 145l40 92H0Zm1000 93c-57-12-110 17-149 62-24 28-77 51-134 52l-46 30h329Z" fill="#aebd90"/>
      <path d="M0 94c146 51 131 10 254-19C320 59 397 70 372 0H0ZM706 0c-36 47 5 102 96 122 39 9 130-28 198 6V0ZM0 363c54 45 106 78 120 145l40 92H0Zm1000 93c-57-12-110 17-149 62-24 28-77 51-134 52l-46 30h329Z" fill="url(#town-map-grass)"/>
      <path d="M907-11c-137 91 14 176 18 268 7 123-214 51-272 173s-25 129-145 193" fill="none" stroke="#617d72" strokeWidth="78" opacity=".25"/>
      <path d="M907-11c-137 91 14 176 18 268 7 123-214 51-272 173s-25 129-145 193" fill="none" stroke="#88a9a1" strokeWidth="64"/>
      <path d="M907-11c-137 91 14 176 18 268 7 123-214 51-272 173s-25 129-145 193" fill="none" stroke="#afc5b6" strokeWidth="48"/>
      <path d="M907-11c-137 91 14 176 18 268 7 123-214 51-272 173s-25 129-145 193" fill="none" className="town-current" stroke="#d2e3cb" strokeWidth="2" strokeDasharray="18 15 37 12"/>
      <path d="M12 305Q93 280 170 323T356 305Q417 283 450 339t146-19Q659 250 755 282t242 14M450 339Q428 373 469 383t106 59q71 108 169 47t253 54M206 572Q169 477 262 421t207-38M354 305Q385 261 442 229t73-144" fill="none" stroke="#82977a" strokeOpacity=".35" strokeWidth="27" strokeLinecap="round"/>
      <path d="M12 305Q93 280 170 323T356 305Q417 283 450 339t146-19Q659 250 755 282t242 14M450 339Q428 373 469 383t106 59q71 108 169 47t253 54M206 572Q169 477 262 421t207-38M354 305Q385 261 442 229t73-144" fill="none" stroke="#f9efcf" strokeWidth="22" strokeLinecap="round"/>
      <path d="M12 305Q93 280 170 323T356 305Q417 283 450 339t146-19Q659 250 755 282t242 14M450 339Q428 373 469 383t106 59q71 108 169 47t253 54M206 572Q169 477 262 421t207-38M354 305Q385 261 442 229t73-144" fill="none" stroke="#d6b98c" strokeWidth="1.5" strokeDasharray="3 7" strokeLinecap="round"/>
      <path d="m880 277 86 15-5 23-88-14zm-239 174 44 37-12 16-50-37z" fill="#caa579" stroke="#785e43" strokeWidth="2"/>
      <path d="m889 279-4 24m16-20-4 23m17-21-4 23m17-21-4 23m17-21-4 23m17-20-4 23m-299 146-12 17m21-10-12 16m21-8-12 16" fill="none" stroke="#947350" strokeWidth="2"/>
      {trees.map(([x,y], i) => <use key={`${x}-${y}`} href="#town-tree" transform={`translate(${x} ${y}) scale(${[.65,.9,1.15,1][i%4]})`} />)}
      {[[874,231],[950,325],[704,348],[666,390],[610,480],[557,560],[812,360]].map(([x,y]) => <use key={x} href="#town-reeds" x={x} y={y}/>)}
      <g transform="translate(260 202)">
        <ellipse cx="11" cy="48" rx="80" ry="22" fill="#596a51" opacity=".21"/>
        <path d="M-60-18 3-47l62 29v61L5 63l-65-21z" fill="#f8dfae" stroke="#484f40" strokeWidth="2"/>
        <path d="m65-18-60 23v58l60-20z" fill="#bd9765" stroke="#484f40" strokeWidth="2"/>
        <path d="m-70-15 52-49 77 14 16 27L7 4Z" fill="#be6248" stroke="#484f40" strokeWidth="2.8"/>
        <path d="m-60-13 68 17 67-27m-99-35 41 43m-26-47 45 40m-8-37 27 30" fill="none" stroke="#7d423c" strokeWidth="2"/>
        <path d="m-58 10 64 16v13l-64-16z" fill="#faecd1" stroke="#6c4a36" strokeWidth="1.7"/>
        <path d="m-53 11 10 3-3 13-10-3m26-7 10 3-3 13-10-3m25-8 10 3-3 13-10-3" fill="#be6248"/>
        <path d="m-44 37 23 6v11l-23-7m38 4 20 5v8l-20-5" fill="#785641"/>
      </g>
      <g transform="translate(529 151)">
        <ellipse cx="6" cy="46" rx="83" ry="22" fill="#596a51" opacity=".22"/>
        <path d="m-59-22 54-27 66 20v65L2 62l-61-20z" fill="#e7dec1" stroke="#384c42" strokeWidth="2"/>
        <path d="M61-29 2-5v67l59-26z" fill="#b1af8e" stroke="#384c42" strokeWidth="2"/>
        <path d="m-68-19 48-42 64 9 30 26L3 0z" fill="#597e73" stroke="#384c42" strokeWidth="2.5"/>
        <path d="m-20-61 22 29 72 6m-70 25 9-19M-45-42l48 14m-63 0 54 16" fill="none" stroke="#35544e" strokeWidth="1.7"/>
        <path d="m23-49 1-24 15-6 13 6v22l-13 5z" fill="#b49776" stroke="#384c42" strokeWidth="2"/>
        <path d="m24-73 15 7 13-7m-13 7v20" fill="none" stroke="#384c42" strokeWidth="1.5"/>
        <use href="#town-window" transform="translate(-49 5) skewY(17) scale(.9)"/>
        <path d="M-15 48V18l14 5v30m24-15V15l24-10v25z" fill="#f6ca78" stroke="#384c42" strokeWidth="2"/>
        <path d="M34 10v24" stroke="#384c42" strokeWidth="1.5"/>
      </g>
      <g transform="translate(788 215)">
        <ellipse cx="4" cy="45" rx="81" ry="20" fill="#596a51" opacity=".21"/>
        <path d="m-61-24 57-25 63 19v66L4 60l-65-19z" fill="#f8e0af" stroke="#534c38" strokeWidth="2"/>
        <path d="m59-30-55 23v67l55-24z" fill="#caad72" stroke="#534c38" strokeWidth="2"/>
        <path d="m-69-20 38-42 76 8 25 25L6-1z" fill="#d49246" stroke="#534c38" strokeWidth="2.7"/>
        <path d="m-31-62 33 30 68 3M-48-40 5-24m-64-3L1-10" fill="none" stroke="#966634" strokeWidth="1.5"/>
        <use href="#town-window" transform="translate(-52 1) skewY(15)"/>
        <use href="#town-window" transform="translate(27 8) skewY(-23) scale(.85)"/>
        <path d="M-21 52V23l21 6v29z" fill="#a07851" stroke="#534c38" strokeWidth="2"/>
        <g transform="translate(-2 -81)"><path d="M0 20V0l25 3-8 7 8 6L0 12" fill="#aa5545" stroke="#534c38" strokeWidth="2"/></g>
        <path d="m47 54 15-5v-22l-15 5z" fill="#ab593f" stroke="#534c38" strokeWidth="1.8"/>
      </g>
      <g transform="translate(465 373)">
        <ellipse rx="79" ry="41" fill="#eadac1" stroke="#9f886d" strokeWidth="2"/>
        <ellipse rx="60" ry="29" fill="none" stroke="#c5ad89" strokeDasharray="4 4"/>
        <ellipse cy="5" rx="37" ry="18" fill="#8ca8a0" stroke="#495b53" strokeWidth="2"/>
        <ellipse cy="1" rx="29" ry="12" fill="#b8d9c8" stroke="#65867d" strokeWidth="1.4"/>
        <path className="town-fountain" d="M-3 1v-16c0-5 6-5 6 0V1m-16-8q14-19 22-2m-1-2q8-13 14-1" fill="none" stroke="#e5f2dc" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="m-63-19 14-7 4 5-15 7m100-7 15 7-4 4-15-7m-96 31 12 8-4 4-14-8" fill="#b2916e" stroke="#81634c" strokeWidth="1.5"/>
      </g>
      <g transform="translate(214 429)">
        <ellipse cx="9" cy="45" rx="80" ry="22" fill="#596a51" opacity=".22"/>
        <path d="m-62-26 57-25 66 21v69L2 59l-64-18z" fill="#e9d7bf" stroke="#484d42" strokeWidth="2"/>
        <path d="m61-30-59 24v65l59-20z" fill="#b69b83" stroke="#484d42" strokeWidth="2"/>
        <path d="m-70-21 39-44 73 6 29 34L1-1z" fill="#9a8aa0" stroke="#484d42" strokeWidth="2.7"/>
        <path d="m-31-65 33 32 69 8m-109-22L4-30m-62 2 60 17" fill="none" stroke="#665a71" strokeWidth="1.6"/>
        <use href="#town-window" transform="translate(-54 4) skewY(17)"/>
        <use href="#town-window" transform="translate(27 8) skewY(-20)"/>
        <path d="M-20 54V24l18 5v30z" fill="#776477" stroke="#484d42" strokeWidth="2"/>
        <path d="m-68 45 67 20 67-22" fill="none" stroke="#846e5e" strokeWidth="3" />
      </g>
      <g transform="translate(756 458)">
        <ellipse cx="7" cy="39" rx="82" ry="26" fill="#596a51" opacity=".22"/>
        <path d="M-64-4v53L3 69l62-27V-19L3 5z" fill="#b78469" stroke="#4c5145" strokeWidth="2"/>
        <path d="m65-19-62 24v64l62-27z" fill="#88685c" stroke="#4c5145" strokeWidth="2"/>
        <path d="m-72-7 46-37 67-8 32 31L3 10z" fill="#657582" stroke="#4c5145" strokeWidth="2.6"/>
        <path d="m-26-44 30 28 69-5m-112-10 44 20m-57-10 56 23" fill="none" stroke="#3e505e" strokeWidth="1.7"/>
        <path d="m-54 7 46 15v22l-46-15z" fill="#f4e0b6" stroke="#3e505e" strokeWidth="2"/>
        <path d="m-41 14 4 7-7 2m15-4 4 7-7 2m16-5 4 7-7 2" fill="none" stroke="#8e694e" strokeWidth="1.3"/>
        <path d="m26 47 19-8V14l-19 8z" fill="#443f48" stroke="#4c5145" strokeWidth="2"/>
        <path d="M-40-43q48-25 89-6m-74-1 8 11 6-15m19-3 7 12 6-12m15 3 5 12 8-9" fill="none" stroke="#f0d39a" strokeWidth="2"/>
      </g>
      <g transform="translate(54 61)" fill="none" stroke="#405b49" strokeWidth="1.2">
        <circle r="24" strokeDasharray="2 3"/><path d="M0-18 5-3 18 0 4 3 0 18 -5 3 -18 0 -4-3Z" strokeLinejoin="round" fill="#f9efcf"/><path d="M0-18 5-3 0 0-4-3Z" fill="#405b49"/><text y="-31" fill="#405b49" stroke="none" textAnchor="middle" fontSize="11">北</text>
      </g>
      <text className="town-map-caption-ink" x="75" y="399" transform="rotate(12 75 399)">奶溪入口</text>
      <text className="town-map-caption-ink" x="824" y="348" transform="rotate(-17 824 348)">晚风桥</text>
    </svg>
  );
}

export default function Town() {
  return (
    <main id="main-content" className="town-home">
      <header className="town-masthead">
        <div className="town-edition"><span aria-hidden="true">✳</span><span>MILK TOWN<br/>访客地图 · NO. 01</span></div>
        <div className="town-headline"><p>沿着奶溪，认识这条街</p><h1>奶家小镇</h1></div>
        <div className="town-hours"><span>首班简报</span><time dateTime="08:10">08:10</time><span>从报摊开始</span></div>
      </header>
      <div className="town-intro"><strong>今日宜闲逛</strong><p>从报摊读到放映厅，或沿着奶溪随意走走。</p><a href="#town-addresses">街坊门牌 <span aria-hidden="true">↓</span></a></div>
      <figure className="town-map">
        <div className="town-map-surface">
          <TownMap />
          <nav className="town-map-links" aria-label="小镇地图上的六处目的地">
            {places.map(p => <Link key={p.id} className={`town-pin town-${p.color}`} href={p.href} prefetch={false} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-label={`${p.name}：${p.copy}`}>
              <span className="town-sign"><span className="town-pin-index" aria-hidden="true">{p.number}</span>{p.name}</span>
              <span className="town-tip" aria-hidden="true">{p.copy}</span>
            </Link>)}
          </nav>
        </div>
        <figcaption><span>图一 · 奶溪两岸</span><span>点击屋顶或招牌即可进门</span></figcaption>
      </figure>
      <section id="town-addresses" className="town-addresses" aria-labelledby="town-addresses-title">
        <div className="town-addresses-intro"><p>STREET DIRECTORY</p><h2 id="town-addresses-title">街坊门牌</h2><p>六处落脚地，一天的不同打开方式。</p></div>
        <ol>{places.map(p => <li key={p.id}><Link href={p.href} prefetch={false} className={`town-address town-${p.color}`}>
          <span className="town-address-number" aria-hidden="true">{p.number}</span>
          <span><strong>{p.name}</strong><small>{p.copy}</small></span>
          <span className="town-address-steward">{p.hours}<small>{p.by}值班</small></span>
          <span className="town-address-arrow" aria-hidden="true">↗</span>
        </Link></li>)}</ol>
      </section>
      <aside className="town-postcard" aria-label="小镇居民留言">
        <div><p>POSTCARD FROM NAIWA</p><blockquote>「新闻报摊在街口。看完之后，记得来找我。」</blockquote><p>奶蛙 · 寄自奶溪边</p><div className="town-mail-links"><Link href="/milk-family/naiwa" prefetch={false}>拜访奶蛙</Link><Link href="/pixel-postcard" prefetch={false}>画一张明信片</Link></div></div>
        <img src="/assets/naiwa/mail.webp" width={760} height={1140} loading="lazy" decoding="async" alt="抱着信件的奶蛙"/>
      </aside>
    </main>
  );
}
