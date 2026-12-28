import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';

// Only publish entries selected in the catalogue. Never scan account repositories.
const root = new URL('../../', import.meta.url);
const file = path => fileURLToPath(new URL(path, root));
const read = path => readFileSync(file(path), 'utf8');
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const projects = JSON.parse(read('.github/showcase/projects.json'));
const output = new Map();
const known = new Set(['intro', 'bug', 'keycap']);

function image(project, name, type) {
  const bytes = readFileSync(file('.github/showcase/' + project.slug + '/' + name));
  return 'data:image/' + type + ';base64,' + bytes.toString('base64');
}

function card(p, phone) {
  const w = phone ? 520 : 1040, h = phone ? 782 : 520;
  const left = phone ? 0 : 416, right = w - left, height = phone ? 366 : h;
  const [base, light, tint] = p.colors;
  const x = phone ? 31 : 44;
  const paragraph = phone ? [554,31,24] : [276,29,22];
  paragraph[0] -= 16 * (p.description.length - 3);
  const buttonY = h - (phone ? 100 : 107);
  const titleY = paragraph[0] - (phone ? 46 : 48);
  const iconSize = phone ? 72 : 88;
  const iconY = phone ? 421 : 73;
  const screenWidth = right * .886;
  const scale = screenWidth / 1000;
  const display = `translate(${left+right/2} ${height/2}) scale(${scale}) translate(-500 -352.5)`;
  const lines = p.description.map((s,i) =>
    `<text x="${x}" y="${paragraph[0]+i*paragraph[1]}">${escape(s)}</text>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="name description">
<title id="name">${escape(p.name)} · ${escape(p.platform)}</title>
<desc id="description">${escape(p.preview)}. ${escape(p.description.join(' '))}</desc>
<defs>
  <clipPath id="card"><rect width="${w}" height="${h}" rx="27"/></clipPath>
  <clipPath id="screen"><rect width="1000" height="705" rx="33"/></clipPath>
  <linearGradient id="button" x2="0" y2="1"><stop stop-color="#343434"/><stop offset="1" stop-color="#19191a"/></linearGradient>
  <radialGradient id="top"><stop stop-color="${light}"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
  <radialGradient id="bottom"><stop stop-color="${tint}"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></radialGradient>
  <linearGradient id="depth" x2=".95" y2=".75"><stop stop-color="#ffffff" stop-opacity=".85"/><stop offset=".47" stop-color="#ffffff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".63"/></linearGradient>
  <filter id="shadow" x="-.4" y="-.45" width="1.8" height="2"><feGaussianBlur stdDeviation="42"/></filter>
</defs>
<style>
@keyframes lift{0%,100%{transform:translateY(0)}50%{transform:translateY(-13px)}}
@keyframes glow{0%,100%{opacity:1}50%{opacity:.7}}
@media (prefers-reduced-motion:no-preference){.window{animation:lift 9s ease-in-out infinite}.shine{animation:glow 9s ease-in-out infinite}}
</style>
<g clip-path="url(#card)" font-family="Helvetica Neue,Arial,sans-serif">
  <rect width="${w}" height="${h}" fill="#030304"/>
  <svg x="${left}" y="0" width="${right}" height="${height}" viewBox="0 0 620 510" preserveAspectRatio="none" overflow="hidden">
    <rect width="620" height="510" fill="${base}"/>
    <ellipse cx="474" cy="12" rx="461" ry="322" fill="url(#top)"/>
    <ellipse cx="22" cy="444" rx="470" ry="368" fill="url(#bottom)" class="shine"/>
    <ellipse cx="628" cy="501" rx="302" ry="240" fill="url(#top)" opacity=".55"/>
    <ellipse cx="-18" cy="-2" rx="275" ry="208" fill="url(#bottom)"/>
    <rect width="620" height="510" stroke="#fff" stroke-opacity=".23" stroke-width="2" fill="none"/>
  </svg>
  <g transform="${display}">
    <rect y="38" width="1000" height="705" rx="36" fill="#060835" opacity=".69" filter="url(#shadow)"/>
    <g class="window">
      <rect x="-2" y="-2" width="1004" height="709" rx="36" fill="#101426" stroke="url(#depth)" stroke-width="4"/>
      <image width="1000" height="705" clip-path="url(#screen)" xlink:href="${image(p,'screen.jpg','jpeg')}"/>
    </g>
  </g>
  <image x="${x-iconSize*.1}" y="${iconY-iconSize/2}" width="${iconSize}" height="${iconSize}" xlink:href="${image(p,'icon.png','png')}"/>
  <text x="${x+iconSize*.82+16}" y="${iconY+7}" font-size="${phone?20:19}" fill="#b9bbc4">${escape(p.platform)}</text>
  <text x="${x-1}" y="${titleY}" fill="#fff" font-weight="700" font-size="${phone?41:42}" letter-spacing="-1.3">${escape(p.name)}</text>
  <g font-size="${paragraph[2]}" letter-spacing="-.3" fill="#c6c6cc">${lines}</g>
  <g transform="translate(${x} ${buttonY})">
    <rect x=".75" y=".75" width="246" height="63" rx="31.5" fill="url(#button)" stroke="#474749" stroke-width="1.5"/>
    <text x="27" y="39.5" font-size="21" fill="white" font-weight="500">Открыть проект</text>
    <path d="M201 39l14-14m-13 0h13v13" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </g>
</g>
<rect x=".65" y=".65" width="${w-1.3}" height="${h-1.3}" rx="26.4" stroke="#fff" stroke-opacity=".12" stroke-width="1.3" fill="none"/>
</svg>\n`;
}

function project(p) {
  assert(/^[a-z0-9][a-z0-9-]*$/.test(p.slug) && !p.slug.endsWith('-mobile') && !known.has(p.slug), 'Invalid or duplicate project id');
  known.add(p.slug);
  assert(p.colors.length===3 && p.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)), p.slug);
  assert(p.description.length>0 && p.description.length<=4, 'Use 1–4 description lines');
  for(const u of [p.url,...Object.values(p.links)]) assert(/^https:\/\/[^\s"<>]+$/.test(u), 'Expected an HTTPS link');
  const src = 'assets/' + p.slug;
  output.set(src+'.svg',card(p,false));
  output.set(src+'-mobile.svg',card(p,true));
  const alt = escape(p.name + '. ' + p.description.join(' ') + ' ' + p.platform + '. ' + p.preview + '. Открыть проект.');
  const links = Object.entries(p.links).map(([label,url],i)=>{
    const link='<a href="'+escape(url)+'">'+escape(label)+'</a>';
    return i===0 ? '<strong>'+link+'</strong>' : link;
  });
  return `<p>
<a href="${escape(p.url)}">
  <picture>
    <source media="(max-width: 880px)" srcset="./${src}-mobile.svg">
    <img width="100%" src="./${src}.svg" alt="${alt}">
  </picture>
</a>
</p>

${links.join(' &nbsp;·&nbsp; ')}`;
}

const [start,end]=['<!-- showcase:start -->','<!-- showcase:end -->'];
const readme = read('README.md');
assert(readme.split(start).length===2 && readme.split(end).length===2 && readme.indexOf(start)<readme.indexOf(end));
const blocks = projects.map(project).join('\n\n');
output.set('README.md',readme.slice(0,readme.indexOf(start)+start.length)+'\n\n'+blocks+'\n\n'+readme.slice(readme.indexOf(end)));
for(const [path,content] of output){
  if(process.argv.includes('--check')) assert(read(path)===content, 'Rebuild '+path);
  else writeFileSync(file(path),content);
}
