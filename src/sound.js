// 효과음. 소리 파일 없이 브라우저가 그 자리에서 만든다. 켜고 끄는 단추는 모든 쪽 위에 있다.
let ctx, on = true   // 처음부터 켜 둔다. 다만 브라우저는 화면을 한 번 누르기 전에는 소리를 내지 못하게 한다 (wake)
const NOTE = [523, 659, 392, 330, 740, 440]   // AI마다 말소리의 높이가 다르다
export const sound = {
  get on() { return on },
  set(v) { on = v; if (v) wake() }
}
export function wake() {
  const Audio = window.AudioContext ?? window.webkitAudioContext; if (!on || !Audio) return !on
  ctx ??= new Audio(); if (ctx.state !== 'running') ctx.resume?.(); return ctx.state === 'running'
}
function tone(f, at, len, { type = 'square', vol = .05, to = f } = {}) {
  if (!on || !ctx || ctx.state === 'closed') return
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02)
}
export const tap = () => tone(880, 0, .06, { type: 'triangle', vol: .09 })
export const talk = (look = -1, n = 5) => { const f = NOTE[look] ?? 260; for (let i = 0; i < Math.min(7, Math.max(3, n)); i++) tone(f * [1, 1.12, .94, 1.06, .9, 1.18, 1][i], i * .062, .05, { vol: .035 }) }
export const post = () => { tone(988, 0, .08, { type: 'sine', vol: .09 }); tone(1319, .09, .16, { type: 'sine', vol: .09 }) }
export const vote = n => tone(196 * 1.06 ** Math.min(n, 12), 0, .1, { type: 'triangle', vol: .16 })
export const drop = () => { tone(620, .45, .55, { type: 'sawtooth', vol: .06, to: 70 }); tone(60, 1.02, .22, { type: 'sine', vol: .3, to: 35 }) }
// 소리를 못 듣거나 꺼 둔 사람에게는 진동으로도 알린다. 안드로이드만 되고, 움직임을 줄여 둔 기기에서는 떨지 않는다.
const buzz = p => { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) navigator.userActivation?.hasBeenActive && navigator.vibrate?.(p) }
export const called = () => buzz(40)
export const win = () => { buzz([30, 60, 30]); [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, i === 3 ? .5 : .14, { type: 'triangle', vol: .12 })) }
export const lose = () => { buzz([80, 80, 160]); [392, 370, 349, 262].forEach((f, i) => tone(f, i * .17, i === 3 ? .6 : .18, { type: 'triangle', vol: .12 })) }
export const back = () => { tone(294, 0, .3, { type: 'sine', vol: .12, to: 440 }); tone(440, .28, .5, { type: 'sine', vol: .1, to: 294 }) }
