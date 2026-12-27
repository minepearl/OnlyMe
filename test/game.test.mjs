import test from 'node:test'
import assert from 'node:assert/strict'
import { accuse, distance, excuse, mask, oddest, plan, rng, shuffle, strange, suspect, tally } from '../src/engine.js'
import { countFacts } from '../lib/facts.mjs'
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
  const miss = accuse(v, me, P[2], 2, { ...ans, 0: [2, 0, 1], 1: [0, 1, 4], 2: [3, 0, 1] }, () => 0); assert.equal(miss[0].mood, 'strong'); assert.equal(miss[1].mood, 'against')
  const bad = accuse(v, me, P[0], 0, ans, () => 0); assert.equal(bad[1].mood, 'against'); assert.equal(bad[1].score.get(me), v[1].score.get(me) + 2)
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
