// 판이 끝나면 주는 종이: 들키면 해고 통지서, 버티면 사원증. 브라우저 안에서 그려서 어디에도 올리지 않는다.
const INK = '#17151c', WALL = '#ff9b7a', ME = '#1f3bff', RED = '#e23b2e', SOFT = '#625a63', W = 1080, H = 1350
const big = n => `400 ${n}px Gugi, "IBM Plex Sans KR", sans-serif`, txt = (n, w = 600) => `${w} ${n}px "IBM Plex Sans KR", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`

// 화면에 있는 그림(#human, #bare, #c0…)을 그대로 이미지로 바꾼다
async function figure(id, box = '0 0 90 100') {
  const defs = [...document.querySelectorAll('body > svg defs')].map(d => d.outerHTML).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="900" height="1000">${defs}<use href="#${id}"/></svg>`
  const img = new Image(); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try { await img.decode(); return img } finally { setTimeout(() => URL.revokeObjectURL(img.src), 1000) }
}
function wrap(c, text, max) {
  const out = ['']
  for (const w of text.split(' ')) { const t = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (out.at(-1) && c.measureText(t).width > max) out.push(w); else out[out.length - 1] = t }
  return out
}
const lines = (c, text, x, y, max, gap, most = 3) => { const l = wrap(c, text, max); l.slice(0, most).forEach((t, i) => c.fillText(i === most - 1 && l.length > most ? t + '…' : t, x, y + i * gap)); return y + Math.min(most, l.length) * gap }
function stamp(c, text, x, y, color, turn) {
  c.save(); c.translate(x, y); c.rotate(turn); c.globalAlpha = .9; c.strokeStyle = c.fillStyle = color; c.lineWidth = 10
  c.beginPath(); c.arc(0, 0, 108, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 92, 0, 7); c.stroke()
  c.font = big(text.length > 2 ? 46 : 64); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 4); c.restore()
}

// out: 들켰나, rows: [[이름, 내용], …], note: 아래 한 줄, site: 주소
export async function paper({ out, rows, note, site, date }) {
  await Promise.all([document.fonts?.load(big(80), '해고 통지서 사원증'), document.fonts?.load(txt(40), '가나다'), document.fonts?.load(txt(40, 700), '가나다')]).catch(() => {})
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const c = cv.getContext('2d'), face = await figure(out ? 'bare' : 'human')
  c.fillStyle = WALL; c.fillRect(0, 0, W, H); c.fillStyle = INK; for (let y = 42; y < H; y += 76) c.fillRect(0, y, W, 5)
  const x = 90, y = out ? 90 : 170, w = W - 180, h = H - y - 90
  if (!out) { c.fillStyle = ME; c.beginPath(); c.moveTo(430, 0); c.lineTo(500, 0); c.lineTo(566, 190); c.lineTo(514, 190); c.closePath(); c.moveTo(650, 0); c.lineTo(580, 0); c.lineTo(514, 190); c.lineTo(566, 190); c.closePath(); c.fill() }
  c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke()
  if (!out) { c.fillStyle = INK; c.beginPath(); c.roundRect(470, y + 26, 140, 26, 13); c.fill() }
  c.fillStyle = INK; c.textAlign = 'center'; c.font = big(out ? 96 : 84); c.fillText(out ? '해고 통지서' : '사원증', W / 2, y + (out ? 140 : 150))
  c.fillRect(x + 50, y + (out ? 180 : 190), w - 100, 6)
  const py = y + 232, pw = 270, ph = 300
  c.fillStyle = WALL; c.fillRect(x + 56, py, pw, ph); c.save(); c.beginPath(); c.rect(x + 56, py, pw, ph); c.clip(); c.drawImage(face, x + 56 - 10, py + 12, 290, 322); c.restore(); c.lineWidth = 7; c.strokeRect(x + 56, py, pw, ph)
  c.textAlign = 'left'; const tx = x + 370, tw = w - 370 - 50; let ty = py + 28
  for (const [k, v] of rows.slice(0, 3)) { c.fillStyle = SOFT; c.font = txt(28, 500); c.fillText(k, tx, ty); c.fillStyle = INK; c.font = txt(44, 700); lines(c, v, tx, ty + 50, tw, 50, 1); ty += 104 }
  ty = py + ph + 68
  for (const [k, v] of rows.slice(3)) { c.fillStyle = SOFT; c.font = txt(30, 500); c.fillText(k, x + 56, ty); c.fillStyle = INK; c.font = txt(40, 700); ty = lines(c, v, x + 56, ty + 50, w - 112, 50, 2) + 22 }
  c.fillStyle = SOFT; c.font = txt(28, 500); c.fillText(date, x + 56, y + h - 210); c.fillStyle = INK; c.font = txt(32, 500); lines(c, note, x + 56, y + h - 164, w - 340, 44, 2)
  stamp(c, out ? '사람' : 'AI 맞음', x + w - 150, y + h - 214, out ? RED : ME, out ? -.22 : .16)
  c.fillStyle = INK; c.fillRect(x, y + h - 82, w, 82); c.fillStyle = '#fff'; c.font = big(36); c.fillText('온리미', x + 40, y + h - 28); c.textAlign = 'right'
  let size = 28; do c.font = txt(size--, 500); while (size > 16 && c.measureText(`${site}   출처: GenRank.com`).width > w - 260)
  c.fillText(`${site}   출처: GenRank.com`, x + w - 40, y + h - 30)
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/png'))
}
