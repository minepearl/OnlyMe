// 게임 규칙. 브라우저와 시험이 같은 파일을 쓴다.
// 답은 다섯 단어의 번호를 1등부터 적은 배열이다. 예: [0, 2, 1]

export function rng(seed) {            // 같은 씨앗이면 같은 판 (오늘의 방)
  let h = 1779033703
  for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 3432918353), h = h << 13 | h >>> 19
  return () => {
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}
export const shuffle = (list, r = Math.random) => {
  const a = [...list]
  for (let i = a.length; i > 1;) { const j = Math.floor(r() * i--); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const place = (answer, word) => { const i = answer.indexOf(word); return i < 0 ? 4 : i }
export const distance = (a, b) => [0, 1, 2, 3, 4].reduce((d, w) => d + Math.abs(place(a, w) - place(b, w)), 0)

// AI의 의심: 증거는 없으니, 자기 답과도 다른 모두의 답과도 가장 동떨어진 참가자를 의심한다.
export function suspect(players, answers, r = Math.random) {
  const apart = new Map(players.map(t => [t, players.reduce((s, o) => s + distance(answers[t.id], answers[o.id]), 0) / (players.length - 1 || 1) / 2]))
  return players.filter(p => !p.me && !p.human).map(from => {   // human: 친구 방에서 같이 숨은 사람
    const score = new Map(players.filter(t => t !== from).map(t => [t, distance(answers[from.id], answers[t.id]) + apart.get(t)]))
    return { from, score, to: most(score, r) }
  })
}
const most = (score, r) => {
  const top = Math.max(...score.values()), list = [...score].filter(([, v]) => v === top).map(([p]) => p)
  return list[Math.floor(r() * list.length)]
}

// 사람의 지목: 누구의 어떤 답이 수상한지 근거를 댄다. 따지는 방법(kind)은 셋이다.
//   said 왜 말했냐: 그 이름을 뺀 AI가 편들고, 자기도 말한 AI는 발끈한다.
//   left 왜 빼놨냐: 그 이름을 말한 AI가 편들고(맨 먼저 말했으면 크게), 자기도 뺀 AI는 발끈한다.
//   rank 왜 그 등수냐: 다른 등수에 둔 AI가 편들고(두 칸 차이면 크게), 같은 등수에 둔 AI는 발끈한다. 안 말한 AI는 끼지 않는다.
// quiet: 익명 글. 발끈하는 AI가 없는 대신 효과가 절반이다.
// 자기도 똑같이 답해 놓고 대놓고 따지면(same) 편들 AI도 넘어오지 않고 되레 따진 쪽을 의심한다. 익명 글은 누가 썼는지 모르니 그대로 통한다.
export const stance = (kind, at, mine) => kind === 'left' ? (mine === 4 ? 'against' : mine === 0 ? 'strong' : 'weak')
  : kind === 'rank' ? (mine === 4 ? 'none' : mine === at ? 'against' : Math.abs(mine - at) > 1 ? 'strong' : 'weak') : mine === 4 ? 'strong' : 'against'
// 따지는 쪽도 그 이름을 두고 상대와 똑같이 했나
export const double = (me, target, word, answers, kind) => stance(kind, place(answers[target.id], word), place(answers[me.id], word)) === 'against'
export function accuse(votes, me, target, word, answers, r = Math.random, kind = null, quiet = false) {
  const at = place(answers[target.id], word); kind ??= at === 4 ? 'left' : 'said'
  const same = !quiet && double(me, target, word, answers, kind)
  return votes.map(v => {
    if (v.from === target) return { ...v, first: v.to, mood: 'target' }
    const side = stance(kind, at, place(answers[v.from.id], word)), mood = same && ['strong', 'weak'].includes(side) ? 'same' : side, score = new Map(v.score)
    if (mood === 'against') { if (!quiet) score.set(me, score.get(me) + 3) }
    else if (mood === 'same') score.set(me, score.get(me) + 2)
    else if (mood !== 'none') score.set(target, score.get(target) + (mood === 'strong' ? 6 : 2) / (quiet ? 2 : 1))
    const top = Math.max(...score.values())
    return { ...v, score, first: v.to, mood: quiet && mood === 'against' ? 'none' : mood, to: score.get(v.to) === top ? v.to : most(score, r) }
  })
}

// 회의: 말 한마디로 모두의 의심을 올리거나 내린다. 의심이 가장 큰 참가자가 바뀌면 표도 옮겨 간다.
export function sway(votes, deltas, r = Math.random) {
  return votes.map(v => {
    const score = new Map(v.score)
    for (const [p, d] of deltas) if (p !== v.from) score.set(p, score.get(p) + d)
    const top = Math.max(...score.values())
    return { ...v, score, to: score.get(v.to) === top ? v.to : most(score, r) }
  })
}
// 추궁받았을 때의 대답. right: 그 이름에 맞는 설명, wrong: 다른 이름의 설명, pass: 같은 이름을 말한 참가자에게 넘기기
export const EXCUSE = { right: -3, plain: -1, pass: 0, honest: 1, wrong: 2, silent: 2 }
// 맞는 설명을 댔으면 의심하던 AI의 절반은 반드시 돌아선다. 의심이 옅은 쪽부터 돌린다.
export function excuse(votes, me, kind, other, r = Math.random) {
  const after = sway(votes, [[me, EXCUSE[kind]], ...(other ? [[other, 2]] : [])], r); if (kind !== 'right') return after
  const next = v => Math.max(...[...v.score].filter(([p]) => p !== me).map(([, s]) => s)), foes = after.filter(v => v.to === me).sort((a, b) => a.score.get(me) - next(a) - b.score.get(me) + next(b))
  const turn = new Set(foes.slice(0, Math.max(0, foes.length - Math.floor(votes.filter(v => v.to === me).length / 2))))
  return after.map(v => { if (!turn.has(v)) return v; const score = new Map(v.score).set(me, next(v) - .1); return { ...v, score, to: most(score, r) } })
}
// 그 이름을 두고 target 말고 몇 명이 말했고(said), 몇 명이 뺐고(not), 몇 명이 다른 등수에 뒀나(apart)
export function crowd(target, word, answers) {
  const at = place(answers[target.id], word), others = Object.entries(answers).filter(([id]) => +id !== target.id).map(([, a]) => place(a, word)), said = others.filter(p => p < 4).length
  return { said, not: others.length - said, apart: at === 4 ? 0 : others.filter(p => p < 4 && p !== at).length, all: others.length }
}
// from이 target에게 따질 이름. 여럿이 말한 걸 혼자 빼놨거나 아무도 안 한 말을 혼자 한 것처럼, 근거가 큰 것부터 고른다.
export function strange(from, target, answers, r = Math.random) {
  const mine = answers[from.id], theirs = answers[target.id], gap = w => Math.abs(place(mine, w) - place(theirs, w))
  const proof = w => { const c = crowd(target, w, answers); return !gap(w) ? 0 : mine.includes(w) && theirs.includes(w) ? c.apart * 1.1 : theirs.includes(w) ? c.not : c.said }
  const all = [...new Set([...theirs, ...mine])], weigh = w => proof(w) * 10 + gap(w), top = Math.max(...all.map(weigh)), list = all.filter(w => weigh(w) === top)
  return top ? list[Math.floor(r() * list.length)] : theirs[0]
}

// 같은 이름의 여러 표기(가비아, Gabia)를 글에서 찾는다. 띄어쓰기는 무시하고, 영문은 다른 단어의 일부면 세지 않는다.
export const finder = names => new RegExp([...names].sort((a, b) => b.length - a.length).map(n => {
  const s = [...n.replace(/\s/g, '')].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*')
  return (/^[a-z0-9]/i.test(n) ? '(?<![a-z0-9])' : '') + s + (/[a-z0-9]$/i.test(n) ? '(?![a-z0-9])' : '')
}).join('|'), 'gi')
// 설명 문장에서 이름을 가린다. 남는 말이 너무 짧으면 쓰지 않는다.
export function mask(text, names, others) {
  if (!text) return null
  const mine = [names].flat(), longer = others.flat().filter(o => mine.some(n => o !== n && o.includes(n)))   // 자바를 가릴 때 자바스크립트가 있으면 헷갈린다
  const bare = text.replace(/\s*[(（][^)）]*[)）]/g, ''), out = bare.replace(finder(mine), '○○')
  if (longer.length && finder(longer).test(text)) return null
  return out !== bare && out.replace(/○○|[\s….,]/g, '').length >= 10 ? out : null
}

// 표를 세어 k명을 내보낸다. 동점이면 전체와 더 다른 답이 나간다.
// 여러 명이 나가는 큰 방에서는 한두 표로 쫓겨나지 않도록, 열에 한 표가 안 되면 표가 없는 것으로 본다.
export function tally(players, answers, votes, k = 1, r = Math.random) {
  const count = new Map(players.map(p => [p, 0]))
  for (const v of votes) count.set(v.to, count.get(v.to) + 1)
  const odd = new Map(players.map(p => [p, players.reduce((s, o) => s + distance(answers[p.id], answers[o.id]), 0) + r() * .5]))
  const few = k > 1 ? players.length / 10 : 0, weight = p => count.get(p) > few ? count.get(p) : 0
  const out = [...players].sort((a, b) => weight(b) - weight(a) || odd.get(b) - odd.get(a)).slice(0, k)
  return { count, out }
}

// 사람 없이 AI끼리만 지목하면 누가 나가나
export function oddest(answers) {
  const players = answers.map((a, id) => ({ id, a })).filter(p => p.a)
  const ans = Object.fromEntries(players.map(p => [p.id, p.a])), r = () => 0
  return tally(players, ans, suspect(players, ans, r), 1, r).out[0].id
}

export const plan = n => ({ rounds: Math.min(5, n - 1), leave: Math.max(1, Math.round(n / 6)) })
