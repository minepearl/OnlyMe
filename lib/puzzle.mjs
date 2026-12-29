import { distance, finder, mask } from '../src/engine.js'

// 화면에 쓰는 AI 이름. API가 모델 이름(GPT-6 Luna 등)으로 줘도 서비스 이름으로 맞춘다.
export function label(m) {
  const s = `${m.name} ${m.model_id}`.toLowerCase()
  if (/브리핑|briefing/.test(s)) return '네이버 AI 브리핑'
  if (/ai\s?탭|ai[-_ ]?tab/.test(s)) return '네이버 AI탭'
  if (/개요|overview|aio\b/.test(s)) return '구글 AI 개요'
  if (/gpt|openai/.test(s)) return 'ChatGPT'
  if (/claude|anthropic/.test(s)) return 'Claude'
  if (/gemini/.test(s)) return 'Gemini'
  return m.name
}
// '파이썬 (Python)' → '파이썬'
export const tidy = n => n.normalize('NFKC').replace(/\s*[(\[（][^)\]）]*[)\]）]/g, '').replace(/\s+/g, ' ').trim() || n.trim()
const key = n => tidy(n).toLowerCase().replace(/[\s·'’.-]/g, '')

// 한 AI가 답변에서 이름을 말한 순서. GenRank의 rank에는 같은 순위가 여럿 있을 수 있어서,
// 글에서 찾을 수 있는 이름은 처음 나온 자리대로 다시 놓는다. 글에서 못 찾은 이름은 rank 자리에 그대로 둔다.
export function inOrder(response) {
  const text = response.response_text ?? '', seen = new Set()
  const list = [...(response.entities ?? [])].map(e => ({ key: key(e.name), name: tidy(e.name), id: e.id ?? e.slug ?? null, rank: e.rank, at: text.search(finder([tidy(e.name)])) }))
    .sort((a, b) => a.rank - b.rank || (a.at < 0) - (b.at < 0) || a.at - b.at).filter(e => !seen.has(e.key) && seen.add(e.key))
  const found = list.filter(e => e.at >= 0).sort((a, b) => a.at - b.at)
  return list.map(e => e.at < 0 ? e : found.shift())
}
function orders(result) {
  const names = new Map(), byModel = new Map()
  for (const r of result.responses ?? []) {
    if (r.status !== 'ok') continue
    const list = inOrder(r)
    for (const e of list) { if (!names.has(e.key)) names.set(e.key, { name: e.name, id: e.id, keys: new Set() }); names.get(e.key).keys.add(e.name) }
    byModel.set(r.model_id, { seen: list.map(e => e.key), text: r.response_text ?? '' })
  }
  return { names, byModel }
}
const top3 = (seen, words) => seen.filter(k => words.includes(k)).slice(0, 3).map(k => words.indexOf(k))
const usable = a => a.length >= 2

const html = { lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'", nbsp: ' ' }
const strip = s => s.replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (_, c) => html[c]).replace(/\[강조 표시 (시작|끝)\]/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\[[\d, ]+\]/g, '')
  .replace(/\\([~*_.()\[\]#+-])/g, '$1').replace(/\*+|`+|<\/?[a-z]+\s*\/?>|\p{Extended_Pictographic}\uFE0F?/giu, '').replace(/^\s*\||\|\s*$/g, '').replace(/\s*\|\s*/g, ' – ').replace(/[_#]+|^\s*>+/g, ' ').replace(/^\s*(?:[-•·]|\d+[.)])\s*/, '').replace(/\s+/g, ' ').replace(/\s+([.,!?:])/g, '$1').trim()
const sentence = /[다요죠음함임됨]\.?$/
const junk = /총정리|완벽 ?정리|(?=\S*\d)(?=\S*[a-z])(?=\S*[A-Z])[\w-]{9,}|\d○○|○○\d/
const weak = /꼽|추천|후보|상위권|언급|들 수 있|1위|순위|소개|자료|목록|기준으로|고려/
// 이름을 가렸을 때 힌트가 되는 문장일수록 높은 점수를 준다.
function clue(text, forms, others) {
  const shown = mask(text, forms, others); if (!shown || junk.test(shown)) return null
  const rest = shown.replace(/○○|[\s….,:–—'"《》<>〈〉&]/g, '').length
  if (/\d위.*\d위|\d\S*\s?원.*\d\S*\s?원|GenRank|^\d+\s*[–-]|점수|한 (명|곳|편|개)만/i.test(shown) || (!sentence.test(shown) && !/[:–—…]/.test(shown))) return null   // 순위 나열, 가격표, 상품명
  let n = 0
  if (/^[^가-힣a-z○]*○○/i.test(shown)) n += 3
  if (sentence.test(shown)) n += 2
  if (/…/.test(shown)) n -= 1
  if (/○○.*○○/.test(shown)) n -= 1
  if ((shown.match(/[,·]/g) ?? []).length >= 4) n -= 1.5
  if (weak.test(shown)) n -= 1.5
  if (rest < (weak.test(shown) ? 18 : 10)) return null
  if (rest < 14) n -= 3
  if ((shown.match(/\s[–—]\s/g) ?? []).length >= 2) n -= 2   // 칸이 여러 개인 표 한 줄
  if (others.flat().some(o => shown.includes(o))) n -= 3
  return { text, shown, n }
}
// '근교 여행 – 오사카 – 교토도 즐기기 좋습니다.' 같은 표 한 줄은 그 이름이 나온 칸부터만 쓴다.
function cell(s, find) {
  const cut = [0, ...[...s.matchAll(/\s[–—]\s/g)].map(m => m.index + 3)], from = cut.filter((c, i) => s.slice(c, cut[i + 1]).search(find) >= 0)
  if (cut.length < 3 || !from.length) return s
  const last = from.at(-1); return sentence.test(s.slice(last)) && !/\s[–—]\s/.test(s.slice(last)) ? s.slice(last) : s.slice(from[0])
}
// 답변에서 그 이름이 나온 문장을 좋은 순서로. 긴 문장은 이름 앞뒤로 자른다.
export function clues(text, forms, others = [], max = 72) {
  const find = finder(forms), out = []
  for (const raw of text.split(/\n+|(?<=[^\d\s][.!?])\s+/)) {
    const s = cell(strip(raw), find), at = s.search(find)
    if (at < 0 || s.length < 12) continue
    let from = s.length <= max ? 0 : Math.max(0, Math.min(at - 10, s.length - max)), to = Math.min(s.length, from + max)
    if (from) { const gap = s.indexOf(' ', from) + 1; if (gap && gap <= at) from = gap }                         // 낱말 가운데서 자르지 않는다
    if (to < s.length) { const gap = s.lastIndexOf(' ', to); if (gap > at + 12) to = gap }
    const c = clue((from ? '…' : '') + s.slice(from, to).trim() + (to < s.length ? '…' : ''), forms, others)
    if (c) out.push(c)
  }
  return out.sort((a, b) => b.n - a.n)
}

// 답변에 '가비아(Gabia)'처럼 나란히 적힌 표기를 모은다.
function pairs(text, known) {
  const latin = known.filter(k => !/[가-힣]/.test(k)); if (!latin.length) return []   // '유재석(핑계고)' 같은 설명은 다른 표기가 아니다
  const out = [], v = finder(latin).source
  for (const raw of text.split(/\n+/)) {
    const s = strip(raw), after = s.match(new RegExp(`(?:${v})\\s*[(（]([가-힣][가-힣0-9 ]{1,13})[)）]`, 'i')), before = s.match(new RegExp(`^(.*?)\\s*[(（]\\s*(?:${v})\\s*[)）]`, 'i'))
    if (after) out.push(after[1].trim())
    if (before?.[1]) { const b = before[1].trim(), n = b.length <= 14 ? b : b.split(/[\s,:]+/).at(-1); if (/^[가-힣][가-힣0-9 ]+$/.test(n)) out.push(n) }
  }
  return out
}

// 질문 하나의 AI 답변에서 다섯 단어를 고른다. 못 쓰는 질문이면 이유를 돌려준다.
// aliases(id)는 GenRank에 등록된 다른 표기를 돌려준다.
export function makePuzzle(result, models, aliases = () => []) {
  const { names, byModel } = orders(result)
  if (models.some(m => !byModel.get(m.model_id)?.seen.length)) return { skip: '답하지 않은 AI가 있음' }
  const seen = models.map(m => byModel.get(m.model_id).seen)
  const said = k => seen.filter(s => s.includes(k)).length
  const cand = [...names.keys()].filter(k => said(k) >= 2 && names.get(k).name.length <= 14)
    .sort((a, b) => said(b) - said(a) || seen.reduce((d, s) => d + (s.indexOf(a) + 99) % 99 - (s.indexOf(b) + 99) % 99, 0)).slice(0, 11)
  if (cand.length < 5) return { skip: '함께 말한 이름이 5개가 안 됨' }

  let best = null
  const walk = (from, words) => {
    if (words.length < 5) {
      for (let i = from; i < cand.length; i++)
        if (!words.some(w => w.includes(cand[i]) || cand[i].includes(w))) walk(i + 1, [...words, cand[i]])
      return
    }
    const a = seen.map(s => top3(s, words))
    if (!a.every(usable) || a.filter(x => x.length < 3).length > 1) return
    const kinds = new Set(a.map(String)).size
    let far = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) far += distance(a[i], a[j])
    far /= a.length * (a.length - 1) / 2
    // 답이 다 같으면 숨기 쉽고, 다 다르면 찍기가 된다. 무작위로 고른 답끼리의 거리는 평균 8.6이다.
    if (kinds < 3 || far > 8.2) return
    const score = words.reduce((n, w) => n + said(w), 0) - Math.abs(far - 5) * 2
    if (!best || score > best.score) best = { words, a, score }
  }
  walk(0, [])
  if (!best) return { skip: '답이 너무 같거나 너무 다름' }
  const texts = models.map(m => byModel.get(m.model_id).text)
  const forms = best.words.map(k => { const n = names.get(k), own = [n.name, ...n.keys, ...aliases(n.id).map(tidy)].filter(x => x.length > 1); return [...new Set([...own, ...texts.flatMap(t => pairs(t, own))])] })
    .map((f, i, all) => f.filter(x => x === names.get(best.words[i]).name || !all.some((g, j) => j !== i && g.some(y => key(y).includes(key(x))))))   // 다른 보기와 헷갈리는 표기는 버린다
  // 화면에는 가장 많은 AI가 실제로 쓴 표기를 보인다. 같으면 한글 표기를 고른다
  const uses = f => texts.filter(t => finder([f]).test(t)).length
  const ko = n => /[가-힣]/.test(n)
  const words = forms.map((f, i) => f.filter(x => x.length <= 14).reduce((a, x) => uses(x) > uses(a) || (uses(x) && uses(x) === uses(a) && ko(x) && !ko(a)) ? x : a, names.get(best.words[i]).name))
  const rest = w => forms.filter((_, j) => j !== w)
  const said1 = models.map((_, i) => forms.map((f, w) => clues(texts[i], f, rest(w))[0] ?? null))
  const lines = models.map((m, i) => best.a[i].map(w => said1[i][w]?.n > -2 ? said1[i][w].text : null))
  // 회의에서 둘러댈 때 쓰는 설명: 이름마다 두 문장까지, 어느 AI가 말했는지와 함께
  const about = forms.map((_, w) => said1.map((x, i) => x[w] && { i, ...x[w] }).filter(x => x && x.n > -2.5).sort((a, b) => b.n - a.n).slice(0, 2).map(({ i, text, shown }) => ({ i, text, shown })))
  // 설명을 못 찾았거나, 긴 정식 이름이라 AI들이 다르게 부르는 이름
  const lost = best.words.map((k, w) => ({ id: names.get(k).id, name: words[w], found: about[w].length, long: words[w].length >= 9 && uses(words[w]) < 3 })).filter(x => (!x.found || x.long) && x.id)
  return { words, keys: best.words, a: best.a, lines, about, lost, score: Math.round(best.score * 10) / 10 }
}

// 지난주 답을 같은 다섯 단어로 옮긴다. 두 개도 말하지 않았으면 null
export function pastAnswers(result, models, keys) {
  const { byModel } = orders(result)
  return models.map(m => { const a = top3(byModel.get(m.model_id)?.seen ?? [], keys); return usable(a) ? a : null })
}
