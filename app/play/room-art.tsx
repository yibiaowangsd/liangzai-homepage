import type { ReactNode } from "react";
import type { rooms } from "./rooms";
import { columns, size } from "../daily-play/puzzle";

export const roomArt: Record<(typeof rooms)[number]["key"], ReactNode> = {
  pet: <svg viewBox="0 0 320 144" aria-hidden="true">
    <path d="M28 117h264" stroke="#b45f86" strokeDasharray="3 5" />
    <ellipse cx="160" cy="115" rx="61" ry="8" fill="#cf7197"/>
    <path d="M198 91c26-23 39-18 34-4-4 10-11 16-24 17M143 53q-12-22 0-29 5 13 15 19m14-4q9-17 21-16-2 18-13 27" fill="#83baa6" stroke="#354a46" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M109 78c6-25 24-39 49-39 29 0 49 17 55 40 7 26-10 35-53 35s-57-11-51-36Z" fill="#b7dbc5" stroke="#354a46" strokeWidth="3.5"/>
    <ellipse cx="161" cy="97" rx="25" ry="15" fill="#f9e8ac"/>
    <path d="m161 87 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#e69855"/>
    <circle cx="139" cy="73" r="4" fill="#354a46"/><circle cx="182" cy="73" r="4" fill="#354a46"/>
    <ellipse cx="129" cy="81" rx="7" ry="4" fill="#f4a093"/><ellipse cx="192" cy="81" rx="7" ry="4" fill="#f4a093"/>
    <path d="M153 77q4 5 8 1 4 4 8-2" fill="none" stroke="#354a46" strokeWidth="2.8" strokeLinecap="round"/>
    <path d="M242 31v20m-10-10h20M79 67v14m-7-7h14" fill="none" stroke="#8c3865" strokeWidth="2"/>
  </svg>,
  puzzle: <svg viewBox="0 0 320 144" aria-hidden="true">
    <rect x="107" y="8" width="106" height="128" rx="16" fill="#192615" stroke="#557539" strokeWidth="2"/>
    {Array.from({ length: size }, (_, i) => <rect key={i} x={118+i%columns*22} y={19+Math.floor(i/columns)*22} width="17" height="17" rx="4" fill={[1,4,6,7,9,12,14,17,18].includes(i) ? "#e7fc83" : "#34482b"} />)}
    <path d="m62 51 2 8 8 2-8 2-2 8-2-8-8-2 8-2Zm191 38 2 8 8 2-8 2-2 8-2-8-8-2 8-2Zm-5-58 0 16m-8-8h16" fill="#6a8b3d" stroke="#6a8b3d" strokeWidth="1.5"/>
  </svg>,
  pixel: <svg viewBox="0 0 320 144" aria-hidden="true">
    <g transform="rotate(-8 159 70)"><rect x="90" y="25" width="145" height="93" rx="5" fill="#5552a7" opacity=".3" transform="translate(5 7)"/>
    <rect x="90" y="25" width="145" height="93" rx="5" fill="#fff5e5" stroke="#382958" strokeWidth="2"/>
    <rect x="99" y="35" width="79" height="73" fill="#5249a3"/>
    <path d="M99 81h12V70h12v-9h11v10h9v-8h12v12h11v17h12v16H99z" fill="#a692eb"/>
    <path d="M99 96h14V86h13v10h12v12H99z" fill="#e571bc"/>
    <path d="M121 43h14v14h-14zm33 5h5v5h-5zm12 8h4v4h-4z" fill="#fff3a0"/>
    <path d="M190 69h32m-32 10h25m-25 10h32m-32 10h17" stroke="#a89ac7" strokeWidth="2" />
    <rect x="205" y="36" width="19" height="20" fill="#fd9db3" stroke="#8c5273" strokeDasharray="1 2"/>
    </g><path d="M61 58v15m-7-8h15m184 16v12m-6-6h12" stroke="#54488f" strokeWidth="2"/>
  </svg>,
};
