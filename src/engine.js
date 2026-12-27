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

// AI의 의심: 자기 답과 가장 다른 참가자를 의심한다.
export function suspect(players, answers, r = Math.random) {
  return players.filter(p => !p.me).map(from => {
    const score = new Map(players.filter(t => t !== from).map(t => [t, distance(answers[from.id], answers[t.id])]))
    return { from, score, to: most(score, r) }
  })
}
const most = (score, r) => {
  const top = Math.max(...score.values()), list = [...score].filter(([, v]) => v === top).map(([p]) => p)
  return list[Math.floor(r() * list.length)]
}

// 사람의 지목: 누구의 어떤 답이 수상한지 근거를 댄다.
// 그 단어를 3등 안에 안 둔 AI는 크게, 다른 자리에 둔 AI는 조금 흔들린다.
// 똑같은 자리에 둔 AI에게는 역효과가 나서 지목한 사람을 의심한다.
// word가 target의 답에 있으면 왜 말했냐고, 없으면 왜 빼놨냐고 따지는 것이다.
export function accuse(votes, me, target, word, answers, r = Math.random) {
  const at = place(answers[target.id], word), left = at === 4
  return votes.map(v => {
    if (v.from === target) return { ...v, first: v.to, mood: 'target' }
    const mine = place(answers[v.from.id], word), score = new Map(v.score)
    const mood = mine === at ? 'against' : (left ? mine === 0 : mine === 4) ? 'strong' : 'weak'
    if (mood === 'against') score.set(me, score.get(me) + 2)
    else score.set(target, score.get(target) + (mood === 'strong' ? 4 : 1))
    const top = Math.max(...score.values())
    return { ...v, score, first: v.to, mood, to: score.get(v.to) === top ? v.to : most(score, r) }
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
export const excuse = (votes, me, kind, other, r) => sway(votes, [[me, EXCUSE[kind]], ...(other ? [[other, 2]] : [])], r)
// from이 보기에 target의 답에서 가장 이상한 단어. 말한 것도, 빼놓은 것도 따진다.
export function strange(from, target, answers, r = Math.random) {
  const mine = answers[from.id], theirs = answers[target.id], gap = w => Math.abs(place(mine, w) - place(theirs, w))
  const all = [...new Set([...theirs, ...mine])], top = Math.max(...all.map(gap)), list = all.filter(w => gap(w) === top)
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
