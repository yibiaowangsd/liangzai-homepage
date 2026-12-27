// A small technical plate for the frontispiece. Dimensions are illustrative.
// Draw from back to front in shaft coordinates, then incline the whole assembly.
import { writeFile } from 'node:fs/promises';

const ink = '#1c4439', paper = '#fbfaf6', highlight = '#faf8ec', shade = '#cfdbcb';
const scale = .56;
const round = n => +n.toFixed(2);
const point = (r, a, x = 0) => [round(x + scale * r * Math.cos(a)), round(r * Math.sin(a))].join(' ');
const repeat = (n, make) => Array.from({length: n}, (_, i) => make(i, i * Math.PI * 2 / n)).join('');
const line = (d, w = 1, color = ink, fill = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
const ring = (x, y, r, fill = 'none', w = 1, color = ink) =>
  `<ellipse cx="${x}" cy="${y}" rx="${round(scale * r)}" ry="${r}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
const disc = (r,fill,w,color) => ring(0,0,r,fill,w,color);
const placePart = (id,x,y=0) => `<use href="#${id}" x="${x}" y="${y}"/>`;
const defs = [
  `<linearGradient id="metal" x1="0" x2="0" y1="0" y2="1">
  <stop stop-color="#a0b9ab"/><stop offset=".16" stop-color="#fffef6"/>
  <stop offset=".46" stop-color="#d6dfd0"/><stop offset=".86" stop-color="#618475"/><stop offset="1" stop-color="#254a3f"/>
  </linearGradient>`,
  `<pattern id="etch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
  <path d="M1 0v3" stroke="${ink}" stroke-width=".77"/></pattern>`,
];
function part(id, contents) { defs.push(`<g id="${id}">${contents}</g>`); }
function cylinder(r, width, material = 'url(#metal)', weight = 1.15) {
  const arc = `a${round(r * scale)} ${r} 0 0 1 0 ${2*r}`;
  return line(`M0 ${-r}h${width}${arc}H0Z`,weight,ink,material)
    + ring(0,0,r,paper,weight);
}

const teeth = 78;
const flutes = repeat(teeth / 2, (_, i) => {
  const a = (i - Math.PI) / 2;
  return line(`M${point(106,a)}h8`, 1.5) + line(`M${point(106,a,9)}h2`,.65);
});
const ticks = repeat(teeth, (i,a) =>
  `M${point(i%3 ? 99 : 96,a)}L${point(105.4,a)}`);
const head = cylinder(106,11) + flutes + disc(106,'none',1.4) + line(ticks, 1.1) + disc(98,'none',.75);
part('milled', head);
const face = disc(94,shade,2) + disc(91,'url(#etch)',.6) + disc(88,highlight,1.4)
  + disc(85,'none',.65) + disc(65,'none',.6) + disc(62,shade,1.2)
  + disc(59,'url(#etch)',.7) + disc(55,paper,1.5) + disc(52,'none',.6)
  + disc(31,shade,1) + disc(28,'url(#etch)',.6) + disc(24,paper,1.2);
part('face', face);
part('bolt',disc(4,highlight,1.2)+line('M-1 3 1-3',1.1));
part('pin',cylinder(4.1,4,ink,.7)+disc(3.8,'#b87945',.87)+disc(1.6,highlight,.45));
part('hub', cylinder(20,8) + disc(17,'none',.65) + disc(14,ink,1.2) + disc(10,shade,.75));

function wheel(index) {
  const letters = repeat(26, (i,a) => {
    const letter = String.fromCharCode(65 + (i + index * 7) % 26);
    const angle = round(a * 180 / Math.PI);
    return `<text transform="rotate(${angle})" y="-70">${letter}</text>`;
  });
  const pins = repeat(26, (i,a) => {
    const [x,y] = point(43,a).split(' ').map(Number);
    return placePart('pin',x-3,y);
  });
  const bolts = repeat(3, (i,a) => placePart('bolt', ...point(73,a+.58).split(' ')));
  const spurs = repeat(13,(i,a) => line(`M${point(36,a)}L${point(52,a)}`,.65));
  const band = repeat(13,(i,a) => {
    const theta = (a - Math.PI) / 2;
    return line(`M${point(99,theta,18)}h25`,.8);
  });
  // Knurled retaining ring, engraved spacer, paper dial and connector pins.
  return placePart('milled',43) + cylinder(99,43) + band
    + repeat(32,(i) => line('M'+point(99, .23 + i * .041,18)+'h22',.65))
    + ring(40,0,99,'none',2) + ring(37,0,99,'none',.6)
    + ring(18,0,99,'none',1.25) + ring(15,0,99,'none',.7)
    + placePart('milled',0) + placePart('face',0)
    + (index === 0 ? `<g transform="scale(${scale} 1)" font-family="Georgia,serif" font-size="16" font-weight="bold" fill="${ink}" text-anchor="middle">${letters}</g>`
      : bolts + repeat(26,(i,a) => placePart('pin', ...point(75,a).split(' '))))
    + (index === 0 ? pins : spurs + repeat(4,(i,a) => placePart('bolt', ...point(42,a+.3).split(' '))))
    + placePart('hub',-8)
    + line('M-6 -107h12L0 -94Z',.85,'#8d4027','#c9572c');
}
const shaft = cylinder(10,533) + line('M5 -5h526M9 6h525',.6)
  + ring(518,0,10,'none',1.1) + ring(522,0,10,'none',.7);
part('spindle',cylinder(10,18)+line('M4 -4h15M4 6h15',.6));
const assembly = placePart('shaft',0) + [2,1,0].map(i =>
  `<g transform="translate(${86+i*178} 0)">${wheel(i)}${placePart('spindle',-24)}</g>`).join('');
part('shaft',shaft);
const leaders = [[97,111,66,59,22,'I'], [270,74,248,28,202,'II'], [492,120,557,61,596,'III']];
const marks = leaders.map(([x,y,a,b,c,label]) => line(`M${x} ${y}L${a} ${b}H${c}`,.86)
  + `<circle cx="${x}" cy="${y}" r="2.3" fill="${ink}"/><text x="${c}" y="${b-6}" text-anchor="${a>c?'start':'end'}" font-size="14" font-style="italic" font-family="Georgia,serif" fill="${ink}">${label}</text>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 334" stroke-linejoin="round">
<defs>${defs.join('\n')}</defs>
<g transform="translate(36 226) rotate(-12)">
<path d="M-29 0H572" stroke="${ink}" stroke-dasharray="13 4 2 4" stroke-width="1"/>
${assembly}${cylinder(10,60)}${line('M4 -4h55M4 6h56',.6)}${ring(10,0,10,'none',1.4)}${disc(6,shade,.6)}</g>${marks}</svg>`;
await writeFile(new URL('../public/assets/rotors.svg',import.meta.url),svg+'\n');
