// 가짜 GenRank 서버로 받기 → 문제 내기 → 사이트 만들기를 끝까지 돌린다.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('..', import.meta.url)), KEY = 'grk_test_secret', WEEKS = ['2026-12-20', '2026-12-13', '2026-12-06', '2026-11-29']
const run = (args, env) => new Promise(ok => execFile(process.execPath, args, { cwd, env: { ...process.env, ...env } }, (e, a, b) => ok({ code: e?.code ?? 0, out: a + b })))
const MODELS = [['gpt', 'ChatGPT'], ['nb', '네이버 AI 브리핑'], ['claude', 'Claude'], ['gemini', 'Gemini'], ['aio', '구글 AI 개요'], ['nt', '네이버 AI탭']]
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
function answer(slug, week) {
  const words = ['하나', '두울', '세엣', '네엣', '다섯'].map(w => w + slug.replace(/\D/g, ''))
  return { question: { slug, text: `<b>질문</b> ${slug} 뭐가 좋아?`, categories: [slug.split('-')[0] + '-leaf'] }, week_start: week, models: MODELS.map(([model_id, name]) => ({ model_id, name })),
    responses: MODELS.map(([model_id], i) => { const o = [...words]; for (let k = 0; k < i % 4; k++) { const j = hash(slug + week + i + k) % 4;[o[j], o[j + 1]] = [o[j + 1], o[j]] } return { model_id, status: 'ok', response_text: o.map(w => `- ${w}: 정말 추천할 만한 이름이에요 <script>alert(1)</script>`).join('\n'), entities: o.map((name, k) => ({ name, rank: k + 1 })) } }) }
}
export function server(quota = Infinity, per = 40) {
  const st = { used: 0, quota, seen: [] }
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), p = u.pathname, send = (b, c = 200) => r.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(b))
    if (q.headers.authorization !== `Bearer ${KEY}` || u.searchParams.get('language') !== 'ko') return send({ code: 'UNAUTHORIZED' }, 401)
    const slugs = u.searchParams.get('slugs')?.split(',') ?? [], cost = slugs.length || 1
    if (st.used + cost > st.quota) return send({ code: 'QUOTA_EXCEEDED', error: '한도 끝' }, 429)
    st.used += cost; st.seen.push(p); let m
    if (p === '/runs') return send({ runs: [{ week_start: '2026-12-27', status: 'running' }, ...WEEKS.map(week_start => ({ week_start, status: 'completed' }))] })
    if (p === '/categories') return send({ categories: ['animals', 'content', 'health'].flatMap(k => [{ key: k, name_ko: { animals: '동물', content: '콘텐츠', health: '의료' }[k], parent_key: null, level: 0, questions: per }, { key: k + '-leaf', name_ko: k + ' 세부', parent_key: k, level: 1, questions: per }]) })
    if (m = p.match(/^\/categories\/(\w+)\/questions$/)) return send({ questions: [...Array.from({ length: per }, (_, i) => ({ slug: `${m[1]}-q${i}`, text: `질문 ${i}`, status: 'active', region_id: null })), { slug: 'x-old', text: '옛날', status: 'retired' }, { slug: 'x-doc', text: '좋은 병원 어디야', status: 'active' }] })
    if (p === '/questions/results') return send({ results: slugs.map(s => answer(s, WEEKS[0])) })
    if (m = p.match(/^\/questions\/([\w-]+)\/results$/)) return send(answer(m[1], u.searchParams.get('week')))
    if (m = p.match(/^\/entities\/(.+)$/)) return send({ id: m[1], aliases: [] })
    send({ code: 'NOT_FOUND' }, 404)
  })
  return new Promise(ok => s.listen(0, () => ok({ st, base: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })))
}
const setup = async (t, ...a) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ha-')), api = await server(...a); t.after(() => api.close())
  return { api, env: { GENRANK_API_KEY: KEY, GENRANK_API_BASE: api.base, DATA_DIR: dir + '/data', CACHE_DIR: dir + '/cache', OUT_DIR: process.env.KEEP_DIST || dir + '/dist', SITE_URL: 'https://example.test/app' } }
}

test('받기 → 문제 → 사이트, 심사 기준 가운데 기계로 볼 수 있는 조건', async t => {
  const { api, env } = await setup(t), f = await run(['scripts/fetch.mjs'], env); assert.equal(f.code, 0, f.out)
  const R = JSON.parse(await readFile(env.DATA_DIR + '/rooms.json', 'utf8'))
  assert.equal(R.week, WEEKS[0]); assert.ok(R.complete); assert.ok(R.puzzles.length > 20, f.out); assert.deepEqual(R.models, MODELS.map(m => m[1])); assert.equal(R.puzzles[0].past.length, 3)
  assert.ok(!api.st.seen.some(p => p.includes('health'))); assert.ok(!R.puzzles.some(p => p.slug.startsWith('x-')))
  const used = api.st.used; await run(['scripts/fetch.mjs'], env); assert.equal(api.st.used, used + 1, '같은 주는 /runs만 확인')
  // 벌칙 가게가 없던 데이터에는 그것만 채운다
  assert.deepEqual(Object.keys(R.prizes), ['coffee', 'chicken', 'snack']); const { prizes, ...bare } = R; await writeFile(env.DATA_DIR + '/rooms.json', JSON.stringify(bare)); await run(['scripts/fetch.mjs'], env); assert.deepEqual(JSON.parse(await readFile(env.DATA_DIR + '/rooms.json', 'utf8')), { ...bare, prizes })
  const b = await run(['scripts/build.mjs'], env); assert.equal(b.code, 0, b.out)
  const home = await readFile(env.OUT_DIR + '/index.html', 'utf8'); assert.match(home, /AI 6명 중 \d명이/); assert.match(home, /map\.naver\.com\/p\/search\//); assert.match(home, /cafes-transactional-general/)
  const files = (await readdir(env.OUT_DIR, { recursive: true })).filter(x => x.endsWith('.html')).map(x => x.replaceAll('\\', '/')), titles = new Set(), descs = new Set()
  for (const file of files) {
    const html = await readFile(path.join(env.OUT_DIR, file), 'utf8'), hidden = ['404.html', 'friend.html'].includes(file)
    assert.ok(!html.includes('<script>alert') && !html.includes('<b>질문')); assert.ok(!html.includes(KEY)); assert.ok(!/undefined|NaN/.test(html), file)
    assert.equal(html.includes('noindex'), hidden, file); assert.equal(html.match(/<h1/g).length, 1, file); assert.match(html, /style\.css\?v=\w{8}"/)
    assert.match(html, /출처: <a href="https:\/\/www\.genrank\.com/); assert.match(html, /12월 20일 시작 주/)
    if (/^(q|c)\//.test(file)) assert.match(html, /genrank\.com\/ko-kr\/(q|c)\/[^"]+"/, file)
    assert.ok(!/AI 기반|한눈에|인사이트|스마트한/.test(html)); assert.ok(!/\p{Extended_Pictographic}/u.test(html), file)
    titles.add(html.match(/<title>(.*?)</)[1]); descs.add(html.match(/name="description" content="(.*?)"/)[1]); const og = html.match(/og:image" content="https:\/\/example\.test\/app\/([^"]+)"/)[1]; assert.ok(existsSync(path.join(env.OUT_DIR, og)), og)
    for (const [, h] of html.matchAll(/(?:href|src)="([^"#]+?\.(?:html|css|js|svg|woff2))(?:\?v=\w+)?"/g)) if (!h.startsWith('http')) assert.ok(existsSync(path.join(env.OUT_DIR, path.dirname(file), h)), `${file} → ${h}`)
  }
  assert.equal(titles.size, files.length, '제목이 쪽마다 다르다'); assert.equal(descs.size, files.length, '설명이 쪽마다 다르다')
  assert.match(home, /id="slow"[\s\S]*id="broken"/, '게임 파일이 늦거나 못 올 때의 안내가 첫 HTML에 있다')
})
test('새 주가 와도 지난 질문과 카테고리의 쪽은 같은 주소로 열린다', async t => {
  const { env } = await setup(t); await run(['scripts/fetch.mjs'], env)
  const file = env.DATA_DIR + '/rooms.json', now = JSON.parse(await readFile(file, 'utf8')), week = '2026-12-06', slug = now.puzzles[0].slug
  // 지난주에는 있었고 이번 주에는 빠진 문제 하나
  await writeFile(file, JSON.stringify({ ...now, week, cats: { ...now.cats, 'old-cat': '지난 분야' }, puzzles: now.puzzles.map((p, i) => i ? p : { ...p, slug: 'only-last-week', text: '지난주에만 나온 질문은?', leaf: 'old-cat' }) }))
  const f = await run(['scripts/fetch.mjs'], env); assert.equal(f.code, 0, f.out)
  const kept = JSON.parse(await readFile(`${env.DATA_DIR}/weeks/${week}.json`, 'utf8')); assert.ok(kept.cats['old-cat'] && kept.puzzles[0].lines, '카테고리와 설명까지 보관한다')
  const b = await run(['scripts/build.mjs'], env); assert.equal(b.code, 0, b.out)
  const old = await readFile(env.OUT_DIR + '/q/only-last-week.html', 'utf8'); assert.match(old, /지난 문제예요\. 2026년 12월 6일 시작 주/); assert.match(old, /weeks\/2026-12-06\.json/); assert.ok(!old.includes('id="late"'))
  assert.ok(existsSync(`${env.OUT_DIR}/lines/${week}/only-last-week.json`)); assert.ok(existsSync(`${env.OUT_DIR}/q/${slug}.html`))
  assert.ok(!(await readFile(`${env.OUT_DIR}/weeks/${week}.json`, 'utf8')).includes('"lines"'), '한 번에 받는 파일에는 설명을 넣지 않는다')
})
test('한도가 차면 멈추고, 이어서 받는다', async t => {
  const { api, env } = await setup(t, 60), a = await run(['scripts/fetch.mjs'], env); assert.match(a.out, /여기서 멈췄어요/); assert.equal(JSON.parse(await readFile(env.DATA_DIR + '/rooms.json', 'utf8')).complete, false)
  api.st.quota = Infinity; const b = await run(['scripts/fetch.mjs'], env); assert.equal(b.code, 0, b.out); assert.equal(JSON.parse(await readFile(env.DATA_DIR + '/rooms.json', 'utf8')).complete, true)
  assert.equal(api.st.seen.filter(p => p === '/categories').length, 1, '받은 것은 다시 받지 않는다')
})
test('참가 등록 전 키(하루 100번)로도 확인이 끝난다', async t => {
  const { api, env } = await setup(t, 100), r = await run(['scripts/fetch.mjs', '--quick'], env); assert.equal(r.code, 0, r.out); assert.match(r.out, /문제 \d+개가 나왔어요/); assert.ok(!r.out.includes('멈췄어요')); assert.ok(api.st.used <= 100); assert.ok(!existsSync(env.DATA_DIR + '/rooms.json'))
  const saved = await readFile(path.join(env.DATA_DIR, '../check-result.json'), 'utf8'); assert.ok(JSON.parse(saved).puzzles.length > 0 && !saved.includes(KEY))
})
test('키가 없으면 무엇을 해야 하는지 알려 준다', async () => { const r = await run(['scripts/fetch.mjs'], { GENRANK_API_KEY: '' }); assert.notEqual(r.code, 0); assert.match(r.out, /GENRANK_API_KEY가 없어요/) })
