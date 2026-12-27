import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dayMs = 86400000;
const months = 'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ');
const green = ['#242730', '#176d42', '#239653', '#36c665', '#65ea88'];
const step = 20, left = 39, top = 69, height = 226;
const num = n => +n.toFixed(2);

// Keep only dates and colour levels from the anonymous GitHub calendar.
// If the markup changes, fail before replacing the last working SVG.
export function readDays(html) {
  const days = [];
  for (const [td] of html.matchAll(/<td\b[^>]+>/gi)) {
    const date = td.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!date) continue;
    const level = Number(td.match(/\bdata-level="([0-4])"/)?.[1]);
    const time = Date.parse(date + 'T00:00:00Z');
    assert(Number.isFinite(time) && Number.isInteger(level), 'Invalid calendar cell');
    days.push({date, time, level});
  }
  days.sort((a,b) => a.time-b.time);
  assert(days.length >= 360 && days.length <= 378, 'Incomplete contribution calendar');
  const first = days[0].time;
  const offset = new Date(first).getUTCDay();
  for (let i=0; i<days.length; ++i) {
    const d = days[i];
    assert.equal(d.time, first + i*dayMs, 'Missing or repeated date');
    d.col = Math.floor((i+offset)/7);
    d.row = (i+offset)%7;
    d.x = left + step*d.col;
    d.y = top + step*d.row;
  }
  return days;
}

// Aim at the brightest day of a week, with gentle detours over quiet months.
export function route(days, width) {
  const active = new Map(), stops = [];
  for (const d of days) {
    if (d.level > (active.get(d.col)?.level ?? 0)) active.set(d.col, d);
  }
  const bends = [3, 1, 4, 5, 2, 1, 4, 2, 5, 3, 1, 4];
  for (let col=0; col<=days.at(-1).col; col++) {
    if (active.has(col)) stops.push(active.get(col));
    else if (col%5===0 && ![...active.keys()].some(n => Math.abs(col-n)<3)) {
      stops.push({x:left+step*col, y:top+step*bends[(col/5)%bends.length]});
    }
  }
  stops.unshift({x:-44,y:stops[0].y});
  stops.push({x:width+44,y:stops.at(-1).y});
  // Smoothstep between waypoints, then parameterise by distance for a steady gait.
  const path = [];
  let distance=0;
  for (let i=0; i<stops.length-1; ++i) {
    const a=stops[i], b=stops[i+1];
    const count=Math.max(8,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8));
    for (let j=i===0?0:1; j<=count; ++j) {
      const t=j/count;
      const x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t*t*(3-2*t);
      const prev=path.at(-1);
      if (prev) distance+=Math.hypot(x-prev.x,y-prev.y);
      path.push({x,y,distance});
    }
    b.distance=distance;
  }
  for(const [i,p] of path.entries()) {
    const a=path[Math.max(0,i-2)], b=path[Math.min(path.length-1,i+2)];
    p.angle= Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
    p.percent=num(100*p.distance/distance);
  }
  return {path,distance,targets:[...active.values()]};
}

function legs() {
  const lines = [];
  const joints = [[6,3,14,17,26,21,32,15],[3,4,7,22,15,28,21,27],
                  [-2,4,-9,22,-16,28,-22,27],[-5,3,-15,17,-26,20,-32,14]];
  for(const side of [1,-1]) {
    lines.push('<g transform="scale(1 '+side+')">');
    joints.forEach(([x,y,a,b,c,d,e,f],i)=>{
      const phase=(i + (side===1 ? 0 : 1))%2;
      const shape='M'+x+' '+y+' L'+a+' '+b+' '+c+' '+d+' '+e+' '+f;
      lines.push(`<g class="leg p${phase}" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="${shape}" stroke="#210905" stroke-width="6.8"/>
        <path d="${shape}" stroke="url(#red)" stroke-width="4.3"/>
        <path d="M${x} ${y} L${a} ${b} ${c} ${d}" stroke="#ff976b" stroke-width="1.25"/>
        <path d="M${e} ${f}l${(c-e)/2} ${(d-f)/2}" stroke="#ffdbad" stroke-width="1.7"/>
      </g>`);
    });
    lines.push('</g>');
  }
  return lines.join('\n');
}

export function render(days) {
  const width = left*2+days.at(-1).col*step;
  const {path, distance, targets} = route(days,width);
  const duration=num(distance/73);
  const index = Math.floor(path.length*.34);
  const initial=path[index], offset=num(-duration*initial.distance/distance);
  const transform = p => 'translate('+num(p.x)+'px,'+num(p.y)+'px) rotate('+num(p.angle)+'deg)';
  const frames = path.map(p=>p.percent+'%{transform:'+transform(p)+'}').join('\n');
  const trace = path.map(p=>num(p.x)+','+num(p.y)).join(' ');
  const labels=[], cells=[], hits=[], rules=[];
  let lastLabel=-5;
  for (const d of days) {
    if (d.date.endsWith('-01') && d.col-lastLabel>=3 && width-d.x>=45) {
      labels.push(`<text x="${d.x-7}" y="32">${months[new Date(d.time).getUTCMonth()]}</text>`);
      lastLabel=d.col;
    }
    cells.push(`<rect x="${d.x-8}" y="${d.y-8}" width="16" height="16" rx="3.6" fill="${green[d.level]}"/>`);
  }
  targets.forEach((d,i)=>{
    const delay = num(offset + duration*(d.distance/distance - 1));
    rules.push(`.hit${i}{animation:pickup ${duration}s ${delay}s linear infinite}`);
    hits.push(`<g transform="translate(${d.x} ${d.y})"><g class="hit${i}" opacity="0">
      <circle r="13" fill="none" stroke="#90ffb5" stroke-width="2.3"/>
      <path fill="#bcffca" d="M-5-5h10v10H-5zM-16-9h4v4h-4zM10-16h4v4h-4z"/>
    </g></g>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description">
<title id="title">Публичная активность fuzlik на GitHub</title>
<desc id="description">Календарь с ${days[0].date} по ${days.at(-1).date}. Красный паук собирает зелёные клетки.</desc>
<defs>
  <linearGradient id="red" x1="0%" y1="0%" x2="46%" y2="100%">
    <stop stop-color="#ff7847"/><stop offset=".46" stop-color="#ff3518"/><stop offset=".78" stop-color="#fc421b"/><stop offset="1" stop-color="#c41807"/>
  </linearGradient>
  <radialGradient id="glow"><stop stop-color="#ff3811" stop-opacity=".35"/><stop offset="1" stop-color="#fa2602" stop-opacity="0"/></radialGradient>
  <linearGradient id="bg" x2="1" y2="1"><stop stop-color="#14171d"/><stop offset="1" stop-color="#0b0c11"/></linearGradient>
</defs>
<style>
@media (prefers-reduced-motion:no-preference) {
  .walker{animation:walk ${duration}s ${offset}s linear infinite}
  .leg{animation:step .41s ease-in-out infinite}
  .p1{animation-delay:-.205s}
  .silk{animation:spin ${duration}s ${offset}s linear infinite}
  ${rules.join('\n  ')}
}
@keyframes walk{
${frames}
}
@keyframes step{
  0%,100%{transform:rotate(-14deg)}
  50%{transform:rotate(14deg)}
  75%{transform:scale(.94,.82)}
}
@keyframes spin{from{stroke-dashoffset:95;opacity:.65}to{stroke-dashoffset:${num(95-distance)};opacity:.65}}
@keyframes pickup{
  0%{opacity:0;transform:scale(.45)}
  1%{opacity:1;transform:translateY(-3px) scale(1)}
  3.8%,100%{opacity:0;transform:translateY(-27px) scale(.5)}
}
</style>
<rect width="${width}" height="${height}" rx="21" fill="url(#bg)"/>
<g fill="#b7bcc7" font-family="ui-monospace,Menlo,monospace" font-size="17">${labels.join('')}</g>
${cells.join('\n')}
<polyline class="silk" points="${trace}" opacity="0" stroke="#e1dfdc" stroke-linecap="round" stroke-width="1.7" fill="none" stroke-dasharray="95 ${Math.ceil(distance+100)}"/>
${hits.join('\n')}
<g class="walker" transform="translate(${num(initial.x)} ${num(initial.y)}) rotate(${num(initial.angle)})">
  <ellipse rx="48" ry="38" fill="url(#glow)"/>
  ${legs()}
  <path d="M-26 0L-10-10 2-4 9-7 16 0 9 7 2 4-10 10Z" fill="#270806" stroke="#210805" stroke-width="4"/>
  <path d="M-26 0L-10-10 2 0-10 10Z" fill="url(#red)" stroke="#ff6936" stroke-width="1.5"/>
  <path d="M-26 0L-10-10 2 0-10-6Z" fill="#ffb28a"/>
  <path d="M-19 0L-10-5-3 0-10 5Z" fill="#40100b"/>
  <path d="M-15 0L-10-3-6 0-10 3Z" fill="#ff4a24"/>
  <path d="M0 0L7-8 15-5 18 0 15 5 7 8Z" fill="url(#red)" stroke="#ff9b67" stroke-width="1.2"/>
  <path d="M9-5L16-3 12-1ZM9 5L16 3 12 1Z" fill="#fffbed"/>
</g></svg>\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const days=readDays(readFileSync(process.argv[2],'utf8'));
  writeFileSync(process.argv[3], render(days));
  console.log(days.length, 'days ending',days.at(-1).date,'·',days.filter(d=>d.level>0).length,'active days');
}
