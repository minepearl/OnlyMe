// 첫 화면에 싣는 '한 판의 끝'. 실제 문제 하나에 사람이 튀는 답을 냈을 때를 게임 규칙(engine.js) 그대로 돌린다.
import { distance, rng, suspect } from '../src/engine.js'

export function sample(R) {
  let best = null
  for (const q of R.puzzles.slice(1)) {                                                  // 첫 문제는 첫 화면 맨 위에 이미 있다
    if (q.a.some(a => a.length < 3) || q.text.length > 24) continue
    const count = [0, 1, 2, 3, 4].map(w => ({ w, said: q.a.filter(a => a.includes(w)).length, first: q.a.filter(a => a[0] === w).length })), top = [...count].sort((a, b) => b.said - a.said || b.first - a.first)[0]
    if (top.said < 6 || top.first < 3) continue                                         // 여섯이 다 말한 이름을 사람만 빼놓는다
    const pick = count.filter(c => c.w !== top.w).sort((a, b) => a.said - b.said).slice(0, 3).map(c => c.w)
    const me = { id: 6, me: true, name: '나' }, players = [...R.models.map((name, id) => ({ id, name })), me], ans = [...q.a, pick]
    const votes = suspect(players, ans, rng(q.slug)), mine = votes.filter(v => v.to === me).length, spread = q.a.reduce((n, a) => n + distance(a, pick), 0) - q.words.join('').length   // 이름이 짧아 바로 읽히는 문제부터
    if (mine >= 5 && (!best || mine > best.mine || (mine === best.mine && spread > best.spread))) best = { q, pick, votes, mine, spread, left: q.words[top.w] }
  }
  return best
}
