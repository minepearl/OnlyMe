// GenRank.com 답변으로 이번 주 문제를 낸다.
//   npm run check   질문 50개만 받아 문제가 얼마나 나오는지 본다 (참가 등록 전 키로도 된다)
//   npm run fetch   이번 주 문제를 모두 만든다. 한도가 차면 멈추고, 다시 실행하면 이어서 받는다.
// 매주 월, 화요일에 .github/workflows/weekly.yml(cron '23 0 * * 1,2')이 이 파일을 부른다. 새 측정 주가 끝났으면 다시 받아 data/에 저장하고, 같은 주면 아무것도 받지 않는다.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GenRank, QuotaError } from '../lib/api.mjs'
import { label, makePuzzle, pastAnswers } from '../lib/puzzle.mjs'
import { countFacts } from '../lib/facts.mjs'
import { fetchPrizes } from '../lib/prize.mjs'
import { oddest } from '../src/engine.js'

if (!process.env.GENRANK_API_KEY) {
  console.error('GENRANK_API_KEY가 없어요.\n이 폴더에 .env 파일을 만들고 GENRANK_API_KEY= 뒤에 키를 붙여 넣은 다음 다시 실행하세요.\n  윈도우: Copy-Item .env.example .env; notepad .env\n  맥, 리눅스: cp .env.example .env')
  process.exit(1)
}
const quick = process.argv.includes('--quick'), force = process.argv.includes('--force')
const dir = path.resolve(process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)))
const read = f => readFile(path.join(dir, f), 'utf8').then(JSON.parse)
const config = JSON.parse(await readFile(new URL('../data/config.json', import.meta.url), 'utf8'))
const old = await read('rooms.json').catch(() => null)
const pack = rooms => JSON.stringify(rooms, null, 0).replaceAll('{"slug":', '\n{"slug":')
const api = new GenRank({ key: process.env.GENRANK_API_KEY, base: process.env.GENRANK_API_BASE, cacheDir: process.env.CACHE_DIR })

const { runs } = await api.get('/runs', { scope: 'national' })
const done = [...new Set(runs.filter(r => r.status === 'completed').map(r => r.week_start))].sort().reverse(), week = done[0]
if (!week) throw new Error('끝난 측정이 아직 없어요. 나중에 다시 실행해 주세요.')
if (!quick && !force && old?.status === 'live' && old.week === week && old.complete) {
  if (!old.prizes) try {   // 문제는 그대로 두고 벌칙 가게만 채운다
    const prizes = await fetchPrizes(api, week); if (Object.keys(prizes).length) { await writeFile(path.join(dir, 'rooms.json'), pack({ ...old, prizes })); console.log('벌칙을 살 곳을 받아 넣었어요.') }
  } catch (e) { console.log(`벌칙을 살 곳은 받지 못했어요: ${e.message}`) }
  console.log(`${week} 주는 이미 만들었어요. 다시 만들려면 --force를 붙이세요.`); process.exit(0)
}
console.log(`${week} 주의 답변으로 문제를 냅니다`)

let stopped = null
const guard = async f => { try { return await f() } catch (e) { if (!(e instanceof QuotaError)) throw e; stopped ??= e.message } }
const noCat = new RegExp(config.skipCategories, 'i'), noQ = new RegExp(config.skipQuestions)

// 1. 질문 고르기: 분야마다 고르게, 주마다 다른 자리에서 시작해 새 문제가 섞이게 한다.
const tree = (await guard(() => api.get('/categories', { limit: 1000 }, { week })))?.categories ?? []
const cat = new Map(tree.map(c => [c.key, c]))
const banned = k => { for (let c = cat.get(k); c; c = cat.get(c.parent_key)) if (noCat.test(`${c.key} ${c.name_ko}`)) return true; return false }
const rootOf = k => { let c = cat.get(k); while (c && cat.get(c.parent_key)) c = cat.get(c.parent_key); return c }
const roots = tree.filter(c => !cat.has(c.parent_key) && !banned(c.key) && c.questions)
const turn = Math.floor(Date.parse(week) / 6048e5), lists = []
for (const root of stopped ? [] : quick ? roots.slice(0, 6) : roots) {
  const all = []
  for (let offset = 0; !stopped; offset += 200) {
    const page = await guard(() => api.get(`/categories/${root.key}/questions`, { limit: 200, offset }, { week }))
    all.push(...(page?.questions ?? []))
    if (quick || (page?.questions?.length ?? 0) < 200) break
  }
  const ok = all.filter(q => q.status === 'active' && !q.region_id && !noQ.test(q.text)), step = 7
  const picked = []
  for (let s = 0; s < step; s++) for (let i = (s + turn) % step; i < ok.length; i += step) picked.push(ok[i].slug)
  lists.push(picked)
}
const slugs = []
for (let i = 0; lists.some(l => l[i]); i++) for (const l of lists) if (l[i] && !slugs.includes(l[i])) slugs.push(l[i])
const wanted = slugs.slice(0, quick ? 50 : config.questions)

// 2. 답변 받기 → 문제 만들기
let models = null
const puzzles = [], why = {}, source = new Map(), counted = []
let asked = 0
for (let i = 0; i < wanted.length && !stopped; i += 25) {
  const page = await guard(() => api.get('/questions/results', { slugs: wanted.slice(i, i + 25).join(',') }, { week }))
  for (const result of page?.results ?? []) {
    if (result.week_start && result.week_start !== week) continue
    asked++
    if (!models && result.models?.length >= 6) models = result.models.slice(0, 6)
    const q = result.question, keys = (q.categories ?? []).filter(k => cat.has(k))
    if (!models || keys.some(banned)) { why['다루지 않는 분야'] = (why['다루지 않는 분야'] ?? 0) + 1; continue }
    counted.push(result)
    const p = makePuzzle(result, models)
    if (p.skip) { why[p.skip] = (why[p.skip] ?? 0) + 1; continue }
    const leaf = keys.map(k => cat.get(k)).sort((a, b) => b.level - a.level)[0], root = leaf && rootOf(leaf.key)
    source.set(q.slug, result); puzzles.push({ slug: q.slug, text: q.text, cat: root?.key ?? null, leaf: leaf?.key ?? null, ...p })
  }
  if (!quick) console.log(`  질문 ${asked}/${wanted.length}, 문제 ${puzzles.length}개`)
}
puzzles.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))

// 답변에서 찾지 못한 이름(Gabia ↔ 가비아)은 GenRank에 등록된 다른 표기를 받아 다시 찾는다. 한 번 받은 표기는 계속 쓴다.
const alias = new Map(), look = [...new Set(puzzles.flatMap(p => p.lost.map(x => x.id)))].slice(0, quick ? 25 : config.names)
if (look.length) console.log(`  이름 ${look.length}개의 다른 표기를 확인해요. 1분에 10개쯤이라 몇 분 걸려요.`)
for (const id of look) { const e = await guard(() => api.get(`/entities/${encodeURIComponent(id)}`, {}, { week: 'names' })); alias.set(id, (e?.entity ?? e)?.aliases ?? []) }
for (const p of puzzles) if (p.lost.some(x => alias.get(x.id)?.length)) Object.assign(p, makePuzzle(source.get(p.slug), models, id => alias.get(id) ?? []))

const names = (models ?? []).map(label)
console.log(`\n질문 ${asked}개에서 문제 ${puzzles.length}개가 나왔어요.`)
for (const [k, n] of Object.entries(why)) console.log(`  뺀 질문 ${n}개: ${k}`)
for (const p of puzzles.slice(0, 5)) {
  console.log(`\n"${p.text}"  [${p.words.join(', ')}]`)
  p.a.forEach((a, i) => console.log(`  ${names[i]}: ${a.map(w => p.words[w]).join(' > ')}`))
  console.log(`  서로 지목하면 나가는 AI: ${names[oddest(p.a)]}`)
}

if (puzzles.length) {
const all = puzzles.length * 5, lost = puzzles.flatMap(p => p.lost.filter(x => !x.found).map(x => x.name)), ready = puzzles.filter(p => p.about.filter(x => x.length).length >= 2).length
console.log(`\n회의에 쓸 설명: 이름 ${all}개 가운데 ${all - lost.length}개에서 찾았어요. 문제 ${puzzles.length}개 가운데 ${ready}개에서 설명을 골라 둘러댈 수 있어요.`)
if (lost.length) console.log(`  못 찾은 이름: ${[...new Set(lost)].slice(0, 20).join(', ')}`)
}

// 3. 큰 방에 넣을 지난주 답
const past = done.slice(1, 4)
if (!quick) for (const p of puzzles.slice(0, config.past)) {
  const rows = []
  for (const w of past) {
    if (stopped) break
    const r = await guard(() => api.get(`/questions/${p.slug}/results`, { week: w }, { week }))
    if (r) rows.push({ week: w, a: pastAnswers(r, models, p.keys) })
  }
  if (rows.length === past.length && rows.length) p.past = rows
}
if (stopped) console.log(`\n오늘 한도를 다 써서 여기서 멈췄어요. 한도는 밤 12시(한국 시간)에 다시 차요.\n받은 것은 저장해 뒀으니 그 뒤에 다시 실행하면 이어서 받아요.\n  GenRank 안내: ${stopped}`)
if (quick) {
  await writeFile(path.join(dir, '..', 'check-result.json'), JSON.stringify({ week, models: names, cats: Object.fromEntries(tree.filter(c => puzzles.some(p => p.cat === c.key || p.leaf === c.key)).map(c => [c.key, c.name_ko])), puzzles }, null, 1))
  console.log('\n결과를 check-result.json에 저장했어요. 키는 들어 있지 않아요.')
  process.exit(0)
}

if (puzzles.length < 5 && stopped) { console.log('아직 문제가 모자라 사이트에는 넣지 않았어요. 고장이 아니니 한도가 풀린 뒤 다시 실행하세요.'); process.exit(0) }
if (puzzles.length < 5) throw new Error('문제가 5개도 안 나와 저장하지 않았어요. 이전 문제를 그대로 둡니다.')
if (stopped && old?.status === 'live' && old.complete) { console.log('이전 주 문제를 그대로 둡니다.'); process.exit(0) }
const cats = Object.fromEntries([...new Set(puzzles.flatMap(p => [p.cat, p.leaf]))].filter(Boolean).map(k => [k, cat.get(k).name_ko]))
const prizes = stopped ? null : await fetchPrizes(api, week).catch(() => null)   // 못 받아도 문제는 그대로 쓴다
const rooms = { status: 'live', complete: !stopped, week, models: names, asked, cats, facts: countFacts(counted, models), ...(prizes ? { prizes } : {}),
  puzzles: puzzles.map(({ keys, score, lost, ...p }) => p) }
await mkdir(path.join(dir, 'weeks'), { recursive: true })
await writeFile(path.join(dir, 'rooms.json'), pack(rooms))
// 친구에게 보낸 문제와 질문마다의 쪽이 4주 동안 열리도록 지난 문제를 남긴다.
// 새 주로 넘어갈 때는 지난 rooms.json에서 카테고리와 AI의 설명까지 옮겨 둔다. 지난 질문의 쪽에서도 똑같이 놀 수 있다.
if (old?.status === 'live' && old.week < week && old.puzzles.length >= 10) await writeFile(path.join(dir, 'weeks', old.week + '.json'), JSON.stringify({ week: old.week, models: old.models, cats: old.cats, puzzles: old.puzzles.map(({ slug, text, cat, leaf, words, a, lines, about }) => ({ slug, text, cat, leaf, words, a, lines, about })) }))
await writeFile(path.join(dir, 'weeks', week + '.json'), JSON.stringify({ week, models: names, puzzles: puzzles.map(p => ({ slug: p.slug, text: p.text, words: p.words, a: p.a })) }))
for (const f of (await readdir(path.join(dir, 'weeks'))).sort().reverse().slice(4)) await rm(path.join(dir, 'weeks', f))
console.log(`\n저장했어요. 이번 실행의 API 요청: ${api.calls}번. 다음은 npm run build`)
