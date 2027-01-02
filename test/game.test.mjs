import test from 'node:test'
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import * as bet from '../src/bet.js'
import { climb, light, lunchAlarm, rank, today } from '../src/today.js'
import { countShops } from '../lib/prize.mjs'
import assert from 'node:assert/strict'
import { accuse, double, crowd, stance, distance, excuse, mask, oddest, plan, rng, shuffle, strange, suspect, tally } from '../src/engine.js'
import { countFacts, speech } from '../lib/facts.mjs'
import { CAST, castDefs, habit, lookOf } from '../lib/cast.mjs'
import { PLAIN, POST, VOICES } from '../src/voice.js'
import { clues, inOrder, label, makePuzzle, pastAnswers, tidy } from '../lib/puzzle.mjs'

const P = [0, 1, 2, 3].map(id => ({ id, me: id === 3 })), me = P[3]
test('같은 답은 거리 0, 다를수록 멀다', () => {
  assert.equal(distance([0, 1, 2], [0, 1, 2]), 0); assert.ok(distance([0, 1, 2], [1, 0, 2]) < distance([0, 1, 2], [3, 4, 0]))
})
test('가장 튀는 참가자가 의심받고 쫓겨난다', () => {
  const ans = { 0: [0, 1, 2], 1: [0, 1, 2], 2: [0, 2, 1], 3: [4, 3, 2] }, v = suspect(P, ans)
  assert.ok(v.every(x => x.to === me)); assert.deepEqual(tally(P, ans, v).out, [me])
})
test('떠넘기기: 근거가 맞으면 넘어오고, 같은 답을 공격하면 역효과', () => {
  const ans = { 0: [0, 1, 2], 1: [0, 1, 2], 2: [3, 0, 1], 3: [0, 4, 1] }, v = suspect(P, ans, () => 0)
  const good = accuse(v, me, P[2], 3, ans, () => 0); assert.ok(good.filter(x => x.to === P[2]).length >= 2)
  const miss = accuse(v, me, P[2], 2, { ...ans, 0: [2, 0, 1], 1: [0, 1, 4], 2: [3, 0, 1], 3: [2, 4, 1] }, () => 0); assert.equal(miss[0].mood, 'strong'); assert.equal(miss[1].mood, 'against')
  const bad = accuse(v, me, P[0], 0, ans, () => 0); assert.equal(bad[1].mood, 'against'); assert.equal(bad[1].score.get(me), v[1].score.get(me) + 3)
})
test('맞는 설명을 대면 의심하던 AI의 절반은 반드시 돌아선다', () => {
  const Q = [0, 1, 2, 3, 4, 5, 6].map(id => ({ id, me: id === 6 })), ans = { 0: [0, 1, 2], 1: [0, 1, 2], 2: [0, 1, 2], 3: [0, 1, 2], 4: [0, 2, 1], 5: [0, 1, 3], 6: [4, 3, 2] }, v = suspect(Q, ans, () => 0), n = x => x.filter(y => y.to === Q[6]).length
  assert.equal(n(v), 6); assert.ok(n(excuse(v, Q[6], 'right', null, () => 0)) <= 3); assert.equal(n(excuse(v, Q[6], 'wrong', null, () => 0)), 6)
})
test('같은 씨앗은 같은 판, 방 크기별 라운드', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5, 6], rng('a')), shuffle([1, 2, 3, 4, 5, 6], rng('a')))
  assert.notDeepEqual(Array.from({ length: 5 }, (_, i) => shuffle([1, 2, 3, 4, 5, 6], rng('d' + i)).join()), Array(5).fill('1,2,3,4,5,6'))
  assert.deepEqual([3, 6, 12, 24].map(plan), [{ rounds: 2, leave: 1 }, { rounds: 5, leave: 1 }, { rounds: 5, leave: 2 }, { rounds: 5, leave: 4 }])
})
const models = ['gpt-6-luna', 'claude-haiku', 'gemini-3.5', 'google-ai-overview', 'naver-ai-briefing', 'naver-ai-tab'].map(model_id => ({ model_id, name: model_id }))
const result = lists => ({ models, responses: lists.map((l, i) => ({ model_id: models[i].model_id, status: l.length ? 'ok' : 'empty', response_text: l.map((n, k) => `${k + 1}. **${n}**: ${tidy(n)}은 처음 키우는 사람에게도 잘 맞아요 [1](https://a.b)`).join('\n'), entities: l.map((name, k) => ({ name, rank: k + 1 })) })) })
const dogs = [['푸들', '비숑', '말티즈', '시추'], ['비숑', '불도그', '시추', '말티즈'], ['푸들', '말티즈', '시추', '비숑'], ['시추', '말티즈', '푸들', '비숑', '불도그'], ['푸들 (Poodle)', '말티즈', '시추'], ['말티즈', '푸들', '비숑']]
test('답변에서 다섯 단어 문제를 낸다', () => {
  const p = makePuzzle(result(dogs), models)
  assert.deepEqual([...p.words].sort(), ['말티즈', '불도그', '비숑', '시추', '푸들']); assert.equal(p.a.length, 6)
  assert.deepEqual(p.a[4].map(w => p.words[w]), ['푸들', '말티즈', '시추']); assert.match(p.lines[1][0], /^비숑/); assert.ok(p.about.every((x, k) => x.length === 2 && x.every(y => y.text.includes(p.words[k])))); assert.ok(!p.lines[1][0].includes('http'))
  assert.equal(models.map(label)[oddest(p.a)], 'Claude')
  assert.deepEqual(pastAnswers(result(dogs.map((d, i) => i ? d : ['처음 보는 이름'])), models, p.keys)[0], null)
})
test('영문 이름과 한글 답변을 맞춘다', () => {
  const ko = { Gabia: '가비아', ILLIT: '아일릿', Cafe24: '카페24' }, L = [['Gabia', '후이즈', 'Cafe24', 'ILLIT'], ['Gabia', '호스팅케이알', '후이즈'], ['호스팅케이알', 'Gabia', 'ILLIT'], ['Gabia', '후이즈', '호스팅케이알'], ['Gabia', 'Cafe24', '호스팅케이알'], ['Gabia', '호스팅케이알', '후이즈']]
  const r = { responses: L.map((l, i) => ({ model_id: models[i].model_id, status: 'ok', response_text: l.map(n => `- **${ko[n] ?? n}${n === 'ILLIT' ? '(ILLIT)' : ''}**: 관리 화면이 쉽고 응대가 빨라 처음 쓰는 사람에게 좋습니다.`).join('\n'), entities: l.map((name, k) => ({ id: 'id-' + name, name, rank: k + 1 })) })) }
  const a = makePuzzle(r, models); assert.deepEqual(a.lost.map(x => x.name).sort(), ['Cafe24', 'Gabia']); assert.ok(a.words.includes('아일릿'))
  const b = makePuzzle(r, models, id => ({ 'id-Gabia': ['가비아'], 'id-Cafe24': ['카페24'] })[id] ?? []); assert.deepEqual(b.lost, []); assert.ok(b.words.includes('가비아') && b.words.includes('카페24')); assert.deepEqual(a.a, b.a)
  assert.match(b.about[b.words.indexOf('가비아')][0].shown, /^○○: 관리/)
})
test('못 쓰는 질문은 이유와 함께 뺀다', () => {
  assert.match(makePuzzle(result(dogs.map(() => dogs[3])), models).skip, /너무 같거나/)
  assert.match(makePuzzle(result(dogs.map((d, i) => i ? d : [])), models).skip, /답하지 않은/)
  assert.match(makePuzzle(result(dogs.map((_, i) => ['가' + i, '나' + i, '다' + i])), models).skip, /5개가 안 됨/)
})
test('AI 이름과 인용 대목', () => {
  assert.deepEqual(models.map(label), ['ChatGPT', 'Claude', 'Gemini', '구글 AI 개요', '네이버 AI 브리핑', '네이버 AI탭'])
  assert.ok(clues('가'.repeat(90) + ' 푸들 ' + '나'.repeat(90), ['푸들'])[0].text.length <= 74)
})
test('회의: 맞는 설명은 의심을 덜고, 틀린 설명은 키운다', () => {
  const ans = { 0: [0, 1, 2], 1: [0, 1, 2], 2: [3, 0, 1], 3: [0, 4, 1] }, v = suspect(P, ans, () => 0), mine = x => x.filter(a => a.to === me).length
  assert.ok(mine(excuse(v, me, 'right', null, () => 0)) <= mine(v)); assert.ok(mine(excuse(v, me, 'wrong', null, () => 0)) >= mine(v))
  const passed = excuse(v, me, 'pass', P[2], () => 0); assert.equal(passed[0].score.get(P[2]), v[0].score.get(P[2]) + 2); assert.ok(!passed[2].score.has(P[2]))
  assert.equal(strange(P[0], me, ans), 4)
  assert.equal(strange({ id: 0 }, { id: 1 }, { 0: [3, 0, 1], 1: [0, 1, 2] }), 3)   // 내가 첫 번째로 말한 걸 상대가 빼놓았다
})
test('이름 가리기: 다른 보기가 섞이거나 남는 말이 짧으면 쓰지 않는다', () => {
  const w = ['자바', '자바스크립트', '프렌치 불도그', 'C++', 'R']
  assert.equal(mask('자바스크립트(JavaScript)는 웹 브라우저에서 바로 실행돼요.', '자바스크립트', w), '○○는 웹 브라우저에서 바로 실행돼요.')
  assert.equal(mask('자바는 자바스크립트와 이름만 비슷한 언어예요.', '자바', w), null); assert.equal(mask('프렌치불도그는 잘 짖지 않는 편이에요.', '프렌치 불도그', w), '○○는 잘 짖지 않는 편이에요.')
  assert.equal(mask('C++은 게임 엔진을 만들 때 많이 쓰는 언어예요.', 'C++', w), '○○은 게임 엔진을 만들 때 많이 쓰는 언어예요.'); assert.equal(mask('추천: 자바', '자바', w), null); assert.equal(mask(null, '자바', w), null)
})
test('답변 전체에서 사실을 센다', () => {
  const r = lists => ({ ...result(lists), question: { slug: 's', text: '질문' } }), F = countFacts([r([['애플', '구글'], ['일라이 릴리'], ['애플'], ['애플'], ['애플', '삼성'], ['애플']]), r(dogs), r(Array(6).fill(['가', '나']))], models)
  assert.equal(F.full, 3); assert.equal(F.same, 1); assert.deepEqual(F.alone, [0, 1, 0, 0, 0, 0]); assert.deepEqual(F.lone.map(x => [x.i, x.only, x.rest]), [[1, '일라이 릴리', '애플']]); assert.equal(F.answers, 18); assert.ok(F.yo.every(x => x === 100))
})
test('같은 순위가 여럿이면 글에 나온 순서를 따른다', () => {
  const r = { response_text: '구글을 가장 많이 꼽습니다. 다른 목록에서는 일라이 릴리가 1위이고 애플이 2위입니다.', entities: [{ name: '일라이 릴리', rank: 1 }, { name: '애플', rank: 2 }, { name: '구글', rank: 1 }, { name: 'Shopify', rank: 3 }] }
  assert.deepEqual(inOrder(r).map(e => e.name), ['구글', '일라이 릴리', '애플', 'Shopify'])
})
test('글에서 먼저 말한 이름이 있으면 혼자 딴소리한 것으로 세지 않는다', () => {
  const one = (text, name) => ({ status: 'ok', response_text: text, entities: [{ name, rank: 1 }] })
  const q = text => ({ question: { slug: 's', text: '질문' }, responses: models.map((m, i) => ({ model_id: m.model_id, ...(i === 5 ? one(text, '키위웹툰') : one('네이버웹툰이 좋아요.', '네이버웹툰')) })) })
  assert.equal(countFacts([q('네이버 웹툰이나 키위웹툰이 있습니다.')], models).lone.length, 0); assert.equal(countFacts([q('키위웹툰이 있습니다.')], models).lone.length, 1)
})
test('친구 방: 사람은 의심하는 쪽에 끼지 않고, 의심은 받는다', () => {
  const two = P.map(p => p.id === 2 ? { ...p, human: true } : p), ans = { 0: [0, 1, 2], 1: [0, 1, 2], 2: [4, 3, 2], 3: [0, 1, 2] }, v = suspect(two, ans)
  assert.deepEqual(v.map(x => x.from.id), [0, 1]); assert.ok(v.every(x => x.to === two[2]))
})
test('친구 방: 같은 씨앗이면 두 화면의 판이 똑같이 흘러간다', () => {
  const play = () => { const r = rng('방#1'), ans = { 0: [0, 1, 2], 1: [1, 0, 2], 2: [3, 0, 1], 3: [0, 4, 1] }; let v = suspect(P, ans, r); v = accuse(v, me, P[2], 3, ans, r); v = excuse(v, me, 'pass', P[1], r); return [v.map(x => x.to.id), tally(P, ans, v, 1, r).out[0].id, r()] }
  assert.deepEqual(play(), play())
})
test('캐릭터 여섯은 모두 같은 가짓수의 대사를 갖고, 배포할 그림이 있다', () => {
  assert.equal(VOICES.length, CAST.length); const kinds = o => Object.entries(o).map(([k, v]) => k + typeof v).sort()
  for (const v of VOICES) { assert.deepEqual(kinds(v), kinds(PLAIN)); for (const f of Object.values(v)) if (typeof f === 'function') assert.doesNotMatch(f(3, '이름', 2), /undefined|NaN|\[object/) }
  for (const [i, c] of CAST.entries()) { assert.equal(lookOf(c.name), i); for (const m of ['', 'm', 'h', 'b']) assert.ok(castDefs.includes(`id="c${i}${m}"`)) }
  assert.equal(lookOf('처음 보는 AI'), -1); assert.deepEqual(models.map(label).map(lookOf).sort(), [0, 1, 2, 3, 4, 5])
})
test('말버릇: 링크 주소는 말로 세지 않고, 가장이라는 말은 정말 그럴 때만 쓴다', () => {
  assert.equal(speech('좋아요. ([a.com](https://a.com/?utm=1)) https://b.c/?q=1 [1, 2]'), '좋아요.')
  const names = CAST.map(c => c.name), F = { yo: Array(6).fill(50), alone: Array(6).fill(1), full: 10, habits: { ask: [80, 1, 1, 1, 1, 90], emoji: Array(6).fill(1), table: Array(6).fill(1), length: Array(6).fill(9), opening: Array(6).fill(9) } }
  assert.doesNotMatch(habit(F, names, 0), /여섯 중 가장/); F.habits.ask[5] = 2; assert.match(habit(F, names, 0), /80%.*여섯 중 가장 많이요/); assert.equal(habit(F, ['모르는 AI'], 0), '')
})
test('따지는 근거: 여럿이 말한 걸 뺐거나 혼자 꺼낸 이름을 먼저 고른다', () => {
  const ans = { 0: [0, 1, 2], 1: [0, 2, 1], 2: [2, 0, 3], 3: [1, 2, 4] }
  assert.deepEqual(crowd(me, 0, ans), { said: 3, not: 0, apart: 0, all: 3 }); assert.deepEqual(crowd(me, 4, ans), { said: 0, not: 3, apart: 0, all: 3 })
  assert.equal(strange(P[0], me, ans), 0)   // 셋 다 말한 0을 빼놓았고, 0번은 그걸 첫 번째로 말했다
})
test('표 한 줄에서는 그 이름이 나온 칸부터만 쓴다', () => {
  assert.equal(clues('근교 여행 | 오사카 | 먹거리 외에도 교토, 나라 등 근교 여행을 즐기기 좋습니다.', ['교토'])[0].text, '먹거리 외에도 교토, 나라 등 근교 여행을 즐기기 좋습니다.')
  assert.equal(clues('테마 여행 | 도쿄 | 도시 규모가 크고 선택지가 다양합니다.', ['도쿄'])[0].text, '도쿄 – 도시 규모가 크고 선택지가 다양합니다.')
  assert.equal(clues('5위 | 한국전력기술 | 1억 97만 원 | 4,313만 원 (14위)', ['한국전력기술']).length, 0)
})
test('따지는 방법마다 편드는 AI가 다르다', () => {
  assert.deepEqual([0, 1, 2, 4].map(mine => stance('said', 0, mine)), ['against', 'against', 'against', 'strong'])
  assert.deepEqual([0, 1, 2, 4].map(mine => stance('left', 4, mine)), ['strong', 'weak', 'weak', 'against'])
  assert.deepEqual([0, 1, 2, 4].map(mine => stance('rank', 0, mine)), ['against', 'weak', 'strong', 'none'])
})
test('자기도 똑같이 답해 놓고 따지면 편들던 AI까지 돌아선다. 익명 글은 그대로 통한다', () => {
  const ans = { 0: [0, 1, 2], 1: [1, 2, 0], 2: [3, 0, 1], 3: [3, 1, 0] }, v = suspect(P, ans, () => 0), up = (x, i, p) => Math.round(x[i].score.get(p) - v[i].score.get(p))
  assert.ok(double(me, P[2], 3, ans, 'said')); assert.ok(!double(me, P[2], 0, ans, 'rank'))
  const loud = accuse(v, me, P[2], 3, ans, () => 0, 'said'), soft = accuse(v, me, P[2], 3, ans, () => 0, 'said', true)
  assert.equal(loud[0].mood, 'same'); assert.equal(up(loud, 0, P[2]), 0); assert.equal(up(loud, 0, me), 2)
  assert.equal(soft[0].mood, 'strong'); assert.equal(up(soft, 0, P[2]), 3); assert.equal(up(soft, 0, me), 0)
})
test('익명 글: 역풍이 없고 효과는 절반이며, 글투로 글쓴이를 알 수 없다', () => {
  const ans = { 0: [0, 1, 2], 1: [1, 2, 0], 2: [0, 2, 1], 3: [1, 0, 2] }, v = suspect(P, ans, () => 0), loud = accuse(v, me, P[2], 0, ans, () => 0, 'rank'), soft = accuse(v, me, P[2], 0, ans, () => 0, 'rank', true), up = (x, i, p) => Math.round(x[i].score.get(p) - v[i].score.get(p))
  assert.equal(loud[0].mood, 'against'); assert.equal(up(loud, 0, me), 3); assert.equal(up(loud, 1, P[2]), 6)
  assert.equal(soft[0].mood, 'none'); assert.equal(up(soft, 0, me), 0); assert.equal(up(soft, 1, P[2]), 3)
  assert.deepEqual(Object.keys(POST), ['said', 'left', 'rank', 'hush', 'too']); for (const f of Object.values(POST)) assert.doesNotMatch(f(3, '이름', 1), /undefined/)
})

test('내기 장부: 주소에 적고 읽으면 그대로다', () => {
  const b = { date: '2027-01-02', prize: 'chicken', list: [{ name: '민준', round: 2, votes: 5 }, { name: 'a.b', round: 6, votes: 0 }] }
  assert.deepEqual(bet.read(bet.write(b)), b)
  for (const bad of [null, '', 'x', '2027-01-02~toString~1.1.a', '2027-1-2~coffee~1.1.a']) assert.equal(bet.read(bad), null)
  assert.deepEqual(bet.read('2027-01-02~coffee~7.1.a~1.1.<b>~0.0.c~1.999.d').list, [{ name: 'b', round: 1, votes: 1 }])
  assert.equal(bet.read('2027-01-02~coffee~' + Array.from({ length: 40 }, (_, i) => `1.1.n${i}`).join('~')).list.length, 12)
})
test('내기 장부: 갈라진 주소를 합치고, 어제 장부는 섞지 않는다', () => {
  const me = { name: '나', round: 3, votes: 4 }, a = { name: '가', round: 1, votes: 6 }, b = { name: '다', round: 6, votes: 1 }, day = (date, list) => ({ date, prize: 'coffee', list })
  assert.deepEqual(new Set(bet.merge(day('2027-01-02', [me, a]), day('2027-01-02', [a, b])).list.map(p => p.name)), new Set(['나', '가', '다']))
  assert.deepEqual(bet.merge(day('2027-01-01', [a]), day('2027-01-02', [b])).list, [b])
})
test('꼴찌: 먼저 들킨 사람, 같은 라운드면 표를 더 받은 사람', () => {
  const p = (name, round, votes) => ({ name, round, votes })
  assert.equal(bet.losers([p('가', 1, 1)]), null); assert.deepEqual(bet.losers([p('가', 6, 1), p('나', 6, 1)]), [])
  assert.deepEqual(bet.losers([p('가', 3, 9), p('나', 2, 1), p('다', 2, 4)]).map(x => x.name), ['다'])
  assert.match(bet.verdict({ prize: 'coffee', list: [p('가', 6, 0), p('나', 2, 4)] }), /꼴찌는 나 님.*커피는 나 님이 사요/); assert.match(bet.verdict({ prize: 'snack', list: [p('가', 6, 0), p('나', 2, 4)] }), /편의점 간식은/)
})
test('벌칙 가게: 먼저 말한 AI가 많은 순서, 혼자 말한 가게는 뺀다', () => {
  const r = (...names) => ({ status: 'ok', response_text: names.join('\n'), entities: names.map((name, i) => ({ name, rank: i + 1 })) })
  const c = countShops({ question: { slug: 's', text: 't' }, responses: [r('가카페', '나카페'), r('나카페', '가카페'), r('가카페', '다카페'), { status: 'error' }] })
  assert.equal(c.asked, 3); assert.deepEqual(c.shops, [{ name: '가카페', first: 2, said: 3 }, { name: '나카페', first: 1, said: 2 }]); assert.equal(countShops({ responses: [] }), null)
})

test('오늘의 방: 날짜가 같으면 같은 문제, 다르면 다른 문제', () => {
  const D = { week: '2026-12-27', models: ['a', 'b', 'c', 'd', 'e', 'f'], puzzles: Array.from({ length: 40 }, (_, i) => ({ slug: 's' + i, cat: i % 4 ? 'animals' : 'software', text: '질문' + i, words: ['가', '나', '다', '라', '마'], past: i % 2 ? [{ a: [] }] : undefined })) }
  const slugs = (d, x) => today(D, d, x).puzzles.map(p => p.slug), one = slugs('2027-01-05')
  assert.deepEqual(slugs('2027-01-05'), one); assert.notDeepEqual(slugs('2027-01-06'), one); assert.equal(new Set(one).size, 5)
  assert.ok(!slugs('2027-01-05', one[0]).includes(one[0])); assert.ok(today(D, '2027-01-05').puzzles.every(p => p.cat === 'animals')); assert.ok(today(D, '2027-01-05').puzzles.slice(2).every(p => p.past))
  const week = Array.from({ length: 5 }, (_, i) => slugs('2027-01-0' + (i + 1))).flat(); assert.equal(new Set(week).size, week.length, '며칠 동안 같은 문제가 다시 나오지 않는다')
  assert.equal(light(D.puzzles.slice(0, 8)).length, 8, '쉬운 문제가 모자라면 모두 쓴다')
})
test('승진: 연속으로 버틴 날에 맞는 직급과 조사', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 7, 13, 14, 99].map(rank), ['수습', '정직원', '주임', '대리', '대리', '과장', '부장', '이사', '사장', '사장'])
  assert.deepEqual(climb(3), [5, '과장']); assert.equal(climb(14), undefined)
  assert.deepEqual(['주임', '대리', '과장', '이사', '서울'].map(bet.toward), ['주임으로', '대리로', '과장으로', '이사로', '서울로'])
})
test('점심 알림: 평일 12시 30분에 되풀이된다', () => { const s = lunchAlarm('https://x.test/', '2027-01-05'); assert.match(s, /DTSTART:20270105T123000\r\n/); assert.match(s, /BYDAY=MO,TU,WE,TH,FR/); assert.ok(s.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75 || /^(DESCRIPTION|URL)/.test(l))) })
test('브라우저로 나가는 코드에 문법 오류가 없다', () => {
  const dir = new URL('../src/', import.meta.url), list = readdirSync(dir).filter(f => f.endsWith('.js')); assert.ok(list.length > 8)
  for (const f of list) { const r = spawnSync(process.execPath, ['--check', f], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr) }
})
test('AI들은 서로 누가 누군지 몰라서, 속마음에서 이름 대신 번호로 부르고 사람인지 의심한다', () => {
  for (const v of [PLAIN, ...VOICES]) {
    for (const t of [v.doubtOff('가', '나'), v.doubtNear('가'), v.doubt(2)]) assert.match(t, /설마 사람/)
    assert.match(v.doubt(2), /2번/); for (const t of [v.doubtOff('가', '나'), v.doubtNear('가'), v.doubtSame, v.fresh, v.doubt(2)]) assert.doesNotMatch(t, /지난주의 (나|저)|Claude|Gemini|ChatGPT|구글|네이버/)
  }
})
