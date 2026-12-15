// Generate the homepage's decorative wireframe as a static SVG, with no client loop.
import { writeFile } from 'node:fs/promises';

const n = 44;
function point(i, j) {
  const u = i / n, v = j / n;
  const x = 27 + 345 * u + 132 * v;
  const wave = 70 * Math.sin(2 * Math.PI * (u - .43 * v + .135));
  const y = 158 + 119 * (v - .5) - 67 * (u - .5) - wave - 25 * Math.sin(Math.PI * (v * 2 + u));
  return [x, y];
}
const pair = p => p.map(x => +x.toFixed(1)).join(',');
const sequence = f => Array.from({ length: n + 1 }, (_, k) => f(k));
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 530 338" fill="none">',
  '<defs><pattern id="p" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".8" fill="#c7d3cd"/></pattern></defs>',
  '<rect x="18" y="12" width="498" height="308" fill="url(#p)"/>',
  '<g stroke="#699387" stroke-dasharray="3 5" stroke-width=".85">',
];
for (const [i,j] of [[8,8],[32,12],[40,32],[12,36]]) {
  const [x,y] = point(i,j);
  svg.push('<path d="M'+pair([x,y])+'V'+(280-(i-j)*1.25)+'"/>');
}
svg.push('</g>');
// Paint the front rows last to occlude the lines on the far side of a fold.
for (let j = 0; j <= n; j++) {
  const line = sequence(i=>pair(point(i,j)));
  const row = 'M'+line.join(' ');
  if (j) {
    const prev = sequence(i=>pair(point(i,j-1)));
    svg.push('<path d="'+row+' '+prev.reverse().join(' ')+'Z" fill="#faf9f6"/>');
    svg.push('<path d="'+sequence(i=>'M'+pair(point(i,j-1))+' '+line[i]).join('')+'" stroke="#318373" stroke-width=".72" opacity=".66"/>');
  }
  svg.push('<path d="'+row+'" stroke="#006954" stroke-width="'+(j%4 ? '.72':'1.2')+'" opacity="'+(j%4 ? '.73':'1')+'"/>');
  if (j % 4 === 0) for (let i=0; i<=n; i+=4) {
    const [x,y] = point(i,j);
    svg.push('<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="1.9" fill="#005849"/>');
  }
}
for (const [i,j] of [[8,8],[32,12],[40,32],[12,36]]) {
  const [x,y] = point(i,j).map(a => a.toFixed(1));
  svg.push('<circle cx="'+x+'" cy="'+y+'" r="4.4" stroke="#faf9f6" stroke-width="1.6" fill="#bc552f"/>');
}
svg.push('</svg>');
await writeFile(new URL('../public/assets/lattice.svg', import.meta.url), svg.join('\n')+'\n');
