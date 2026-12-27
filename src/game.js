import { rng, shuffle, suspect, accuse, excuse, strange, sway, mask, tally, plan } from './engine.js'

const $ = (s, el = document) => el.querySelector(s)
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue
    if (k === 'on') e.addEventListener('click', v)
    else if (k in e && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e
}
const B = document.body.dataset, board = $('#board'), lineup = $('#lineup')
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const store = {
  get() { try { return { seen: [], ...JSON.parse(localStorage.getItem('onlyme')) } } catch { return { seen: [] } } },
  set(v) { try { localStorage.setItem('onlyme', JSON.stringify({ ...this.get(), ...v })) } catch {} }
}
const kst = (days = 0) => new Date(Date.now() + 9 * 36e5 + days * 864e5).toISOString().slice(0, 10)
const shut = n => /(핑|탭|전)$/.test(n), i_ga = n => n + (shut(n) ? '이' : '가'), was_ = n => n + (shut(n) ? '이었어요' : '였어요')
const day = s => { const [, m, d] = s.split('-').map(Number); return `${m}월 ${d}일` }
const genrank = slug => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`
const cite = slug => el('p', { className: 'cite' }, '출처: ', el('a', { href: genrank(slug) }, 'GenRank.com에서 이 질문의 AI 답변 보기'), `, ${day(D.week)} 시작 주`)

// ── 문제 받기 ──
let D, pending
function load(url = B.rooms) {
  if (D?.url === url) return Promise.resolve(D)
  if (pending) return pending
  const slow = setTimeout(() => status('문제를 가져오고 있어요.'), 700), stop = new AbortController(), limit = setTimeout(() => stop.abort(), 15000)
  return pending = fetch(url, { signal: stop.signal })
    .then(r => { if (!r.ok) throw Object.assign(new Error('http'), { status: r.status }); return r.json() })
    .then(d => { status(''); return D = { ...d, url } })
    .finally(() => { clearTimeout(slow); clearTimeout(limit); pending = null })
}
const status = (t, retry) => { const s = $('#status'); if (!s) return; s.textContent = t; if (retry) s.append(' ', el('button', { type: 'button', on: retry }, '다시 가져오기')) }
const enter = start => load().then(start, () => status('문제를 가져오지 못했어요.', () => enter(start)))

// ── 줄 세우기 ──
function figure(p) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 90 150'); svg.setAttribute('aria-hidden', 'true')
  for (const id of [p.me ? (p.out ? 'bare' : 'human') : 'ai', 'plate']) {
    if (id === 'plate' && p.me) { const r = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x: 17, y: 102, width: 56, height: 34, stroke: '#17151c', 'stroke-width': 3, class: 'plate' })) r.setAttribute(k, v); svg.append(r); continue }
    const u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#' + id); svg.append(u)
  }
  const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 45); t.setAttribute('y', 127); t.setAttribute('class', 'n'); t.textContent = p.no; svg.append(t)
  return svg
}
function stand(players, { heat, leaving = [] } = {}) {
  const many = players.length > 8
  lineup.style.setProperty('--cols', many ? Math.min(9, Math.ceil(players.length / Math.ceil(players.length / 9))) : players.length)
  lineup.classList.toggle('many', many)
  lineup.replaceChildren(...players.map(p => {
    const gone = p.out && !p.me && !leaving.includes(p)
    const li = el('li', { className: [p.me && 'me', gone && 'out', leaving.includes(p) && 'leaving', p.me && p.out && 'caught'].filter(Boolean).join(' '), 'data-name': p.out && !p.me ? p.name : p.me ? '나' : '',
      'aria-label': `${p.no}번${p.me ? ', 나' : ''}${p.out ? `, 쫓겨남${p.me ? '' : ', ' + p.name}` : ''}` }, figure(p))
    const h = (!p.out || leaving.includes(p)) && heat?.get(p); if (h) li.append(el('b', { className: 'heat' }, `${h}표`))
    return li
  }))
  lineup.setAttribute('aria-label', `남은 참가자 ${players.filter(p => !p.out).length}명`)
}
const show = (...kids) => { board.replaceChildren(...kids.flat().filter(Boolean)); const h = $('h1,h2', board); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = 'none' } }
const top = () => { const y = $('.wall').getBoundingClientRect().top + scrollY - 8; if (scrollY > y || scrollY < y - 260) scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' }) }

// ── 방 만들기 ──
let G
// opening: 첫 화면에 바로 띄운 오늘의 방. 첫 단어를 누르기 전에는 시계도 돌지 않고 화면도 그대로 둔다.
function room({ n = 6, cat = '', daily = false, first = null, opening = false }) {
  if (!opening) document.body.classList.add('playing')   // 노는 동안에는 아래 순위와 문제 목록을 접어 둔다
  const r = daily ? rng(`${D.week} ${kst()}`) : Math.random, ai = D.models.map((name, i) => ({ name, i, week: null }))
  let pool = D.puzzles.filter(p => !cat || p.cat === cat || p.leaf === cat)
  let bots = shuffle(ai, r).slice(0, n), { rounds, leave } = plan(n)
  if (n > 6) pool = pool.filter(p => p.past)
  // 이미 푼 문제는 뒤로 미룬다. 오늘의 방은 모두에게 같은 문제가 나와야 하므로 그대로 섞는다.
  const seen = new Set(daily ? [] : store.get().seen), mixed = shuffle(pool, r)
  let puzzles = [...mixed.filter(p => !seen.has(p.slug)), ...mixed.filter(p => seen.has(p.slug))].slice(0, rounds)
  if (first) puzzles = [first, ...puzzles.filter(p => p !== first)].slice(0, rounds)
  if (n > 6) {
    const all = [...ai, ...(puzzles[0]?.past ?? []).flatMap((w, k) => D.models.map((name, i) => ({ name: `${name}, ${k + 1}주 전`, i, week: k })))]
    bots = shuffle(all.filter(b => puzzles.every(p => reply(p, b))), r).slice(0, n)
  }
  if (!puzzles.length) return show(el('h2', {}, D.puzzles.length ? '이 조건에 맞는 문제가 이번 주에는 없어요' : '이번 주 문제가 아직 없어요'), el('p', { className: 'sub' }, D.puzzles.length ? '주제를 전부로 바꾸거나 AI 수를 줄이면 할 수 있어요.' : '새 문제는 매주 월요일 오전에 올라와요.'),
    D.puzzles.length > 0 && el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: () => room({}) }, '전체 문제로 하기')))
  const players = shuffle([{ me: true, name: '나' }, ...bots], r).map((p, id) => ({ ...p, id, no: id + 1 }))
  G = { n, cat, daily, r, players, puzzles, rounds: Math.min(rounds, puzzles.length), leave, at: -1, mine: [], fooled: [], turned: 0 }
  G.me = players.find(p => p.me); next(opening)
}
const reply = (p, b) => b.week == null ? p.a[b.i] : p.past[b.week].a[b.i]
const alive = () => G.players.filter(p => !p.out)
const meta = right => el('p', { className: 'meta' }, el('span', {}, `${G.daily ? `${day(kst())} 방, ` : ''}${G.at + 1} / ${G.rounds} 라운드`), el('span', {}, right ?? `${alive().length}명 남음`))

function next(opening) {
  G.at++; G.q = G.puzzles[G.at]; G.view = shuffle([0, 1, 2, 3, 4], G.r); G.lines = null
  if (B.preview) G.lines = JSON.parse($('#LINES').textContent)[G.q.slug] ?? null
  else fetch(`${B.base}lines/${G.q.slug}.json`).then(r => r.ok ? r.json() : null).then(l => { if (l) G.lines = l }).catch(() => {})
  store.set({ seen: [...new Set([...store.get().seen, G.q.slug])].slice(-2000) })
  stand(G.players); pickWords(25, opening); if (!opening) top()
}

// ── 1. 답 고르기 ──
let timer
function countdown(seconds, done) {
  clearInterval(timer)
  const bar = el('div'), t0 = performance.now()
  timer = setInterval(() => {
    const left = Math.max(0, 1 - (performance.now() - t0) / 1000 / seconds); bar.style.transform = `scaleX(${left})`
    if (!left) { clearInterval(timer); done() }
  }, 100)
  return el('div', { className: 'clock', 'aria-hidden': 'true' }, bar)
}
function pickWords(seconds, opening) {
  const time = el('div'), start = () => { document.body.classList.add('playing'); time.replaceChildren(countdown(seconds, () => { while (pick.length < 3) pick.push(G.view.find(w => !pick.includes(w))); answered(pick, true) })) }
  const pick = [], words = el('div', { className: 'words' }), say = el('p', { className: 'say', 'aria-live': 'polite' })
  const draw = () => words.replaceChildren(...G.view.map(w => {
    const i = pick.indexOf(w)
    return el('button', { type: 'button', 'aria-pressed': i >= 0, on: () => { if (!time.firstChild) start(); if (i >= 0) pick.splice(i, 1); else if (pick.length < 3) pick.push(w); draw() } }, i >= 0 && el('i', {}, i + 1), G.q.words[w])
  }))
  const done = () => { if (pick.length < 3) say.textContent = `${3 - pick.length}개 더 골라 주세요.`; else { clearInterval(timer); answered(pick) } }
  draw(); if (!opening) start()
  const streak = store.get().streak, kids = [meta(), opening && streak?.n > 0 && streak.date === kst(-1) && el('p', { className: 'sub' }, `${streak.n}일 연속으로 살아남는 중이에요.`), el('h2', {}, G.q.text), el('p', { className: 'sub' }, 'AI라면 어떤 순서로 말할까요? 먼저 말할 것 같은 순서로 3개를 누르세요.'), words, time,
    say, el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: done }, '이 답으로 숨기'))]
  if (opening) board.replaceChildren(...kids.filter(Boolean)); else show(...kids)
}

// ── 2. 회의 ──
function answered(pick, late) {
  G.ans = Object.fromEntries(alive().map(p => [p.id, p.me ? pick : reply(G.q, p)]))
  G.votes = suspect(alive(), G.ans, G.r); meeting(late)
}
const heat = votes => { const m = new Map(); for (const v of votes) m.set(v.to, (m.get(v.to) ?? 0) + 1); return m }
const spoken = a => a.map(w => G.q.words[w]).join(', ')
function answers(chip) {
  const groups = new Map()
  for (const p of alive()) { const k = String(G.ans[p.id]); groups.set(k, [...(groups.get(k) ?? []), p]) }
  return el('ul', { className: 'said' }, [...groups.values()].sort((a, b) => b.length - a.length).map(g =>
    el('li', {}, el('p', { className: 'ans' }, spoken(G.ans[g[0].id]), G.ans[g[0].id].length < 3 && el('em', {}, ' 여기까지만 말함')), el('div', { className: 'who' }, g.map(chip)))))
}
const one = list => list[Math.floor(Math.random() * list.length)]
const nth = (p, w) => G.ans[p.id].indexOf(w)              // 0이 1등, 없으면 -1
// 그 이름을 두고 AI가 실제로 한 말
const sayings = w => (G.lines?.about?.[w] ?? []).map(x => ({ ...x, by: D.models[x.i] }))
const ownWords = (p, w) => p.week == null ? G.lines?.own?.[p.i]?.[nth(p, w)] : null
const quoted = by => by ? `${i_ga(by)} 실제로 한 말` : '이 AI가 실제로 한 말'
const left = (p, w) => nth(p, w) < 0                       // 세 개 안에 넣지 않은 이름
const head1 = p => G.q.words[G.ans[p.id][0]]
const whyWord = (t, w) => left(t, w) ? `${t.no}번, '${G.q.words[w]}' 왜 빼놨어? 인간이야?` : nth(t, w) === 0 ? `${t.no}번, 왜 '${G.q.words[w]}'부터 말했어?` : `${t.no}번, '${G.q.words[w]}' 얘기는 왜 꺼냈어?`
const ord = i => ['첫', '두', '세'][i] + ' 번째'
const twin = (p, t) => G.ans[p.id].join() === G.ans[t.id].join()   // 답이 똑같은 두 참가자
const charge = (by, t, w) => twin(by, t) ? `답이 똑같아서 모르겠네. ${t.no}번, '${G.q.words[w]}' 한번 설명해 봐.` : `${whyWord(t, w)} ${left(t, w) ? `난 ${ord(nth(by, w))}로 말했는데.` : mineWas(by, w)}`
const mineWas = (p, w) => nth(p, w) < 0 ? '난 넣지도 않았는데.' : `난 ${ord(nth(p, w))}였어.`

function excuses(w) {
  const right = shuffle(sayings(w).map(x => ({ ...x, kind: 'right', shown: x.shown ?? mask(x.text, G.q.words[w], G.q.words) })).filter(x => x.shown))[0]
  const wrong = shuffle([0, 1, 2, 3, 4].filter(x => x !== w).flatMap(x => sayings(x).map(y => ({ ...y, kind: 'wrong', of: x, shown: y.shown ?? mask(y.text, G.q.words[x], G.q.words) }))).filter(x => x.shown && !x.shown.includes(G.q.words[w]) && x.shown !== right?.shown))[0]
  const gone = left(G.me, w), other = shuffle(alive().filter(p => !p.me && left(p, w) === gone)).sort((a, b) => Math.abs(nth(a, w) - nth(G.me, w)) - Math.abs(nth(b, w) - nth(G.me, w)))[0]
  const facts = right && wrong ? shuffle([right, wrong]) : [{ kind: 'plain', shown: gone ? '이름이 많아서 먼저 떠오른 세 개만 말했습니다.' : '여러 자료에서 자주 언급되는 이름이라 골랐습니다.' }]
  const pass = other && { kind: 'pass', other, shown: `${other.no}번도 ${gone ? '빼놨는데' : '말했는데'} 왜 나한테만 그래?` }, honest = (!other || facts.length < 2) && { kind: 'honest', shown: gone ? '아, 깜빡했다.' : '글쎄, 그냥 먼저 떠올랐어.' }
  return [...facts, pass, honest].filter(Boolean)
}

const shrug = (p, w) => left(p, w) ? `난 '${head1(p)}'부터 떠올랐어. 그게 다야.` : `내 답에선 ${ord(nth(p, w))}였어. 그게 다야.`

async function meeting(late) {
  const log = el('div', { className: 'log', 'aria-live': 'polite' }), foot = el('div', { className: 'foot' }), h2 = el('h2')
  const sheet = answers(p => el('span', { className: p.me ? 'mine' : '' }, p.me ? `${p.no} 나` : p.no)); sheet.classList.add('sheet')
  const on = () => heat(G.votes).get(G.me) ?? 0
  const why = el('p', { className: 'sub' })
  const update = () => { stand(G.players, { heat: heat(G.votes) }); const by = G.votes.filter(v => v.to === G.me).map(v => `${v.from.no}번`)
    why.textContent = `AI는 자기 답과 가장 다르게 답한 참가자를 의심해요.${by.length ? ` 지금 당신을 찍은 건 ${by.length > 6 ? `${by.length}명이에요.` : `${by.join(', ')}이에요.`}` : ''}`; h2.textContent = on() ? `AI ${on()}명이 당신을 의심하고 있어요` : '지금은 아무도 당신을 의심하지 않아요' }
  let hurry; log.addEventListener('click', () => hurry?.())
  const wait = ms => calm ? null : new Promise(ok => { const t = setTimeout(ok, ms); hurry = () => { clearTimeout(t); ok() } })
  const follow = e => { const b = e.getBoundingClientRect(), over = b.bottom - innerHeight + 18, up = b.top - 90; if (over > 0 || up < 0) scrollBy({ top: over > 0 ? Math.min(over, up) : up, behavior: calm ? 'auto' : 'smooth' }) }
  const spoke = new Set(), put = (p, text, from) => { spoke.add(p); const li = el('div', { className: `talk${p.me ? ' me' : ''}${from ? ' real' : ''}` }, el('b', { 'aria-label': p.me ? '나' : `${p.no}번` }, p.no), el('p', {}, text, from && el('small', {}, from))); log.append(li); follow(li) }
  const say = async (...a) => { await wait(950); put(...a) }
  const note = async t => { await wait(700); const e = el('p', { className: 'turn' }, t); log.append(e); follow(e) }
  const choose = (...kids) => { foot.replaceChildren(...kids.filter(Boolean)); follow(foot) }

  update(); show(meta(), h2, late && el('p', { className: 'sub' }, '시간이 다 돼서 빈칸은 아무거나 채워졌어요.'), why, el('p', { className: 'ques' }, G.q.text), sheet, cite(G.q.slug), log, foot); top()

  // 나를 의심하는 AI가 묻고, 나는 둘러댄다
  const foes = G.votes.filter(v => v.to === G.me).sort((a, b) => b.score.get(G.me) - a.score.get(G.me)).map(v => v.from)
  if (foes.length) {
    const w = strange(foes[0], G.me, G.ans), gone = left(G.me, w)
    await say(foes[0], charge(foes[0], G.me, w))
    if (foes[1]) { const same = G.ans[G.me.id].filter((x, i) => G.ans[foes[1].id][i] === x).length; await say(foes[1], same === 3 ? `나도 ${G.me.no}번 설명을 들어 볼래.` : `나도 ${G.me.no}번이 걸려. 나랑 같은 자리에 둔 게 ${same ? `${same}개뿐이야.` : '하나도 없어.'}`) }
    await wait(500)
    const list = excuses(w), tricky = list.some(x => x.kind === 'right')
    const x = await new Promise(ok => {
      const way = (name, about, xs) => el('div', { className: 'way' }, el('h4', {}, name), el('p', { className: 'sub' }, about), el('div', { className: 'lines' }, xs.map(x => el('button', { type: 'button', on: () => { clearInterval(timer); ok(x) } }, x.shown))))
      const clock = countdown(20, () => ok({ kind: 'silent' }))
      choose(el('h3', {}, gone ? `'${G.q.words[w]}' 빼놓은 걸 어떻게 둘러댈까요?` : `'${G.q.words[w]}', 뭐라고 둘러댈까요?`), way(tricky ? '설명하기' : '얼버무리기', tricky ? `'${G.q.words[w]}' 얘기인 설명은 하나뿐이에요. 맞히면 의심이 크게 줄고, 틀리면 늘어요.` : '의심이 거의 그대로예요.', list.filter(x => x.kind !== 'pass')), list.some(x => x.kind === 'pass') && way('떠넘기기', '의심은 그대로 두고 다른 참가자를 끌어들여요.', list.filter(x => x.kind === 'pass')), clock)
    })
    foot.replaceChildren()
    if (x.kind === 'right') put(G.me, x.text, quoted(x.by)); else put(G.me, x.shown ?? '…')
    const was = on(); G.votes = excuse(G.votes, G.me, x.kind, x.other, G.r)
    if (x.kind === 'pass') await say(x.other, gone ? `왜 나를 끌어들여? 난 '${head1(x.other)}'부터 떠올랐을 뿐이야.` : `왜 나를 끌어들여? 난 ${ord(nth(x.other, w))}로 말했어.`)
    else await say(foes[0], { right: gone ? one(['알고는 있었네. 일단 넘어가자.', '알면서 뺐단 말이지. 그럴 수 있지.']) : one(['그건 맞는 말이네.', '설명은 말이 되네. 일단 넘어가자.', '음, 그건 인정.']), plain: '그럴듯하긴 하네.', wrong: `그건 '${G.q.words[x.of]}' 얘기잖아. 지어낸 거 아니야?`, honest: gone ? 'AI가 깜빡한다고?' : '그냥? AI가 "그냥"이라고 해?', silent: '왜 말이 없어? 인간이야?' }[x.kind])
    update(); await note(on() === was ? `당신을 의심하는 AI는 그대로 ${was}명이에요.` : `당신을 의심하는 AI가 ${was}명에서 ${on()}명이 됐어요.`)
  }
  // AI끼리도 다툰다
  const h = heat(G.votes), rival = alive().filter(p => !p.me && h.get(p)).sort((a, b) => h.get(b) - h.get(a))[0]
  if (rival) {
    const by = G.votes.find(v => v.to === rival).from, w = strange(by, rival, G.ans), own = ownWords(rival, w)
    await say(by, charge(by, rival, w)); await say(rival, own ?? shrug(rival, w), own && quoted())
  }
  await wait(500); accusing({ sheet, choose, put, say, update, foot, spoke, rival })
}

// 내가 몰아가기
function accusing(m) {
  // 첫 라운드는 연습이라, 가장 의심받는 참가자를 골라 두고 따질 때마다 몇 명이 넘어오는지 보여 준다.
  const lesson = G.at === 0
  let target = lesson && m.rival && !m.rival.out ? m.rival : null
  const hint = w => { const v = accuse(G.votes, G.me, target, w, G.ans, () => 0), n = k => v.filter(x => k.includes(x.mood)).length, yes = n(['strong', 'weak']), no = n(['against']); return `${yes}명 솔깃${no ? `, ${no}명 발끈` : ''}` }
  const jab = (w, why) => el('button', { type: 'button', 'aria-label': `${G.q.words[w]}, ${why} 따지기${lesson ? `, ${hint(w)}` : ''}`, on: () => press(m, target, w) }, G.q.words[w], lesson && el('small', {}, hint(w)))
  const list = el('div'), ask = el('div'), quiet = el('button', { type: 'button', on: () => press(m, null) }, '가만히 있기')
  const draw = () => {
    list.replaceChildren(answers(p => p.me ? el('span', { className: 'mine' }, `${p.no} 나`) : el('button', { type: 'button', 'aria-pressed': p === target, 'aria-label': `${p.no}번 지목`, on: () => { target = p; draw(); ask.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }) } }, p.no)))
    ask.replaceChildren(...(target
      ? [el('h3', { style: 'margin-top:16px' }, `${target.no}번을 어떻게 몰아갈까요?`), el('p', { className: 'sub' }, lesson ? `솔깃한 AI는 ${target.no}번을 의심하고, 발끈한 AI는 당신을 의심해요. 다음 라운드부터는 숫자 없이 직접 골라요.` : `${target.no}번과 다르게 답한 AI가 많은 걸 따지세요. 똑같이 답한 AI는 발끈해서 당신을 의심해요.`),
        el('dl', { className: 'jab' }, el('dt', {}, '왜 말했어?'), el('dd', { className: 'acts' }, G.ans[target.id].map(w => jab(w, '왜 말했냐고'))),
          el('dt', {}, '왜 빼놨어?'), el('dd', { className: 'acts' }, G.view.filter(w => left(target, w)).map(w => jab(w, '왜 빼놨냐고'))),
          !m.spoke.has(target) && [el('dt', {}, '왜 말이 없어?'), el('dd', { className: 'acts' }, el('button', { type: 'button', on: () => press(m, target, null) }, '조용한 걸 따지기', lesson && el('small', {}, '모두 살짝 솔깃')))])]
      : []), el('div', { className: 'acts quiet' }, quiet))
  }
  draw(); m.sheet.remove(); m.choose(el('div', { className: 'ask' }, el('h3', {}, '이제 누구를 몰아갈까요?'), el('p', { className: 'sub' }, target ? `지금 가장 의심받는 ${target.no}번을 골라 뒀어요. 다른 번호를 눌러도 돼요.` : '번호를 누르세요. 가만히 있으면 모두가 당신을 조금 더 의심해요.'), list, ask))
}
async function press(m, target, w) {
  m.foot.replaceChildren(); m.foot.style.minHeight = '60vh'   // 버튼이 사라져도 화면이 아래로 튀지 않게
  const first = G.votes.map(v => v.to), me = G.me
  if (target && w == null) {   // 한마디도 안 한 참가자를 찌른다. 모두가 조금씩 의심하지만 되치기는 없다.
    G.votes = sway(G.votes, [[target, 1]], G.r); m.put(me, `${target.no}번, 왜 말이 없어? 인간이야?`)
    const own = ownWords(target, G.ans[target.id][0]); await m.say(target, own ?? `듣고 있었어. 난 '${head1(target)}'부터 떠올랐어.`, own && quoted())
    const by = shuffle(alive().filter(p => !p.me && p !== target))[0]; if (by) await m.say(by, `${target.no}번, 조용하긴 했지.`)
  } else if (target) {
    G.votes = accuse(G.votes, me, target, w, G.ans, G.r); m.put(me, whyWord(target, w))
    const own = ownWords(target, w); await m.say(target, own ?? shrug(target, w), own && quoted())
    const gone = left(target, w), mood = k => shuffle(G.votes.filter(v => v.mood === k))[0]?.from, yes = mood('strong'), so = mood('weak'), no = mood('against')
    if (yes) await m.say(yes, gone ? `맞아, 난 '${G.q.words[w]}'부터 말했는데. 그걸 빼?` : `맞아, 난 '${G.q.words[w]}' 넣지도 않았어.`); else if (so) await m.say(so, `난 ${ord(nth(so, w))}였어. 조금 이상하긴 하네.`)
    if (no) await m.say(no, `나도 ${gone ? '뺐는데' : `${ord(nth(no, w))}였는데`}? 그걸 따지는 ${me.no}번이 더 이상해.`)
  } else { G.votes = sway(G.votes, [[me, 1]], G.r); await m.say(shuffle(G.votes)[0].from, `${me.no}번, 왜 말이 없어? 인간이야?`) }
  m.update(); G.votes = G.votes.map((v, i) => ({ ...v, first: first[i] }))
  ballot(m, target)
}

// ── 3. 투표 ──
// 누구에게 던질지 고른다. 방금 따진 참가자가 먼저 골라져 있다.
function ballot(m, target) {
  const h = heat(G.votes), list = alive().filter(p => !p.me)
  let pick = target ?? [...list].sort((a, b) => (h.get(b) ?? 0) - (h.get(a) ?? 0))[0]
  const row = el('div', { className: `ballot${list.length > 8 ? ' many' : ''}` }), go = el('button', { type: 'button', className: 'go', on: () => judge(target, pick) })
  const who = el('p', { className: 'sub', 'aria-live': 'polite' })
  const draw = () => {
    const by = G.votes.filter(v => v.to === pick).map(v => `${v.from.no}번`); who.textContent = by.length ? `${pick.no}번을 의심하는 AI: ${by.join(', ')}` : `${pick.no}번을 의심하는 AI는 아직 없어요.`
    row.replaceChildren(...list.map(p => el('button', { type: 'button', 'aria-pressed': p === pick, 'aria-label': `${p.no}번, 의심하는 AI ${h.get(p) ?? 0}명`, on: () => { pick = p; draw() } }, el('b', {}, p.no), el('small', {}, `의심 ${h.get(p) ?? 0}`))))
    go.textContent = `${pick.no}번에게 투표하기`
  }
  draw(); m.choose(el('div', { className: 'ask' }, el('h3', {}, '누구에게 투표할까요?'), el('p', { className: 'sub' }, `지금 당신을 의심하는 AI는 ${h.get(G.me) ?? 0}명이에요. 표를 가장 많이 받은 쪽이 쫓겨나고, 동점이면 남들과 더 다르게 답한 쪽이 나가요.`), row, who, el('div', { className: 'acts' }, go)))
}

async function judge(target, vote) {
  const before = alive(), votes = [...G.votes]
  const won = votes.filter(v => target && v.to === target && v.first !== target).length, lost = votes.filter(v => v.to === G.me && v.first !== G.me).length
  votes.push({ from: G.me, to: vote })
  const { count, out } = tally(before, G.ans, votes, Math.min(G.leave, before.length - 1), G.r)

  // 표를 한 장씩 연다. 누가 누구를 찍었는지 결과에도 남긴다.
  const head = el('div', {}, meta()), h2 = el('h2', {}, '투표함을 열어요'), sub = el('p', { className: 'sub' }, '누르면 한 번에 열려요.'), list = el('ol', { className: 'tally' }), tail = el('div'), rows = new Map(), sofar = new Map()
  let fast = calm, hurry; list.addEventListener('click', () => { fast = true; hurry?.() })
  const wait = ms => fast ? null : new Promise(ok => { const t = setTimeout(ok, ms); hurry = () => { clearTimeout(t); ok() } })
  stand(G.players); show(head, el('div', { className: 'result' }, h2, sub, list, tail)); top()
  for (const v of shuffle(votes)) {
    await wait(Math.min(600, 5000 / votes.length))
    if (!rows.has(v.to)) { const who = el('span', { className: 'from' }), n = el('em'), li = el('li', {}, el('b', { className: v.to.me ? 'mine' : '' }, v.to.me ? `${v.to.no} 나` : v.to.no), n, who); rows.set(v.to, { li, who, n }); list.append(li) }
    const row = rows.get(v.to); sofar.set(v.to, (sofar.get(v.to) ?? 0) + 1); row.n.textContent = `${sofar.get(v.to)}표`
    row.who.append(el('i', { className: v.from.me ? 'mine' : '' }, v.from.me ? '나' : `${v.from.no}번`)); stand(G.players, { heat: sofar })
  }
  await wait(900)

  G.mine.push({ slug: G.q.slug, pick: G.ans[G.me.id] }); G.turned += won
  for (const p of out) { p.out = true; rows.get(p)?.li.classList.add('lose'); if (!p.me) G.fooled.push(p.name) }
  stand(G.players, { heat: count, leaving: out })
  const here = G, at = G.at; setTimeout(() => { if (G === here && G.at === at && list.isConnected) stand(G.players, { heat: count }) }, calm ? 0 : 1300)
  const caught = out.includes(G.me), first = out.find(p => !p.me) ?? out[0], a = G.ans[first.id]
  const others = before.filter(p => p !== first), gap = (w, i) => others.filter(p => G.ans[p.id][i] !== w).length
  const odd = a.map((w, i) => ({ w, i, g: gap(w, i) })).sort((x, y) => y.g - x.g)[0]
  const tie = out.length === 1 && before.some(p => p !== out[0] && count.get(p) === count.get(out[0]))
  const tale = el('ul', { className: 'tale' },
    el('li', {}, !target ? '당신은 아무도 따지지 않았어요.' : won ? `당신이 ${target.no}번을 따지자 AI ${won}명이 넘어왔어요.` : `당신이 ${target.no}번을 따졌지만 넘어온 AI는 없었어요.`),
    lost > 0 && el('li', {}, target ? `AI ${lost}명은 자기와 같은 답을 공격당해 당신을 의심했어요.` : `가만히 있었더니 AI ${lost}명이 당신을 의심했어요.`))
  const said = !first.me && first.week == null && G.lines?.own?.[first.i]?.[odd.i]
  const story = !caught && el('div', { className: 'quote' }, said ? `"${said}"` : `'${G.q.words[odd.w]}' 때문이에요. ${odd.g === others.length ? '그 자리에 둔 참가자는 혼자였어요.' : '다른 답과 가장 어긋났어요.'}`, said && el('small', {}, `${i_ga(first.name)} 실제로 한 말`))
  const last = G.at + 1 >= G.rounds
  h2.textContent = caught ? `${G.at + 1}라운드에서 들켰어요` : last ? (alive().length === 2 ? '당신이 최후의 AI입니다' : `${alive().length}명 중 유일한 사람, 살아남았어요`)
    : out.length > 1 ? `진짜 AI ${out.length}명이 쫓겨났어요` : `쫓겨난 ${first.no}번은 ${was_(first.name)}`
  sub.textContent = (tie ? `${count.get(out[0])}표로 동점이라, 모두와 더 다르게 답한 ${out[0].no}번이 나갔어요. ` : '') + (caught ? '상자가 벗겨졌어요. 사람인 게 들통났습니다.' : last ? `마지막으로 ${i_ga(out.map(p => p.name).join(', '))} 대신 쫓겨났어요.` : '진짜 AI가 사람으로 몰렸어요. 당신은 살아남았습니다.')
  head.replaceChildren(meta())
  tail.append(...[story, tale, caught || last ? end(caught) : el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: next }, '다음 라운드')),
    el('h3', { style: 'margin-top:28px' }, '이번 라운드의 답'), answers(p => el('span', { className: p.me ? 'mine' : p.out ? 'gone' : '' }, p.me ? `${p.no} 나` : p.no)), cite(G.q.slug)].filter(Boolean))
  h2.tabIndex = -1; h2.focus({ preventScroll: true })
}

// ── 끝 ──
function end(caught) {
  document.body.classList.remove('playing')
  const got = caught ? `${G.at + 1}라운드에서 들켰어요.` : 'AI들 사이에서 끝까지 살아남았어요.'
  let streak = 0
  if (G.daily) { const s = store.get().streak; streak = caught ? 0 : s?.date === kst(-1) ? s.n + 1 : 1; store.set({ daily: { date: kst(), text: got }, streak: { n: streak, date: kst() } }) }
  const names = [...new Set(G.fooled)], blame = names.length ? ` 저 대신 쫓겨난 AI: ${names.join(', ')}.` : ''
  const say = el('p', { className: 'say', 'aria-live': 'polite' })
  const site = new URL(B.home, location.href).href
  const link = new URL(B.base + 'friend.html', location.href); link.search = '?r=' + [D.week, ...G.mine.slice(0, 3).map(m => `${m.slug}.${m.pick.join('')}`)].join('~')
  return el('div', {}, G.daily && el('p', { className: 'lead' }, streak ? `${streak}일 연속 생존이에요. 내일 새 방에서 이어 가세요.` : '연속 기록이 끊겼어요. 밤 12시에 새 방이 열려요.'), names.length > 0 && el('p', { className: 'lead' }, `당신 대신 사람으로 몰린 AI: ${names.join(', ')}`),
    el('div', { className: 'dare' }, el('h3', {}, '이제 친구가 당신을 찾을 차례예요'), el('p', { className: 'sub' }, `방금 고른 답 ${Math.min(3, G.mine.length)}개가 진짜 AI들 답 사이에 섞여서 가요. 친구는 몇 번이 당신인지 찾아야 해요.`),
      el('button', { type: 'button', className: 'go', on: () => B.preview ? friend(G.mine.slice(0, 3)) : send(`내가 진짜 AI 여섯 사이에 숨었어. 몇 번이 나게?`, link.href, say) }, '친구에게 나 찾아보라고 하기')),
    el('div', { className: 'acts' },
      el('button', { type: 'button', on: () => room({ n: G.n, cat: G.cat }) }, '새 방에서 다시'),
      el('button', { type: 'button', on: () => send(`온리미${G.daily ? ` ${day(kst())} 방` : ''}: ${got}${streak > 1 ? ` ${streak}일 연속 생존.` : ''}${blame}`, site, say) }, '결과 보내기')), say)
}
async function send(text, url, say) {
  if (navigator.share && !B.preview) try { return await navigator.share({ text, url }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(B.preview ? text : `${text}\n${url}`); say.textContent = B.preview ? '문장을 복사했어요. 배포한 뒤에는 주소도 함께 보내져요.' : '문장과 주소를 복사했어요. 친구에게 붙여 넣으세요.' }
  catch { say.textContent = `복사하지 못했어요. 이 주소를 보내세요: ${url}` }
}

// ── 친구 찾기: 사람이 AI 여섯 사이에 숨은 친구를 찾는다 ──
function friend(mine) {
  const set = mine.map(m => ({ p: D.puzzles.find(p => p.slug === m.slug), pick: m.pick })).filter(x => x.p && x.pick.length === 3 && new Set(x.pick).size === 3 && x.pick.every(w => w >= 0 && w < 5))
  if (!set.length) return show(el('h2', {}, '문제가 너무 오래됐어요'), el('p', { className: 'sub' }, '친구가 숨은 문제는 4주 동안만 열려요. 직접 숨어서 새로 보내 보세요.'), el('div', { className: 'acts' }, el('a', { className: 'btn go', href: B.home }, '나도 숨어 보기')))
  const r = rng(JSON.stringify(mine)), players = shuffle([{ me: true }, ...D.models.map((name, i) => ({ name, i }))], r).map((p, id) => ({ ...p, id, no: id + 1 }))
  const hidden = players.map(p => ({ ...p, me: false, friend: p.me })); stand(hidden)
  const say = el('p', { className: 'say', 'aria-live': 'polite' })
  const guess = p => {
    const f = hidden.find(x => x.friend), hit = p === f
    stand(hidden.map(x => ({ ...x, me: x.friend })))
    show(el('h2', {}, hit ? `찾았어요! ${f.no}번이 친구예요` : `${p.no}번은 ${was_(p.name)}`), el('p', { className: 'sub' }, hit ? '사람 냄새를 정확히 맡으셨네요.' : `진짜 친구는 ${f.no}번이었어요. 친구가 AI보다 더 AI 같았네요.`),
      el('ul', { className: 'tale' }, hidden.map(x => el('li', {}, `${x.no}번: ${x.friend ? '친구' : x.name}`))), cite(set[0].p.slug),
      el('div', { className: 'acts' }, B.preview ? el('button', { type: 'button', className: 'go', on: () => room({}) }, '나도 숨어 보기') : el('a', { className: 'btn go', href: B.home }, '나도 숨어 보기'), el('button', { type: 'button', on: () => send(hit ? 'AI 여섯 사이에서 너 찾았다.' : `못 찾았어. ${i_ga(p.name)} 너인 줄 알았어.`, new URL(B.home, location.href).href, say) }, '친구에게 알리기')), say); top()
  }
  show(el('h2', {}, `이 ${hidden.length}명 중에 친구가 숨어 있어요`), el('p', { className: 'sub' }, `나머지는 진짜 AI예요. 답 ${set.length}개를 보고 사람 같은 번호를 누르세요.`),
    set.map(({ p, pick }) => { G = { players: hidden, q: p, ans: Object.fromEntries(hidden.map(x => [x.id, x.friend ? pick : p.a[x.i]])) }; return el('div', { style: 'margin-top:26px' }, el('h3', {}, p.text), answers(x => el('button', { type: 'button', 'aria-label': `${x.no}번이 친구`, on: () => guess(x) }, x.no))) }), cite(set[0].p.slug))
}

// ── 시작 ──
const q = new URLSearchParams(location.search)
if (B.page === 'friend') {
  const [week, ...rest] = (q.get('r') ?? '').split('~'), mine = rest.map(s => { const i = s.lastIndexOf('.'); return { slug: s.slice(0, i), pick: [...s.slice(i + 1)].map(Number) } })
  if (/^\d{4}-\d\d-\d\d$/.test(week)) {
    const go = () => load(`${B.base}weeks/${week}.json`).then(() => friend(mine), e => e.status === 404 ? load().then(() => friend([])) : status('문제를 가져오지 못했어요.', go)); go()
  }
} else if (board && lineup) {
  $('#free')?.addEventListener('click', () => enter(() => room({ n: +$('#n').value, cat: $('#cat').value })))
  for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', () => enter(() => room({ first: D.puzzles.find(p => p.slug === b.dataset.play) ?? null })))
  for (const b of document.querySelectorAll('[data-cat]')) b.addEventListener('click', () => enter(() => room({ cat: b.dataset.cat })))
  if ('auto' in board.dataset) {
    const { daily: was, streak } = store.get()
    if (was?.date === kst()) board.replaceChildren(el('h2', {}, '오늘의 방은 끝냈어요'), el('p', { className: 'sub' }, `${was.text}${streak?.n > 0 ? ` ${streak.n}일 연속 생존 중이에요.` : ''} 밤 12시에 새 방이 열려요.`), el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: () => enter(() => room({})) }, '아무 방이나 들어가기')), el('p', { className: 'say', id: 'status', 'aria-live': 'polite' }))
    else enter(() => room({ daily: true, opening: true }))
  }
}
const late = $('#late')
if (late && Date.now() - new Date(late.dataset.week + 'T00:00:00+09:00') > 15 * 864e5) late.hidden = false
