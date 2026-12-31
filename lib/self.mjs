import { distance, rng, suspect, tally } from '../src/engine.js'

// 같은 질문을 지난주의 자기에게 했을 때의 답과 견준다. 지난주 답까지 받아 둔 게임 문제에서만 센다.
// 한 주 전, 두 주 전, 세 주 전을 따로 세어, 시간이 흘러 바뀐 것인지 물을 때마다 바뀌는 것인지 가른다.
export function compareSelf(R) {
  const list = R.puzzles.filter(p => p.past?.length), weeks = Math.max(0, ...list.map(p => p.past.length)), pct = (n, all) => all ? Math.round(n / all * 100) : 0
  const rows = [], blank = () => R.models.map(() => ({ n: 0, first: 0, same: 0, out: 0 })), per = blank(), ago = []
  for (let k = 0; k < weeks; k++) {
    let n = 0, first = 0
    for (const p of list) R.models.forEach((_, i) => {
      const now = p.a[i], old = p.past[k]?.a[i]; if (!old) return
      n++; if (now[0] !== old[0]) first++
      if (k) return
      const q = per[i]; q.n++; q.first += now[0] !== old[0]; q.same += now.join() === old.join()
      // 이번 주 여섯 사이에 지난주의 자기를 세워 놓고 일곱이 투표하면 지난주의 자기가 쫓겨나나
      const seats = [...R.models.map((_, id) => ({ id })), { id: 'old' }], ans = { ...p.a, old }, r = rng(p.slug + i), votes = suspect(seats, ans, r), out = tally(seats, ans, votes, 1, r).out[0].id === 'old'
      q.out += out; rows.push({ slug: p.slug, text: p.text, words: p.words, i, now, old, week: p.past[0].week, out, self: votes.find(v => v.from.id === i).to.id === 'old', far: distance(now, old) })
    })
    ago.push({ n, first, pct: pct(first, n) })
  }
  // 비교 기준: 같은 주의 다른 AI와는 첫 이름이 얼마나 다른가
  let pairs = 0, apart = 0
  for (const p of list) for (let i = 0; i < p.a.length; i++) for (let j = i + 1; j < p.a.length; j++) { pairs++; apart += p.a[i][0] !== p.a[j][0] }
  return { questions: list.length, ago, others: { n: pairs, first: apart, pct: pct(apart, pairs) }, per: per.map(q => ({ ...q, pct: pct(q.first, q.n) })), same: pct(per.reduce((s, q) => s + q.same, 0), per.reduce((s, q) => s + q.n, 0)), rows: rows.sort((a, b) => b.self - a.self || b.out - a.out || b.far - a.far || a.slug.localeCompare(b.slug)) }
}
