import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dayMs = 86400000;
const months = 'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ');
const green = ['#242730', '#176d42', '#239653', '#36c665', '#65ea88'];
const step = 20, left = 39, top = 69, height = 226;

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

export function render(days) {
  const width = left*2+days.at(-1).col*step;
  const labels=[], cells=[], highlights=[];
  let lastLabel=-5;
  for (const d of days) {
    if (d.date.endsWith('-01') && d.col-lastLabel>=3 && width-d.x>=45) {
      labels.push(`<text x="${d.x-7}" y="32">${months[new Date(d.time).getUTCMonth()]}</text>`);
      lastLabel=d.col;
    }
    cells.push(`<rect x="${d.x-8}" y="${d.y-8}" width="16" height="16" rx="3.6" fill="${green[d.level]}"/>`);
    if (d.level > 0) {
      // Sweep across real contributions without changing any day's colour level.
      const delay = (5 * d.col / (days.at(-1).col + 1)).toFixed(2);
      highlights.push(`<rect class="highlight" opacity="0" x="${d.x-8}" y="${d.y-8}" width="16" height="16" rx="3.6" style="animation-delay:${delay}s"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description">
<title id="title">Публичная активность fuzlik на GitHub</title>
<desc id="description">Календарь с ${days[0].date} по ${days.at(-1).date}. Зелёным отмечены дни с публичной активностью.</desc>
<defs>
  <linearGradient id="bg" x2="1" y2="1"><stop stop-color="#14171d"/><stop offset="1" stop-color="#0b0c11"/></linearGradient>
</defs>
<style>
@media (prefers-reduced-motion:no-preference) {
  .highlight{animation:light 6s ease-in-out infinite}
}
@keyframes light{
  0%,18%,100%{opacity:0}
  7%{opacity:.9}
}
</style>
<rect width="${width}" height="${height}" rx="21" fill="url(#bg)"/>
<g fill="#b7bcc7" font-family="ui-monospace,Menlo,monospace" font-size="17">${labels.join('')}</g>
${cells.join('\n')}
<g fill="none" stroke="#d2ffda" stroke-width="2">
${highlights.join('\n')}
</g>
</svg>\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const days=readDays(readFileSync(process.argv[2],'utf8'));
  writeFileSync(process.argv[3], render(days));
  console.log(days.length, 'days ending',days.at(-1).date,'·',days.filter(d=>d.level>0).length,'active days');
}
