import { inOrder } from './puzzle.mjs'
import { finder } from '../src/engine.js'

// 하나라도 있으면 0%, 하나라도 빠지면 100%라고 말하지 않는다.
const percent = (n, all) => { const p = n / (all || 1) * 100; return p > 0 && p < 1 || p > 99 && p < 100 ? Math.round(p * 10) / 10 : Math.round(p) }

// 링크 주소와 출처 번호는 AI의 말이 아니니 빼고 센다. 주소에 든 물음표를 되묻는 말로 세지 않도록.
export const speech = t => t.replace(/\(?\[[^\]]*\]\(https?:[^)]*\)\)?/g, '').replace(/https?:\/\/\S+/g, '').replace(/\[\d[\d, ]*\]/g, '').split('AI 답변으로 정확하지 않은')[0].replaceAll('**', '').trim()
const HABITS = {   // 말버릇: 캐릭터의 성격이 여기서 나온다
  ask: [t => /(알려|말해|말씀|원하|필요하)[가-힣 ]{0,8}면/.test(t), '비율'],          // "예산을 알려주시면", "원하시면"
  emoji: [t => /\p{Emoji_Presentation}/u.test(t), '비율'],
  table: [t => /\|\s*:?-{2,}/.test(t) || /\n[^\n|]+ \| [^\n|]+/.test(t), '비율'],
  length: [t => t.length, '평균'],
  opening: [t => t.split(/(?<=[다요해어])\.\s/)[0].length, '평균']                   // 첫 문장의 글자 수
}
// 말버릇이 그대로 드러난 답 하나. 숫자 옆에 근거로 붙이고 GenRank.com의 그 질문으로 연결한다.
const plainText = s => s.replace(/\[강조 표시 (시작|끝)\]/g, '').replace(/^[\s#>*•·-]+|\*|`/g, '').replace(/\s+/g, ' ').trim()
const cutAt = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…'
const PROOF = {   // 답변 글에서 보여 줄 부분. 앞의 숫자가 작을수록 좋은 예시다.
  ask: t => { const s = t.split(/\n|(?<=[.!?])\s/).map(plainText).filter(x => /알려\s?주시면/.test(x) && x.length <= 70 && !/[|:]/.test(x))[0]; return s && [Math.abs(s.length - 45), s] },
  emoji: t => { const s = t.split('\n').map(plainText).filter(x => /\p{Emoji_Presentation}/u.test(x) && x.length >= 10 && x.length <= 60 && !/\|/.test(x))[0]; return s && [-(t.match(/\p{Emoji_Presentation}/gu).length), s] },
  length: t => [t.length, cutAt(plainText(t), 70)],
  opening: t => { const s = plainText(t.split(/(?<=[다요해어])\.\s/)[0]); return /\n|\|/.test(s) || s.length > 200 ? null : [-s.length, s + '.'] },
  yo: t => { const s = t.split(/\n|(?<=[.!?])\s/).map(plainText).filter(x => /(예요|이에요|어요|해요|네요)[.!]?$/.test(x) && x.length >= 14 && x.length <= 50)[0]; return s && [Math.abs(s.length - 34), s] },
  table: t => { const rows = t.split('\n').filter(x => (x.match(/\|/g) ?? []).length >= 2 && !/-{2,}/.test(x)).map(x => x.split('|').map(plainText).filter(Boolean)); return rows.length >= 4 && rows[0].length >= 3 && rows[0].join('').length <= 40 ? [Math.abs(rows.length - 6), `${rows[0].join(' | ')} … ${rows.length}줄짜리 표`] : null }
}
// 문제로 쓰지 않은 질문까지, 이번 주에 받은 답변 전체에서 세는 사실들. 화면에 보이는 숫자는 모두 여기서 나온다.
export function countFacts(results, models) {
  const asked = results.map(r => models.map(m => {
    const x = r.responses?.find(y => y.model_id === m.model_id); if (x?.status !== 'ok') return null
    const list = inOrder(x); return { shown: list[0]?.name ?? '', sure: list[0]?.at >= 0, names: list.map(e => e.key), text: x.response_text ?? '' }
  }))
  const full = asked.filter(q => q.every(x => x?.names.length))   // 여섯 AI가 모두 이름을 말한 질문
  // 그 AI가 맨 먼저 말한 이름을 나머지 다섯이 이름으로도, 글로도 말하지 않았나
  const only = (q, i) => { const n = q[i].names[0], re = finder([q[i].shown]); return !q.some((x, j) => j !== i && (x.names.includes(n) || x.text.search(re) >= 0)) }
  // 다섯 AI가 같은 이름부터 말했는데 한 AI만 아무도 꺼내지 않은 이름을 말한 질문
  const near = (a, b) => a.includes(b) || b.includes(a)
  const lone = results.flatMap((r, k) => {
    const q = asked[k]; if (!q.every(x => x?.names.length)) return []
    const i = q.findIndex((x, i) => { const rest = q.filter((_, j) => j !== i).map(y => y.names[0]); return x.sure && new Set(rest).size === 1 && only(q, i) && !q.some((y, j) => j !== i && y.names.some(n => near(n, x.names[0]))) })
    const words = n => n.toLowerCase().split(/\s+/), other = q[(i + 1) % q.length]
    if (i >= 0) { const t = q[i].text, at = t.search(finder([other.shown])); if (at >= 0 && at < t.search(finder([q[i].shown]))) return [] }   // 이름 목록에는 빠졌어도 글에서는 먼저 말했다
    if (i >= 0 && words(q[i].shown).some(w => words(other.shown).includes(w))) return []   // 'Saramin AI'와 '사람인 AI'처럼 같은 것의 다른 표기일 수 있다
    return i < 0 || q[i].shown.length > 14 ? [] : [{ slug: r.question.slug, text: r.question.text, i, only: q[i].shown, rest: q[(i + 1) % q.length].shown }]
  })
  const first = q => new Set(q.map(x => x.names[0])).size
  return {
    lone: lone.slice(0, 6),
    questions: asked.length, answers: asked.flat().filter(Boolean).length, full: full.length,
    same: full.filter(q => first(q) === 1).length, apart: full.filter(q => first(q) === models.length).length,
    // 맨 먼저 말한 이름을 나머지 다섯이 한 번도 말하지 않은 질문 수
    alone: models.map((_, i) => full.filter(q => only(q, i)).length),
    // 말버릇마다, AI마다 예시 하나
    show: Object.fromEntries(Object.entries(PROOF).map(([k, f]) => [k, models.map((_, i) => {
      const best = asked.map((q, n) => [q[i]?.text && f(speech(q[i].text)), results[n].question]).filter(x => x[0]).sort((a, b) => a[0][0] - b[0][0] || a[1].slug.localeCompare(b[1].slug))[0]
      return best ? { slug: best[1].slug, text: best[1].text, quote: best[0][1] } : null
    })])),
    // '~요'로 끝나는 문장이 하나라도 있는 답변의 비율
    yo: models.map((_, i) => { const t = asked.map(q => q[i]).filter(x => x?.text); return percent(t.filter(x => /(예요|이에요|어요|아요|해요|돼요|네요|세요|죠)[.!?~\s)]/.test(x.text + ' ')).length, t.length) }),
    habits: Object.fromEntries(Object.entries(HABITS).map(([k, [f, how]]) => [k, models.map((_, i) => {
      const t = asked.map(q => q[i]?.text).filter(Boolean).map(speech), v = t.map(f)
      return how === '비율' ? percent(v.filter(Boolean).length, t.length) : Math.round(v.reduce((a, b) => a + b, 0) / (t.length || 1))
    })]))
  }
}
