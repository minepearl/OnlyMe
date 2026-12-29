import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { castDefs } from './cast.mjs'
const dir = fileURLToPath(new URL('../assets/fonts/', import.meta.url))
const fontFiles = ['Gugi-Regular.ttf', 'IBMPlexSansKR-Bold.ttf', 'IBMPlexSansKR-Medium.ttf'].map(f => dir + f)
const defs = readFileSync(new URL('../src/figures.svg', import.meta.url), 'utf8').match(/<defs>[\s\S]*<\/defs>/)[0].replace('</defs>', castDefs + '</defs>')
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const width = (s, size) => [...s].reduce((w, c) => w + (/[\u1100-\uffdc]/.test(c) ? .95 : c === ' ' ? .32 : .6), 0) * size
function wrap(text, size, max) {
  const out = ['']
  for (const w of text.split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (out.at(-1) && width(t, size) > max) out.push(w); else out[out.length - 1] = t }
  return out
}
export function card(text, me = 4) {
  let size = 74, lines
  do { size -= 4; lines = wrap(text, size, 1080) } while (lines.length > 2 && size > 40)
  const one = i => `<g transform="translate(${62 + i * 155} 318) scale(1.62)"><use href="#${i === me ? 'human' : me > 6 ? 'ai' : `c${i > me ? i - 1 : i}`}"/><use href="#${i === me || me > 6 ? 'plate' : 'hold'}"/>${i === me ? '<rect x="17" y="102" width="56" height="34" fill="#1f3bff" stroke="#17151c" stroke-width="3"/>' : ''}<text x="45" y="128" font-family="Gugi" font-size="24" text-anchor="middle" fill="${i === me ? '#fff' : '#17151c'}">${i + 1}</text></g>`
  const rules = Array.from({ length: 9 }, (_, i) => `<rect y="${290 + i * 38}" width="1200" height="3" fill="#17151c"/>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${defs}<rect width="1200" height="630" fill="#fff"/><rect y="250" width="1200" height="380" fill="#ff9b7a"/>${rules}<rect y="248" width="1200" height="5" fill="#17151c"/>
${lines.slice(0, 2).map((l, i) => `<text x="60" y="${(lines.length > 1 ? 62 : 90) + size * .55 + i * size * 1.25}" font-family="Gugi" font-size="${size}" fill="#17151c">${esc(l)}</text>`).join('')}
<text x="60" y="226" font-family="IBM Plex Sans KR" font-weight="700" font-size="25" fill="#17151c">온리미</text><text x="1140" y="226" font-family="IBM Plex Sans KR" font-size="25" fill="#17151c" text-anchor="end">출처: GenRank.com</text>${[0, 1, 2, 3, 4, 5, 6].map(one).join('')}</svg>`
  return new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans KR' } }).render().asPng()
}
