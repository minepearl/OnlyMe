import { rng, shuffle, stance, suspect, accuse, double, crowd, excuse, strange, sway, mask, tally, plan, distance } from './engine.js'
import { PLAIN, POST, VOICES } from './voice.js'
import { MOST, hostRoom, joinRoom, mailbox, trouble } from './net.js'
import * as fx from './sound.js'
import { paper } from './paper.js'
import { $, el } from './dom.js'
import { empty, expired, failed, receive, warnOld } from './states.js'
import { attendance, board as ledgerBoard, ledger, shop } from './next.js'
import { BACK, climb, lay, light, lunchAlarm, rank, today } from './today.js'
import { PRIZES, SAFE, losers, merge, read, tidy, toward, verdict } from './bet.js'

if (typeof opened === 'function') opened()   // 게임 파일이 도착했다. '늦게 오고 있어요' 안내를 끈다 (첫 HTML의 script)
const B = document.body.dataset, board = $('#board'), lineup = $('#lineup')
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const store = {
  get() { try { return { seen: [], ...JSON.parse(localStorage.getItem('onlyme')) } } catch { return { seen: [] } } },
  set(v) { try { localStorage.setItem('onlyme', JSON.stringify({ ...this.get(), ...v })) } catch {} }
}
// 이번 주(측정 주) 혼자 한 판의 기록
const weekly = () => { const w = store.get().week; return w?.id === D?.week && w.n ? `이번 주 ${w.n}판 중 ${w.win}판 살아남았어요.` : '' }
const kst = (days = 0) => new Date(Date.now() + 9 * 36e5 + days * 864e5).toISOString().slice(0, 10)
const shut = n => /(핑|탭|전)$/.test(n), i_ga = n => n + (shut(n) ? '이' : '가'), was_ = n => n + (shut(n) ? '이었어요' : '였어요'), is_ = n => n + (shut(n) ? '이에요' : '예요')
const day = s => { const [, m, d] = s.split('-').map(Number); return `${m}월 ${d}일` }
const genrank = slug => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`
const cite = slug => el('p', { className: 'cite' }, '출처: ', el('a', { href: genrank(slug) }, 'GenRank.com에서 이 질문의 AI 답변 보기'), `, ${day(D.week)} 시작 주`)

// ── 문제 받기 ── (느림, 실패, 빈 결과 안내는 states.js)
let D, pending
const load = (url = B.rooms) => D?.url === url ? Promise.resolve(D) : pending ??= receive(url).then(d => D = { ...d, url }).finally(() => { pending = null })
const enter = start => load().then(start, e => failed(e, () => enter(start)))

// ── 줄 세우기 ──
const NS = 'http://www.w3.org/2000/svg', LOOK = (B.cast ?? '').split(',').map(Number)
const draw = (tag, props, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e }
const bot = p => !p.me && !p.human, known = p => bot(p) && !p.mask && LOOK[p.i] >= 0   // 친구 찾기에서는 모두 로봇 가면을 쓴다
const face = (p, mood = '') => !bot(p) ? (p.out ? 'bare' : 'human') : known(p) ? `c${LOOK[p.i]}${mood}` : 'ai'
const voice = p => (known(p) && VOICES[LOOK[p.i]]) || PLAIN
const figure = (p, mood) => draw('svg', { viewBox: '0 0 90 150', 'aria-hidden': 'true' }, draw('use', { href: '#' + face(p, mood) }),
  !bot(p) ? draw('rect', { x: 17, y: 102, width: 56, height: 34, stroke: '#17151c', 'stroke-width': 3, class: 'plate' }) : draw('use', { href: known(p) ? '#hold' : '#plate' }),
  draw('text', { x: 45, y: 127, class: 'n' }, p.no))
const head = (p, mood) => draw('svg', { viewBox: '6 -2 78 78', 'aria-hidden': 'true', class: p.week != null ? 'hd old' : 'hd' }, draw('use', { href: '#' + face(p, mood) }))
const few = () => G.players.length <= 10                 // 큰 방에서는 번호만 보여 준다
const tag = p => few() && !p.mask ? [head(p), String(p.no)] : String(p.no)
const chip = p => el('span', { className: p.me ? 'mine' : p.human ? 'mate' : p.out ? 'gone' : '' }, p.me ? `${p.no} 나` : p.human ? `${p.no} ${p.name}` : tag(p))
function stand(players, { heat, leaving = [] } = {}) {
  const many = players.length > 8
  lineup.classList.toggle('ten', many && players.length <= 10)   // 친구 방 서너 명. 휴대폰에서는 두 줄로 선다 (phone.css)
  lineup.style.setProperty('--cols', many && players.length > 10 ? Math.min(9, Math.ceil(players.length / Math.ceil(players.length / 9))) : players.length)
  lineup.classList.toggle('many', many)
  lineup.replaceChildren(...players.map(p => {
    const gone = p.out && bot(p) && !leaving.includes(p)
    const li = el('li', { className: [p.me && 'me', p.human && !p.me && 'mate', p.week != null && 'old', gone && 'out', leaving.includes(p) && 'leaving', !bot(p) && p.out && 'caught'].filter(Boolean).join(' '), 'data-name': p.me ? '나' : p.out ? p.name : '',
      'aria-label': `${p.no}번${p.me ? ', 나' : p.mask ? '' : ', ' + p.name}${p.out ? ', 쫓겨남' : ''}` }, figure(p, leaving.includes(p) ? 'h' : ''))
    const h = (!p.out || leaving.includes(p)) && heat?.get(p); if (h) li.append(el('b', { className: 'heat' }, `${h}표`))
    else if (p.back && !p.out) li.append(el('b', { className: 'heat ago' }, '지난주'))
    if (h >= 3 && !leaving.length) li.classList.add('hot')
    return li
  }))
  lineup.setAttribute('aria-label', `남은 참가자 ${players.filter(p => !p.out).length}명`)
}
// 가만히 서 있는 AI가 가끔 눈을 깜빡인다
if (!calm && lineup) setInterval(() => {
  const all = [...lineup.querySelectorAll('li:not(.out):not(.leaving) svg > use:first-child')].filter(u => /^#c\d$/.test(u.getAttribute('href'))), u = all[Math.floor(performance.now() / 900) * 5 % all.length]
  if (u) { const was = u.getAttribute('href'); u.setAttribute('href', was + 'b'); setTimeout(() => u.setAttribute('href', was), 140) }
}, 900)
// inside: 이름표와 내기 안내는 첫 답을 낸 뒤에 접는다. 고르는 도중에 접으면 단추가 밀려 올라간다.
const show = (...kids) => { document.body.classList.add('inside'); board.replaceChildren(...kids.flat().filter(Boolean)); const h = $('h1,h2', board); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = 'none' } }
// 줄 선 일곱 명은 휴대폰에서 노는 동안 화면 맨 위에 붙어 있으므로(phone.css), 원래 자리는 바로 위 요소의 아래쪽으로 잰다
const lidded = () => getComputedStyle($('.wall')).position === 'sticky'
const top = () => { const over = [$('.head'), $('header')].find(e => e?.offsetParent), y = (over ? over.getBoundingClientRect().bottom : 0) + scrollY - (lidded() ? 0 : 8); if (scrollY > y || scrollY < y - 260) scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' }) }

// ── 방 만들기 ──
let G
// opening: 첫 화면에 바로 띄운 오늘의 방. 첫 단어를 누르기 전에는 시계도 돌지 않고 화면도 그대로 둔다.
function room({ n = 6, cat = '', daily = false, first = null, opening = false }) {
  if (!opening) document.body.classList.add('playing')   // 노는 동안에는 아래 순위와 문제 목록을 접어 둔다
  const day1 = daily && today(D, kst(), B.sample), r = day1 ? day1.r : Math.random, ai = D.models.map((name, i) => ({ name, i, week: null }))
  let pool = D.puzzles.filter(p => p.slug !== B.sample && (!cat || p.cat === cat || p.leaf === cat))   // 첫 화면에서 답을 보여 준 문제는 뺀다
  let bots = day1 ? day1.bots : shuffle(ai).slice(0, n), { rounds, leave } = plan(n)
  if (n > 6) pool = pool.filter(p => p.past)
  // 이미 푼 문제는 뒤로 미룬다. 오늘의 방은 모두에게 같은 문제가 나온다 (today.js).
  const seen = new Set(store.get().seen), mixed = shuffle(pool)
  const line = [...mixed.filter(p => !seen.has(p.slug)), ...mixed.filter(p => seen.has(p.slug))].filter(p => p !== first), some = first ? [first, ...line] : line
  let puzzles = day1 ? day1.puzzles : n > 6 ? some.slice(0, rounds) : lay(some, rounds)
  if (first && puzzles[0] !== first) puzzles = [first, ...puzzles.filter(p => p !== first)].slice(0, rounds)
  if (n > 6) {
    const all = [...ai, ...(puzzles[0]?.past ?? []).flatMap((w, k) => D.models.map((name, i) => ({ name: `${name}, ${k + 1}주 전`, i, week: k })))]
    bots = shuffle(all.filter(b => puzzles.every(p => reply(p, b))), r).slice(0, n)
  }
  if (!puzzles.length) { show(...empty(D.puzzles.length > 0, () => room({}))); return top() }
  const players = shuffle([{ me: true, name: '나' }, ...bots]).map((p, id) => ({ ...p, id, no: id + 1 }))   // 오늘의 방도 문제만 같고, 자리는 열 때마다 새로 섞는다
  G = { n, cat, daily, r, players, puzzles, rounds: Math.min(rounds, puzzles.length), leave, at: -1, mine: [], fooled: [], posts: [], got: 0 }
  G.me = players.find(p => p.me); next(opening)
}
const reply = (p, b) => b.week == null ? p.a[b.i] : p.past[b.week].a[b.i]
const alive = () => G.players.filter(p => !p.out)
const meta = right => el('p', { className: 'meta' }, el('span', {}, `${G.daily ? `${day(kst())} 방, ` : ''}${G.at + 1} / ${G.rounds} 라운드`), el('span', {}, right ?? `${alive().length}명 남음`))

function next(opening) {
  G.at++; G.q = G.puzzles[G.at]; G.fresh = G.at === BACK && G.n === 6 ? comeback() : null; G.view = shuffle([0, 1, 2, 3, 4], G.r); G.lines = null
  if (B.preview) G.lines = JSON.parse($('#LINES').textContent)[G.q.slug] ?? null
  else G.ready = fetch(`${B.base}lines/${B.lines ?? ''}${G.q.slug}.json${B.v ?? ''}`).then(r => r.ok ? r.json() : null).then(l => { if (l) G.lines = l }).catch(() => {})
  store.set({ seen: [...new Set([...store.get().seen, G.q.slug])].slice(-2000) })
  stand(G.players); if (G.net) return; pickWords(25, opening); if (!opening) top()
}

// 인원이 빠지면 보충 AI를 부른다. 지난주의 AI가 쫓겨난 빈자리에 앉고, 같은 질문에 지난주에 했던 답을 그대로 들고 온다.
// 그게 지난주의 자기라는 걸 다른 AI들은 모른다.
// 이번 주의 자기가 아직 남아 있고, 이번 문제에서 둘의 답이 가장 다른 AI를 고른다.
function comeback() {
  const seat = G.players.findIndex(p => p.out && bot(p)), rest = G.puzzles.slice(G.at); if (seat < 0) return null
  const can = shuffle(alive().filter(p => bot(p) && rest.every(q => q.past?.[0]?.a[p.i])), G.r).map(p => ({ p, d: distance(reply(G.q, p), G.q.past[0].a[p.i]) })).sort((a, b) => b.d - a.d)
  if (!can.length || !can[0].d) return null
  const twin = can[0].p, b = { name: `지난주의 ${twin.name}`, i: twin.i, week: 0, back: true, id: Math.max(...G.players.map(p => p.id)) + 1, no: G.players[seat].no }
  G.players[seat] = b; return { b, twin }
}
const welcome = () => G.fresh && el('div', { className: 'back' }, head(G.fresh.b), el('div', {}, el('h3', {}, '인원이 너무 빠져서 AI를 한 명 더 불렀어요'), el('p', { className: 'sub' }, `${G.fresh.b.no}번은 지난주에 했던 답을 들고 온 ${is_(G.fresh.b.name)}. 다른 AI들은 몰라요. 이번 주의 ${G.fresh.twin.name}도요.`)))

// ── 1. 답 고르기 ──
let timer
// 시간 막대. 혼자 할 때는 멈출 수 있고, 멈춰 두면 다음 판에도 재지 않는다. 친구 방에서는 모두 같은 시간을 쓴다.
function countdown(seconds, done) {
  const box = el('div', { className: 'time' }), slow = () => !G.net && store.get().slow
  const run = () => {
    clearInterval(timer); const bar = el('div'), t0 = performance.now(), off = slow()
    if (!off) timer = setInterval(() => {
      const left = Math.max(0, 1 - (performance.now() - t0) / 1000 / seconds); bar.style.transform = `scaleX(${left})`
      if (!left) { clearInterval(timer); done() }
    }, 100)
    box.replaceChildren(el('div', { className: 'clock', 'aria-hidden': 'true' }, bar), ...(G.net ? [] : [el('button', { type: 'button', className: 'plain', on: () => { store.set({ slow: !off }); run(); $('.plain', box).focus() } }, off ? `${seconds}초 재기` : '시간 멈추기')]))
    box.classList.toggle('off', !!off)
  }
  run(); return box
}
function pickWords(seconds, opening, ok = answered) {
  const time = el('div'), start = () => { document.body.classList.add('playing'); time.replaceChildren(countdown(seconds, () => { while (pick.length < 3) pick.push(G.view.find(w => !pick.includes(w))); ok(pick, true) })) }
  const pick = [], words = el('div', { className: 'words' }), say = el('p', { className: 'say', 'aria-live': 'polite' }, G.at === 0 && '감으로 골라도 돼요. 의심받으면 둘러댈 수 있어요.')
  const keys = G.view.map(w => el('button', { type: 'button', on: () => { if (!time.firstChild) start(); fx.tap(); const i = pick.indexOf(w); if (i >= 0) pick.splice(i, 1); else if (pick.length < 3) pick.push(w); draw() } }))
  const draw = () => keys.forEach((b, k) => { const i = pick.indexOf(G.view[k]); b.setAttribute('aria-pressed', i >= 0); b.replaceChildren(...(i >= 0 ? [el('i', {}, i + 1)] : []), G.q.words[G.view[k]]) })
  words.append(...keys)
  const done = () => { if (pick.length < 3) say.textContent = `${3 - pick.length}개 더 골라 주세요.`; else { clearInterval(timer); ok(pick) } }
  draw(); if (!opening) start()
  const kids = [meta(), welcome(), el('h2', {}, G.q.text), el('p', { className: 'sub' }, 'AI 여섯은 이미 답했어요. 먼저 말했을 이름 3개를 순서대로 누르세요. 남들과 너무 다르면 들켜요.'), words, time,
    say, el('div', { className: 'acts dock' }, el('button', { type: 'button', className: 'go', on: done }, '이 답으로 숨기'))]
  if (opening) board.replaceChildren(...kids.filter(Boolean)); else show(...kids)
}

// ── 2. 회의 ──
function answered(pick, late) {
  G.ans = Object.fromEntries(alive().map(p => [p.id, p.me ? pick : reply(G.q, p)]))
  G.votes = suspect(alive(), G.ans, G.r); meeting(late)
}
const heat = votes => { const m = new Map(); for (const v of votes) m.set(v.to, (m.get(v.to) ?? 0) + 1); return m }
const spoken = a => a.map(w => G.q.words[w]).join(', ')
function answers(chip, list = alive()) {
  const groups = new Map()
  for (const p of list) { const k = String(G.ans[p.id]); groups.set(k, [...(groups.get(k) ?? []), p]) }
  return el('ul', { className: 'said' }, [...groups.values()].sort((a, b) => b.length - a.length).map(g =>
    el('li', {}, el('p', { className: 'ans' }, G.ans[g[0].id].map((w, i) => el('span', { className: 'rk' }, el('i', { 'aria-label': `${i + 1}등` }, i + 1), G.q.words[w])), G.ans[g[0].id].length < 3 && el('em', {}, G.ans[g[0].id].length < 2 ? '하나만 말함' : '둘만 말함')), el('div', { className: 'who' }, g.map(chip)))))
}
const nth = (p, w) => G.ans[p.id].indexOf(w)              // 0이 1등, 없으면 -1
// 그 이름을 두고 AI가 실제로 한 말
const sayings = w => (G.lines?.about?.[w] ?? []).map(x => ({ ...x, by: D.models[x.i] }))
const ownWords = (p, w) => p.week == null ? G.lines?.own?.[p.i]?.[nth(p, w)] : null
const quoted = by => `${i_ga(by)} 실제로 한 말`
const left = (p, w) => nth(p, w) < 0                       // 세 개 안에 넣지 않은 이름
const head1 = p => G.q.words[G.ans[p.id][0]]
const ord = i => ['첫', '두', '세'][i] + ' 번째'
const twin = (p, t) => G.ans[p.id].join() === G.ans[t.id].join()   // 답이 똑같은 두 참가자
const sort = (t, w) => left(t, w) ? 'left' : 'said'                // 따지는 방법을 정하지 않으면 말한 건 왜 말했냐고, 뺀 건 왜 뺐냐고 묻는다
const ask = (t, w, kind, v = PLAIN) => { const n = t.no, word = G.q.words[w], at = nth(t, w); return kind === 'rank' ? v.rank(n, word, at + 1) : kind === 'left' ? v.left(n, word) : at === 0 ? v.first(n, word) : v.other(n, word) }
// 근거: 몇 명이 말했고, 몇 명이 뺐고, 몇 명이 다른 등수에 뒀나. 절반이 안 되면 근거라고 하지 않는다.
const proof = (t, w, kind, v) => { const c = crowd(t, w, G.ans), n = kind === 'rank' ? c.apart : kind === 'left' ? c.said : c.not; return n * 2 < c.all ? '' : kind === 'rank' ? v.rankProof(n) : kind === 'left' ? n === c.all ? v.all : v.most(n) : n === c.all ? v.alone : v.rest(n) }
const charge = (by, t, w) => { const v = voice(by), k = nth(by, w), kind = left(t, w) ? 'left' : k < 0 ? 'said' : 'rank'; return twin(by, t) ? v.twin(t.no, G.q.words[w]) : `${ask(t, w, kind, v)} ${proof(t, w, kind, v) || (kind === 'rank' ? v.rankMine(k + 1) : k < 0 ? v.none : v.was(ord(k)))}` }
// 왜 들켰나: 가장 튄 이름 하나
const slip = t => {
  const best = [0, 1, 2, 3, 4].flatMap(w => { const c = crowd(t, w, G.ans); return left(t, w) ? [{ w, c, kind: 'left', n: c.said }] : [{ w, c, kind: 'said', n: c.not }, { w, c, kind: 'rank', n: c.apart - .5 }] }).sort((a, b) => b.n - a.n)[0]
  const n = Math.ceil(best.n), all = best.c.all, some = n === all ? `다른 ${all}명이 전부` : `다른 ${all}명 중 ${n}명이`, word = `'${G.q.words[best.w]}'`
  return best.kind === 'left' ? `${some} 말한 ${word} 얘기를 빼놓은 게 컸어요.` : best.kind === 'rank' ? `${some} 다르게 둔 ${word} 얘기를 ${nth(t, best.w) + 1}등으로 찍은 게 컸어요.` : n === all ? `아무도 안 한 ${word} 얘기를 혼자 꺼낸 게 컸어요.` : `${some} 안 넣은 ${word} 얘기를 꺼낸 게 컸어요.`
}

function excuses(w, who, r) {
  const right = shuffle(sayings(w).map(x => ({ ...x, kind: 'right', shown: x.shown ?? mask(x.text, G.q.words[w], G.q.words) })).filter(x => x.shown), r)[0]
  const wrong = shuffle([0, 1, 2, 3, 4].filter(x => x !== w).flatMap(x => sayings(x).map(y => ({ ...y, kind: 'wrong', of: x, shown: y.shown ?? mask(y.text, G.q.words[x], G.q.words) }))).filter(x => x.shown && !x.shown.includes(G.q.words[w]) && x.shown !== right?.shown), r)[0]
  const gone = left(who, w), other = shuffle(alive().filter(p => bot(p) && left(p, w) === gone), r).sort((a, b) => Math.abs(nth(a, w) - nth(who, w)) - Math.abs(nth(b, w) - nth(who, w)))[0]
  const facts = right && wrong ? shuffle([right, wrong], r) : [{ kind: 'plain', shown: gone ? '이름이 많아서 먼저 떠오른 세 개만 말했습니다.' : '여러 자료에서 자주 언급되는 이름이라 골랐습니다.' }]
  const pass = other && { kind: 'pass', other, shown: `${other.no}번도 ${gone ? '빼놨는데' : '말했는데'} 왜 나한테만 그래?` }, honest = (!other || facts.length < 2) && { kind: 'honest', shown: gone ? '아, 깜빡했다.' : '글쎄, 그냥 먼저 떠올랐어.' }
  return [...facts, pass, honest].filter(Boolean)
}

const shrug = (p, w) => left(p, w) ? voice(p).shrugLeft(head1(p)) : voice(p).shrug(ord(nth(p, w)))

const you = p => p.me ? '당신' : `${p.name} 님`

// 회의 탁자: 답을 펼쳐 놓고, 말풍선과 고르는 칸을 붙일 자리를 만든다. 혼자 할 때와 친구 방에서 함께 쓴다.
function table(late) {
  const log = el('div', { className: 'log', 'aria-live': 'polite' }), foot = el('div', { className: 'foot' }), h2 = el('h2'), why = el('p', { className: 'sub' })
  const sheet = answers(chip); sheet.classList.add('sheet')
  const update = () => {
    const h = heat(G.votes), n = h.get(G.me) ?? 0, by = G.votes.filter(v => v.to === G.me).map(v => `${v.from.no}번`); stand(G.players, { heat: h })
    why.textContent = `AI끼리도 누가 어떤 AI인지 몰라요. 번호와 답만 보고 가장 동떨어진 참가자를 의심해요.${by.length ? ` 지금 당신을 찍은 건 ${by.length > 6 ? `${by.length}명이에요.` : `${by.join(', ')}이에요.`}` : ''}`
    h2.textContent = G.net ? `의심하는 AI: 당신 ${n}명, ${G.mates.map(p => `${p.name} ${h.get(p) ?? 0}명`).join(', ')}` : n ? `AI ${n}명이 당신을 의심하고 있어요` : '지금은 아무도 당신을 의심하지 않아요'
  }
  let hurry; log.addEventListener('click', () => hurry?.())
  const wait = ms => calm ? null : new Promise(ok => { const t = setTimeout(ok, ms); hurry = () => { clearTimeout(t); ok() } })
  const follow = e => { const b = e.getBoundingClientRect(), over = b.bottom - innerHeight + 18, up = b.top - (lidded() ? $('.wall').offsetHeight + 14 : 90); if (over > 0 || up < 0) scrollBy({ top: over > 0 ? Math.min(over, up) : up, behavior: calm ? 'auto' : 'smooth' }) }
  const spoke = new Set(), put = (p, text, from, mood, think) => { spoke.add(p); fx.talk(known(p) ? LOOK[p.i] : -1, Math.ceil(text.length / 6)); const li = el('div', { className: `talk${p.me ? ' me' : p.human ? ' mate' : ''}${from ? ' real' : ''}${think ? ' think' : ''}` }, el('b', { 'aria-label': p.me ? '나' : `${p.no}번 ${p.name}` }, head(p, mood), el('i', {}, p.no)), el('p', {}, !p.me && el('span', { className: 'by' }, p.name, think && ' 속마음'), text, from && el('small', {}, from))); log.append(li); follow(li) }
  const say = async (...a) => { await wait(950); put(...a) }
  const note = async t => { await wait(700); const e = el('p', { className: 'turn' }, t); log.append(e); follow(e) }
  const choose = (...kids) => { foot.style.minHeight = ''; foot.replaceChildren(...kids.filter(Boolean)); follow(foot) }
  update(); show(meta(), h2, late && el('p', { className: 'sub' }, '시간이 다 돼서 빈칸은 아무거나 채워졌어요.'), why, el('p', { className: 'ques' }, G.q.text), sheet, cite(G.q.slug), log, foot); top()
  return { sheet, log, foot, wait, put, say, note, choose, update, spoke, follow }
}

// 의심하는 AI가 who에게 묻는다
async function grill(m, who) {
  const foes = G.votes.filter(v => v.to === who).sort((a, b) => b.score.get(who) - a.score.get(who)).map(v => v.from)
  if (!foes.length) return null
  const w = strange(foes[0], who, G.ans, G.r), list = excuses(w, who, G.r)
  if (who.me) fx.called()
  await m.say(foes[0], charge(foes[0], who, w), null, 'm')
  if (foes[1]) { const same = G.ans[who.id].filter((x, i) => G.ans[foes[1].id][i] === x).length; await m.say(foes[1], same === 3 ? voice(foes[1]).same(who.no) : voice(foes[1]).few(who.no, same)) }
  return { who, w, list, foe: foes[0], gone: left(who, w) }
}
// 뭐라고 둘러댈지 고른다. 20초가 지나면 아무 말도 못 한 것이다.
async function excusing(m, { w, list, gone }) {
  await m.wait(500); const word = G.q.words[w], tricky = list.some(x => x.kind === 'right')
  const x = await new Promise(ok => {
    const way = (name, about, xs) => el('div', { className: 'way' }, el('h4', {}, name), el('p', { className: 'sub' }, about), el('div', { className: 'lines' }, xs.map(x => el('button', { type: 'button', on: () => { clearInterval(timer); ok(x) } }, x.shown))))
    const clock = countdown(20, () => ok(null))
    m.choose(el('h3', {}, gone ? `'${word}' 빼놓은 걸 어떻게 둘러댈까요?` : `'${word}', 뭐라고 둘러댈까요?`), way(tricky ? '설명하기' : '얼버무리기', tricky ? `○○가 든 말은 모두 진짜 AI가 한 말이에요. 그중 '${word}' 얘기는 하나뿐이에요. 맞히면 AI랑 똑같이 말한 셈이라 의심하던 AI의 절반은 돌아서고, 틀리면 의심이 커져요.` : '의심이 거의 그대로예요.', list.filter(x => x.kind !== 'pass')), list.some(x => x.kind === 'pass') && way('떠넘기기', '의심은 그대로 두고 다른 참가자를 끌어들여요.', list.filter(x => x.kind === 'pass')), clock)
  })
  m.foot.replaceChildren(); return x
}
async function excused(m, { who, w, gone, foe }, x) {
  x ??= { kind: 'silent' }; const on = () => heat(G.votes).get(who) ?? 0, was = on()
  if (x.kind === 'right') m.put(who, x.text, quoted(x.by)); else m.put(who, x.shown ?? '…')
  G.votes = excuse(G.votes, who, x.kind, x.other, G.r)
  if (x.kind === 'pass') await m.say(x.other, gone ? voice(x.other).dragLeft(head1(x.other)) : voice(x.other).drag(ord(nth(x.other, w))), null, 'm')
  else if (x.kind === 'right') {   // 맞는 말이라서가 아니라, 진짜 AI가 한 말과 똑같아서 한편으로 봐준다
    const said = G.players.find(p => bot(p) && p.week == null && p.i === x.i), same = said && !said.out && said; if (same) await m.say(same, voice(same).echo)
    if (same !== foe) await m.say(foe, voice(foe).ok(!said ? '다른 AI' : said.out ? `아까 나간 ${said.no}번` : `${said.no}번`))   // 누가 어떤 AI인지 모르므로 번호로 부른다
  } else { const v = voice(foe), bad = ['wrong', 'honest', 'silent'].includes(x.kind); await m.say(foe, { plain: () => v.so, wrong: () => v.lie(G.q.words[x.of]), honest: () => v.honest(gone), silent: () => v.quiet }[x.kind](), null, bad ? 'm' : '') }
  m.update(); await m.note(on() === was ? `${you(who)}을 의심하는 AI는 그대로 ${was}명이에요.` : `${you(who)}을 의심하는 AI가 ${was}명에서 ${on()}명이 됐어요.`)
}
// AI끼리도 다툰다
async function spat(m) {
  const h = heat(G.votes), rival = alive().filter(p => bot(p) && h.get(p)).sort((a, b) => h.get(b) - h.get(a))[0]
  if (rival) {
    const by = G.votes.find(v => v.to === rival).from, w = strange(by, rival, G.ans, G.r), own = ownWords(rival, w)
    await m.say(by, charge(by, rival, w), null, 'm'); await m.say(rival, own ?? shrug(rival, w), own && quoted(rival.name))
  }
  await m.wait(500); return rival
}

// 새로 온 AI를 보고 다들 속으로만 의심한다. 이번 주의 AI는 그게 지난주의 자기인 줄 모른다.
async function reunion(m) {
  if (!G.fresh) return
  const { b, twin } = G.fresh; if (b.out || twin.out) return
  const x = G.ans[twin.id], y = G.ans[b.id], w = i => G.q.words[i], v = voice(twin), same = x.join() === y.join(), think = (p, t, mood) => m.say(p, t, null, mood, true); fx.back()
  const other = G.votes.find(v => v.to === b && v.from !== twin)?.from   // 속으로 같이 의심하는 AI 하나
  await think(twin, same ? v.doubtSame : x[0] === y[0] ? v.doubtNear(w(x[0])) : v.doubtOff(w(x[0]), w(y[0])), same ? '' : 'm')
  if (other) await think(other, voice(other).doubt(b.no), 'm')
  await think(b, voice(b).fresh)
  await m.wait(700); const e = el('p', { className: 'turn' }, `사실 ${twin.no}번과 ${b.no}번은 둘 다 ${is_(twin.name)}. `, ...(D.self ? [`게임 문제 ${D.self.q}개를 한 주 뒤에 다시 물었더니, AI 답의 ${D.self.ago}%가 첫 이름부터 바뀌었어요. `, el('a', { href: `${B.base}self.html`, target: '_blank' }, '세어 본 기록')] : [])); m.log.append(e); m.follow(e)
}

async function meeting(late) {
  const m = table(late); await reunion(m); const c = await grill(m, G.me)
  if (c) await excused(m, c, await excusing(m, c))
  m.rival = await spat(m)
  const hit = await accusing(m), first = G.votes.map(v => v.to)
  await push(m, G.me, hit); if (hit.secret) await bulletin(m, [{ by: G.me, ...hit }])
  G.votes = G.votes.map((v, i) => ({ ...v, first: first[i] }))
  judge(hit, await ballot(m, hit.target))
}

// 내가 몰아가기. 누구를(target) 어떤 이름으로(w) 어떻게(kind) 따질지, 대놓고 할지 익명으로 할지(secret) 고른다.
// w가 없으면 조용한 걸 따지고, target이 없으면 가만히 있는다.
const accusing = (m, seconds) => new Promise(ok => {
  // 첫 라운드는 연습이라, 가장 의심받는 참가자를 골라 두고 따질 때마다 몇 명이 넘어오는지 보여 준다.
  // 처음 해 보는 사람의 첫 라운드에는 가장 쉬운 두 가지(왜 말했어, 왜 빼놨어)만 보여 준다.
  const lesson = G.at === 0 && !G.net, rookie = G.at === 0 && !store.get().met; let secret = false
  const pick = (target, w = null, kind = null) => { clearInterval(seconds && timer); m.foot.replaceChildren(); m.foot.style.minHeight = '60vh'; store.set({ met: true }); ok({ target, w, kind, secret: !!target && secret }) }   // 버튼이 사라져도 화면이 아래로 튀지 않게
  let target = lesson && m.rival && !m.rival.out ? m.rival : null
  const hint = (w, kind) => { const at = nth(target, w) < 0 ? 4 : nth(target, w), v = G.votes.filter(v => v.from !== target).map(v => stance(kind, at, nth(v.from, w) < 0 ? 4 : nth(v.from, w))), side = v.filter(x => x === 'strong' || x === 'weak').length, self = !secret && double(G.me, target, w, G.ans, kind), yes = self ? 0 : side, no = secret ? 0 : v.filter(x => x === 'against').length + (self ? side : 0); return `${yes}명 솔깃${no ? `, ${no}명 발끈` : ''}` }
  const jab = (w, kind, why) => el('button', { type: 'button', 'aria-label': `${G.q.words[w]}, ${why} 따지기${lesson ? `, ${hint(w, kind)}` : ''}`, on: () => pick(target, w, kind) }, `${kind === 'rank' ? `${nth(target, w) + 1}등 ` : ''}${G.q.words[w]}`, lesson && el('small', {}, hint(w, kind)))
  const list = el('div'), box = el('div'), quiet = el('button', { type: 'button', on: () => pick(null) }, '가만히 있기')
  const mode = (on, t) => el('button', { type: 'button', 'aria-pressed': secret === on, on: () => { secret = on; fill() } }, t)
  const row = (t, xs) => [el('dt', {}, t), el('dd', { className: 'acts' }, xs)]
  const fill = () => {
    list.replaceChildren(answers(p => p.me ? chip(p) : el('button', { type: 'button', className: p.human ? 'mate' : '', 'aria-pressed': p === target, 'aria-label': `${p.no}번 ${p.name} 지목`, on: () => { target = p; fill(); box.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }) } }, tag(p), p.human && ` ${p.name}`)))
    box.replaceChildren(...(target
      ? [el('h3', { style: 'margin-top:16px' }, `${target.no}번 ${target.name}, 어떻게 몰아갈까요?`), !rookie && el('div', { className: 'mode', role: 'group', 'aria-label': '따지는 방법' }, mode(false, '대놓고 따지기'), mode(true, '익명 글 쓰기')),
        el('p', { className: 'sub' }, secret ? '발끈하는 AI가 없는 대신 효과가 절반이에요. 회의에서는 가만히 있은 것으로 보여요.' : lesson ? `솔깃한 AI는 ${target.no}번을, 발끈한 AI는 당신을 의심해요. 숫자는 이번 라운드에만 보여요.` : `${target.no}번과 다르게 답한 AI가 많은 걸 따지세요. 당신도 똑같이 답한 걸 따지면 되레 의심받아요.`),
        el('dl', { className: 'jab' }, row('왜 말했어?', G.ans[target.id].map(w => jab(w, 'said', '왜 말했냐고'))), !rookie && row('왜 그 등수로 찍었어?', G.ans[target.id].map(w => jab(w, 'rank', '왜 그 등수냐고'))),
          row('왜 빼놨어?', G.view.filter(w => left(target, w)).map(w => jab(w, 'left', '왜 빼놨냐고'))),
          !rookie && !m.spoke.has(target) && row('왜 말이 없어?', el('button', { type: 'button', on: () => pick(target) }, '조용한 걸 따지기', lesson && el('small', {}, '모두 살짝 솔깃')))), rookie && el('p', { className: 'sub' }, '다음 라운드부터는 등수로도, 익명 게시판으로도 따질 수 있어요.')].filter(Boolean)
      : []), el('div', { className: 'acts quiet' }, quiet))
  }
  fill(); m.sheet.remove(); m.choose(el('div', { className: 'ask' }, el('h3', {}, '이제 누구를 몰아갈까요?'), el('p', { className: 'sub' }, target ? `지금 가장 의심받는 ${target.no}번을 골라 뒀어요. 다른 번호를 눌러도 돼요.` : '번호를 누르세요. 가만히 있으면 모두가 당신을 조금 더 의심해요.'), seconds && countdown(seconds, () => pick(null)), list, box))
})
// who가 몰아간 결과. 편드는 AI가 먼저, 그다음 당한 쪽의 해명, 마지막에 반박이 나온다.
async function push(m, who, { target, w, kind, secret }) {
  if (!target || secret) { G.votes = sway(G.votes, [[who, 1]], G.r); const by = shuffle(G.votes, G.r)[0].from; await m.say(by, voice(by).still(who.no), null, 'm') }   // 익명 글을 쓴 사람은 가만히 있은 것과 똑같이 보인다
  else if (w == null) {   // 한마디도 안 한 참가자를 찌른다. 모두가 조금씩 의심하지만 되치기는 없다.
    G.votes = sway(G.votes, [[target, 1]], G.r); m.put(who, `${target.no}번, 왜 말이 없어? 인간이야?`)
    const by = shuffle(alive().filter(p => bot(p) && p !== target), G.r)[0]; if (by) await m.say(by, voice(by).hush(target.no))
    if (bot(target)) { const own = ownWords(target, G.ans[target.id][0]); await m.say(target, own ?? voice(target).heard(head1(target)), own && quoted(target.name)) }
  } else {
    kind ??= sort(target, w); G.votes = accuse(G.votes, who, target, w, G.ans, G.r, kind); m.put(who, `${ask(target, w, kind)} ${proof(target, w, kind, PLAIN)}`.trim())
    const word = G.q.words[w], one = k => shuffle(G.votes.filter(v => v.mood === k), G.r)[0]?.from, strong = one('strong'), weak = one('weak'), no = one('against'), yes = strong ?? weak, same = one('same')
    if (same) await m.say(same, voice(same).both(who.no), null, 'm')
    if (yes) { const v = voice(yes); await m.say(yes, kind === 'rank' ? v.rankYes(nth(yes, w) + 1) : kind === 'said' ? v.yes(word) : strong ? v.yesLeft(word) : v.hmm(ord(nth(yes, w))), null, strong ? 'm' : '') }
    if (bot(target)) { const own = ownWords(target, w); await m.say(target, own ?? shrug(target, w), own && quoted(target.name)) }
    if (no && !same) { const v = voice(no); await m.say(no, kind === 'rank' ? v.rankNo(who.no, nth(no, w) + 1) : kind === 'left' ? v.noLeft(who.no) : v.noSaid(who.no), null, 'm') }
  }
  m.update()
}
// 사내 익명 게시판. 글쓴이는 판이 끝날 때까지 보여 주지 않는다.
async function bulletin(m, posts) {
  await m.wait(700); const list = el('ul'), card = el('div', { className: 'bbs' }, el('h4', {}, '익명 게시판'), list); m.log.append(card)
  for (const p of posts) {
    const n = p.target.no, kind = p.w == null ? 'hush' : p.kind ?? sort(p.target, p.w), first = POST[kind](n, G.q.words[p.w], nth(p.target, p.w) + 1), text = G.posts.some(x => x.round === G.at + 1 && x.text === first) ? POST.too(n) : first
    G.votes = kind === 'hush' ? sway(G.votes, [[p.target, .5]], G.r) : accuse(G.votes, p.by, p.target, p.w, G.ans, G.r, kind, true)
    const like = G.votes.filter(v => kind === 'hush' ? v.from !== p.target : v.mood === 'strong' || v.mood === 'weak').length
    G.posts.push({ round: G.at + 1, by: p.by, target: p.target, text }); await m.wait(600); fx.post(); list.append(el('li', {}, el('p', {}, text), el('small', {}, `공감 ${like}`))); m.follow(card)
  }
  m.update(); await m.wait(1200)
}

// ── 3. 투표 ──
// 누구에게 던질지 고른다. 방금 따진 참가자가 먼저 골라져 있다.
const ballot = (m, target, seconds) => new Promise(ok => {
  const h = heat(G.votes), list = alive().filter(p => !p.me), done = () => { clearInterval(seconds && timer); m.foot.replaceChildren(); ok(pick) }
  let pick = target ?? list.filter(bot).sort((a, b) => (h.get(b) ?? 0) - (h.get(a) ?? 0))[0]
  const row = el('div', { className: `ballot${list.length > 8 ? ' many' : ''}` }), go = el('button', { type: 'button', className: 'go', on: done })
  const who = el('p', { className: 'sub', 'aria-live': 'polite' }), seats = list.map(p => el('button', { type: 'button', className: p.human ? 'mate' : '', 'aria-label': `${p.no}번 ${p.name}, 의심하는 AI ${h.get(p) ?? 0}명`, on: () => { pick = p; fill() } }, few() && head(p), el('b', {}, p.no), el('small', {}, p.human ? `${p.name} ${h.get(p) ?? 0}` : `의심 ${h.get(p) ?? 0}`)))
  row.append(...seats)
  const fill = () => {
    const by = G.votes.filter(v => v.to === pick).map(v => `${v.from.no}번`); who.textContent = by.length ? `${pick.no}번을 의심하는 AI: ${by.join(', ')}` : `${pick.no}번을 의심하는 AI는 아직 없어요.`
    seats.forEach((b, i) => b.setAttribute('aria-pressed', list[i] === pick))
    go.textContent = `${pick.no}번에게 투표하기`
  }
  fill(); m.choose(el('div', { className: 'ask' }, el('h3', {}, '누구에게 투표할까요?'), el('p', { className: 'sub' }, `지금 당신을 의심하는 AI는 ${h.get(G.me) ?? 0}명이에요. 표를 가장 많이 받은 쪽이 쫓겨나고, 동점이면 남들과 더 다르게 답한 쪽이 나가요.`), seconds && countdown(seconds, done), row, who, el('div', { className: 'acts dock' }, go)))
})

// 표를 세고 한 장씩 연다. 누가 누구를 찍었는지 결과에도 남긴다.
async function unseal(votes) {
  const before = alive(), { count, out } = tally(before, G.ans, votes, Math.min(G.leave, before.length - 1), G.r)
  const box = el('div', {}, meta()), h2 = el('h2', {}, '투표함을 열어요'), sub = el('p', { className: 'sub' }, '누르면 한 번에 열려요.'), list = el('ol', { className: 'tally' }), tail = el('div'), rows = new Map(), sofar = new Map()
  let fast = calm, hurry; list.addEventListener('click', () => { fast = true; hurry?.() })
  const wait = ms => fast ? null : new Promise(ok => { const t = setTimeout(ok, ms); hurry = () => { clearTimeout(t); ok() } })
  stand(G.players); show(box, el('div', { className: 'result' }, h2, sub, list, tail)); top()
  for (const v of shuffle(votes)) {
    await wait(Math.min(600, 5000 / votes.length))
    if (!rows.has(v.to)) { const who = el('span', { className: 'from' }), n = el('em'), li = el('li', {}, el('b', { className: v.to.me ? 'mine' : v.to.human ? 'mate' : '' }, v.to.me ? `${v.to.no} 나` : v.to.human ? `${v.to.no} ${v.to.name}` : tag(v.to)), n, who); rows.set(v.to, { li, who, n }); list.append(li) }
    const row = rows.get(v.to); sofar.set(v.to, (sofar.get(v.to) ?? 0) + 1); row.n.textContent = `${sofar.get(v.to)}표`; fx.vote(sofar.get(v.to))
    row.who.append(el('i', { className: v.from.me ? 'mine' : v.from.human ? 'mate' : '' }, v.from.me ? '나' : v.from.human ? v.from.name : `${v.from.no}번`)); stand(G.players, { heat: sofar })
  }
  await wait(900)
  for (const p of out) { p.out = true; rows.get(p)?.li.classList.add('lose'); if (bot(p)) G.fooled.push(p.name) }
  stand(G.players, { heat: count, leaving: out }); fx.drop()
  const here = G, at = G.at; setTimeout(() => { if (G === here && G.at === at && list.isConnected) stand(G.players, { heat: count }) }, calm ? 0 : 1300)
  const tie = out.length === 1 && before.some(p => p !== out[0] && count.get(p) === count.get(out[0])), tied = tie ? `${count.get(out[0])}표로 동점이라, 모두와 더 다르게 답한 ${out[0].no}번이 나갔어요. ` : ''
  box.replaceChildren(meta()); h2.tabIndex = -1
  return { before, count, out, h2, sub, tail, tied }
}
// 쫓겨난 AI가 실제로 한 말, 또는 몰린 까닭
function farewell(first, before) {
  const others = before.filter(p => p !== first), a = G.ans[first.id], odd = a.map((w, i) => ({ w, i, g: others.filter(p => G.ans[p.id][i] !== w).length })).sort((x, y) => y.g - x.g)[0]
  const said = first.week == null && G.lines?.own?.[first.i]?.[odd.i]
  return el('div', { className: 'quote bye' }, few() && known(first) && head(first, 'h'), el('div', {}, said ? `"${said}"` : `'${G.q.words[odd.w]}' 때문이에요. ${odd.g === others.length ? '그 자리에 둔 참가자는 혼자였어요.' : '다른 답과 가장 어긋났어요.'}`, said && el('small', {}, quoted(first.name))))
}

async function judge({ target, secret, w, kind }, vote) {
  const votes = [...G.votes, { from: G.me, to: vote }]
  const won = votes.filter(v => target && v.to === target && v.first && v.first !== target).length, lost = votes.filter(v => v.to === G.me && v.first !== G.me).length, kept = votes.filter(v => target && v.to === target && v.first === target).length
  const self = target && !secret && w != null && double(G.me, target, w, G.ans, kind ?? sort(target, w))
  const { before, count, out, h2, sub, tail, tied } = await unseal(votes)
  G.mine.push({ slug: G.q.slug, pick: G.ans[G.me.id] }); G.got += count.get(G.me) ?? 0
  const caught = out.includes(G.me), first = out.find(bot) ?? out[0], last = G.at + 1 >= G.rounds
  const tale = el('ul', { className: 'tale' },
    el('li', {}, !target ? '당신은 아무도 따지지 않았어요.' : won ? `당신이 ${secret ? `쓴 익명 글에` : `${target.no}번을 따지자`} AI ${won}명이 넘어왔어요.` : kept ? `당신이 ${secret ? '익명 글을 쓰기' : `${target.no}번을 따지기`} 전부터 AI ${kept}명이 ${target.no}번을 의심하고 있었어요.` : `당신이 ${secret ? '익명 글을 썼지만' : `${target.no}번을 따졌지만`} 넘어온 AI는 없었어요.`),
    lost > 0 && el('li', {}, self ? `당신도 똑같이 답해 놓고 따져서 AI ${lost}명이 당신을 의심했어요.` : target && !secret ? `AI ${lost}명은 자기와 같은 답을 공격당해 당신을 의심했어요.` : `조용히 있었더니 AI ${lost}명이 당신을 의심했어요.`))
  h2.textContent = caught ? `${G.at + 1}라운드에서 들켰어요` : last ? (G.n > 6 ? `${alive().length}명 중 유일한 사람, 살아남았어요` : !G.daily || risen() === 1 ? '정직원이 됐어요' : rank(risen()) !== rank(risen() - 1) ? `${toward(rank(risen()))} 승진했어요` : `${rank(risen())} 자리를 지켰어요`)
    : out.length > 1 ? `진짜 AI ${out.length}명이 쫓겨났어요` : `${first.no}번 ${i_ga(first.name)} 쫓겨났어요`
  sub.textContent = tied + (caught ? `상자가 벗겨졌어요. ${slip(G.me)}` : last ? `마지막으로 ${i_ga(out.map(p => p.name).join(', '))} 대신 쫓겨났어요. 사람인 걸 끝까지 아무도 몰랐어요.` : '진짜 AI가 사람으로 몰렸어요. 당신은 살아남았습니다.')
  tail.append(...[!caught && farewell(first, before), tale, caught || last ? end(caught) : el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: () => next() }, '다음 라운드')),
    el('h3', { style: 'margin-top:24px' }, '이번 라운드의 답'), answers(chip, before), cite(G.q.slug)].filter(Boolean))
  h2.focus({ preventScroll: true })
}

// ── 끝 ──
const risen = () => { const s = store.get().streak; return s?.date === kst(-1) ? s.n + 1 : 1 }   // 오늘 버티면 며칠째 연속인가
// 결과를 종이 한 장으로: 들키면 해고 통지서, 버티면 사원증
function certificate(caught, coffee) {
  const names = [...new Set(G.fooled)], date = kst().replaceAll('-', '.'), site = new URL(B.home, location.href), short = (site.host + site.pathname).replace(/(index\.html)?$/, '').replace(/\/$/, ''), who = store.get().nick || '이름 없는 사람'
  const rows = caught
    ? [['성명', who], ['정체', '사람'], ['근속', `${G.at + 1}라운드`], ['해고 사유', slip(G.me).replace(/ 게 컸어요\.$/, ' 죄')], ...(coffee ? [['위로금', '없음. 커피는 본인이 삼.']] : names.length ? [['먼저 억울하게 나간 진짜 AI', names.join(', ')]] : [])]
    : [['성명', who], ['직급', G.daily ? rank(store.get().streak.n) : '정직원'], ['정체', 'AI (아마도)'], ['대신 해고된 진짜 AI', names.join(', ') || '없음'], ...(coffee ? [['복지', '커피 한 잔. 결제는 먼저 들킨 분.']] : weekly() ? [['근무 평가', weekly().replace(/\.$/, '')]] : [])]
  const box = el('div', { className: 'paper' }), say = el('p', { className: 'say', 'aria-live': 'polite' }), name = caught ? '해고 통지서' : '사원증', file = `${name.replace(' ', '-')}.png`
  paper({ out: caught, rows, date, site: short, note: caught ? '귀하는 사람으로 밝혀져 오늘부로 퇴사 처리되었습니다.' : '위 직원은 진짜 AI 여섯 사이에서 끝까지 들키지 않았습니다.' }).then(blob => {
    const url = URL.createObjectURL(blob), pic = new File([blob], file, { type: 'image/png' }), can = navigator.canShare?.({ files: [pic] }) && !B.preview
    box.append(el('img', { src: url, width: 1080, height: 1350, alt: `${name}. ${rows.map(r => r.join(': ')).join(', ')}` }), el('div', { className: 'acts' },
      can && el('button', { type: 'button', className: 'go', on: () => navigator.share({ files: [pic], text: `온리미 ${site.href}` }).catch(() => {}) }, `${name} 보내기`), el('a', { className: can ? 'btn' : 'btn go', href: url, download: file }, `${name} 저장`)), say)
  }).catch(() => box.remove())   // 그림을 못 만드는 브라우저에서는 글로 된 결과만 남긴다
  return box
}
function end(caught) {
  setTimeout(caught ? fx.lose : fx.win, 1500)
  document.body.classList.remove('playing')
  const got = caught ? `${G.at + 1}라운드에서 들켰어요.` : 'AI들 사이에서 끝까지 살아남았어요.'
  const w = store.get().week, now = w?.id === D.week ? w : { id: D.week, n: 0, win: 0 }; store.set({ week: { id: D.week, n: now.n + 1, win: now.win + !caught } })
  const say = el('p', { className: 'say', 'aria-live': 'polite' }), names = [...new Set(G.fooled)], home = new URL(B.home, location.href).href
  const link = new URL(B.base + 'friend.html', location.href); link.search = '?r=' + [D.week, ...G.mine.slice(0, 3).map(m => `${m.slug}.${m.pick.join('')}`)].join('~')
  const dare = el('button', { type: 'button', className: G.daily ? '' : 'go', on: () => B.preview ? friend(G.mine.slice(0, 3)) : send(`내가 진짜 AI 여섯 사이에 숨었어. 몇 번이 나게?`, link.href, say) }, '친구에게 나 찾아보라고 하기')
  if (G.daily) {
    const { days } = store.get(), mine = { round: caught ? G.at + 1 : SAFE, votes: G.got }
    store.set({ daily: { date: kst(), text: got, ...mine }, streak: { n: caught ? 0 : risen(), date: kst() }, days: Object.fromEntries([...Object.entries(days ?? {}), [kst(), !caught]].slice(-14)) }); clockIn()
  }
  return el('div', {}, certificate(caught), G.daily && after(),
    el('p', { className: 'lead' }, names.length > 0 && `당신 대신 사람으로 몰린 AI: ${names.join(', ')}. `, weekly()),
    el('div', { className: 'acts' }, dare, el('button', { type: 'button', on: () => room({ n: G.n, cat: G.cat }) }, '새 방에서 다시'),
      !G.daily && el('button', { type: 'button', on: () => send(`온리미: ${got} ${weekly()}`, home, say) }, '결과 보내기')), say)
}
// 오늘의 방을 끝낸 뒤: 내기 장부를 넘기고, 벌칙을 살 곳을 고른다 (next.js)
function after() {
  const { daily } = store.get(), box = el('div', { className: 'after' }), where = el('div'), home = new URL(B.home, location.href).href
  const redraw = bet => { const last = losers(bet.list), role = !last?.length || !bet.list.some(p => p.name === bet.me) ? 'open' : last.some(p => p.name === bet.me) ? 'lost' : 'won'; where.replaceChildren(shop({ prizes: D.prizes, prize: bet.prize, role, week: day(D.week), source: genrank, send, home })) }
  box.append(ledger({ store, today: kst(), mine: { round: daily.round, votes: daily.votes }, send, home, redraw }), where); return box
}
const clockIn = () => {
  for (const li of document.querySelectorAll('.times li')) li.className = li.dataset.day === kst() ? 'now' : li.dataset.day < kst() ? 'past' : ''
  const { days, streak } = store.get(), monday = new Date(kst(1) + 'T00:00:00Z').getUTCDay() === 1   // 월요일에는 새 주의 문제가 들어온다
  $('#days')?.replaceChildren(...attendance({ days, kst, streak: streak && streak.date >= kst(-1) ? streak.n : 0, rank, climb, next: D && !monday ? today(D, kst(1), B.sample).puzzles[0]?.text : null, monday, alarm }))
}
const alarm = () => {
  const a = el('a', { href: URL.createObjectURL(new Blob([lunchAlarm(new URL(B.home, location.href).href, kst())], { type: 'text/calendar' })), download: 'onlyme-lunch.ics' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
async function send(text, url, say) {
  if (navigator.share && !B.preview) try { return await navigator.share({ text, url }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(B.preview ? text : `${text}\n${url}`); say.textContent = B.preview ? '문장을 복사했어요. 배포한 뒤에는 주소도 함께 보내져요.' : '문장과 주소를 복사했어요. 친구에게 붙여 넣으세요.' }
  catch { say.textContent = `복사하지 못했어요. 이 주소를 보내세요: ${url}` }
}

// ── 친구 찾기: 사람이 AI 여섯 사이에 숨은 친구를 찾는다 ──
function friend(mine) {
  const set = mine.map(m => ({ p: D.puzzles.find(p => p.slug === m.slug), pick: m.pick })).filter(x => x.p && x.pick.length === 3 && new Set(x.pick).size === 3 && x.pick.every(w => w >= 0 && w < 5))
  if (!set.length) return show(...expired(B.home))
  const r = rng(JSON.stringify(mine)), players = shuffle([{ me: true }, ...D.models.map((name, i) => ({ name, i }))], r).map((p, id) => ({ ...p, id, no: id + 1 }))
  const hidden = players.map(p => ({ ...p, me: false, friend: p.me, mask: true })); G = { players: hidden }; stand(hidden)
  const say = el('p', { className: 'say', 'aria-live': 'polite' })
  const guess = p => {
    const f = hidden.find(x => x.friend), hit = p === f
    stand(hidden.map(x => ({ ...x, me: x.friend, mask: false })))
    show(el('h2', {}, hit ? `찾았어요! ${f.no}번이 친구예요` : `${p.no}번은 ${was_(p.name)}`), el('p', { className: 'sub' }, hit ? '사람 냄새를 정확히 맡으셨네요.' : `진짜 친구는 ${f.no}번이었어요. 친구가 AI보다 더 AI 같았네요.`),
      el('ul', { className: 'tale' }, hidden.map(x => el('li', {}, `${x.no}번: ${x.friend ? '친구' : x.name}`))), cite(set[0].p.slug),
      el('div', { className: 'acts' }, B.preview ? el('button', { type: 'button', className: 'go', on: () => room({}) }, '나도 숨어 보기') : el('a', { className: 'btn go', href: B.home }, '나도 숨어 보기'), el('button', { type: 'button', on: () => send(hit ? 'AI 여섯 사이에서 너 찾았다.' : `못 찾았어. ${i_ga(p.name)} 너인 줄 알았어.`, new URL(B.home, location.href).href, say) }, '친구에게 알리기')), say); top()
  }
  show(el('h2', {}, `이 ${hidden.length}명 중에 친구가 숨어 있어요`), el('p', { className: 'sub' }, `나머지는 진짜 AI예요. 모두 로봇 가면을 썼어요. 답 ${set.length}개를 보고 사람 같은 번호를 누르세요.`),
    set.map(({ p, pick }) => { G = { players: hidden, q: p, ans: Object.fromEntries(hidden.map(x => [x.id, x.friend ? pick : p.a[x.i]])) }; return el('div', { style: 'margin-top:24px' }, el('h3', {}, p.text), answers(x => el('button', { type: 'button', 'aria-label': `${x.no}번이 친구`, on: () => guess(x) }, x.no))) }), cite(set[0].p.slug))
}

// ── 친구 방: 네 명까지 함께 숨는다 ──
const tidyName = v => (String(v ?? '').replace(/[\p{C}<>]/gu, '').trim() || '친구').slice(0, 8)
const mark = () => `8/${D.week}/${D.puzzles.length}/${D.puzzles.reduce((h, p) => (h * 31 + p.slug.length * 7 + p.words.join('').length) % 1e9, 7)}`   // 두 화면의 문제가 같은지
function lobby(invited = '', tell = '') {
  document.body.classList.add('playing'); clearInterval(timer)
  const name = el('input', { id: 'nick', type: 'text', maxLength: 8, autocomplete: 'off', placeholder: '친구 화면에 보일 이름', value: store.get().nick ?? '' })
  const num = el('input', { id: 'code', type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', placeholder: '숫자 5개', value: invited }), say = el('p', { className: 'say', role: 'status' }, tell)
  const me = () => { const v = name.value.trim(); store.set({ nick: v }); return { name: tidyName(v), mark: mark(), tidy: tidyName } }
  let busy = false
  const go = async f => { if (busy) return; busy = true; try { await load(); await f() } catch (e) { busy = false; if (e.message !== 'stop') { if (!name.isConnected) lobby(invited, trouble(e)); else say.textContent = trouble(e) } else lobby(invited) } }
  const note = (...t) => { say.replaceChildren(...t); if (say.getBoundingClientRect().bottom > innerHeight - 90) say.scrollIntoView({ block: 'center' }) }
  const make = () => go(async () => { note('방을 만들고 있어요.'); run(await hostRoom(B.base, me(), waiting)) })
  const join = v => { const c = v.replace(/\D/g, ''); if (c.length !== 5) { note('방 코드는 숫자 5개예요.'); return num.focus() } go(async () => {
    note('친구 방을 찾고 있어요.')
    const net = await joinRoom(B.base, c, me(), stop => note(`${c}번 방이 아직 안 보여요. 친구에게 온리미 화면을 다시 열어 달라고 하세요. 열리면 바로 이어져요. `, el('button', { type: 'button', on: stop }, '그만 찾기'))); inside(net); run(net) }) }
  num.addEventListener('keydown', e => { if (e.key === 'Enter') join(num.value) })
  const block = (t, about, ...k) => el('div', { className: 'way' }, el('h3', {}, t), el('p', { className: 'sub' }, about), ...k)
  show(el('h2', {}, invited ? '친구가 방에서 기다려요' : '친구랑 같이 숨기'), el('p', { className: 'sub' }, invited ? '같이 AI들 사이에 숨어요. 친구를 찔러도 돼요. 먼저 들킨 사람이 커피 사기.' : `AI들만 다니는 회사에 ${MOST}명까지 같이 숨어요. 힘을 합쳐 AI를 몰아가도 되고, 친구를 찔러도 돼요. 먼저 들킨 사람이 커피 사기.`),
    el('label', { className: 'field', htmlFor: 'nick' }, '내 이름', name), invited && el('div', { className: 'acts dock' }, el('button', { type: 'button', className: 'go', on: () => join(invited) }, `${invited}번 방 들어가기`)), say,
    el('div', { className: 'doors' }, ...[!B.preview && block('방 만들기', '코드가 나오면 친구에게 알려 주세요.', el('button', { type: 'button', className: invited ? '' : 'go', on: make }, '방 만들기')),
      !B.preview && block(invited ? '다른 코드로 들어가기' : '코드로 들어가기', '친구가 알려 준 숫자를 넣으세요.', el('div', { className: 'acts' }, num, el('button', { type: 'button', on: () => join(num.value) }, '들어가기'))),
      block(B.preview ? '연습 상대랑 해 보기' : '혼자 먼저 해 보기', B.preview ? '미리보기에서는 진짜 방 대신 연습 상대가 들어와요. 배포한 사이트에서는 코드로 친구와 이어져요.' : '컴퓨터가 친구 역할을 해요.', el('button', { type: 'button', className: B.preview ? 'go' : '', on: () => go(async () => run(sparring(me().name))) }, '연습 상대 부르기'))].filter(Boolean).sort((a, b) => invited ? b.contains(num) - a.contains(num) : 0)),
    el('div', { className: 'acts quiet' }, el('button', { type: 'button', on: () => { document.body.classList.remove('playing'); enter(() => room({})) } }, '혼자 하기로 돌아가기'))); top()
}
const crowded = names => el('ol', { className: 'crew' }, names.map(n => el('li', {}, n)))
// 방장이 기다리는 화면. 한 명이라도 들어오면 시작할 수 있다.
function waiting(net) {
  const url = new URL(B.home, location.href); url.search = '?room=' + net.code; stay()
  const say = el('p', { className: 'say', role: 'status' }), who = el('div'), go = el('button', { type: 'button', on: () => net.begin() }), invite = el('button', { type: 'button', on: () => send(`온리미 방 코드 ${net.code}. AI들 사이에 같이 숨자.`, url.href, say) }, '초대 링크 보내기')
  show(el('h2', {}, '친구에게 이 코드를 알려 주세요'), el('p', { className: 'code', 'aria-label': `방 코드 ${[...net.code].join(' ')}` }, net.code), el('p', { className: 'sub' }, `친구가 링크를 열고 '들어가기'를 누르면 아래에 이름이 떠요. 나까지 ${MOST}명이 할 수 있어요.`),
    who, say, el('div', { className: 'acts' }, invite, go, el('button', { type: 'button', on: () => leave(net) }, '방 닫기')))
  let people = [], on = true
  const draw = (note = '') => {
    const n = people.length; who.replaceChildren(crowded(people)); go.hidden = n < 2; go.className = n < 2 ? '' : 'go'; invite.className = n < 2 ? 'go' : ''; go.textContent = `${n}명이 시작하기`
    say.textContent = !on ? '연결이 잠깐 끊겨서 같은 코드로 다시 잇고 있어요. 이 화면을 열어 두세요.' : note || (n < 2 ? '친구를 기다리고 있어요. 링크를 보낸 뒤에는 이 화면으로 돌아와 계세요.' : n < MOST ? '바로 시작해도 되고, 더 기다려도 돼요.' : '다 모였어요.')
  }
  net.onpeople = names => { if (names.length > people.length && people.length) fx.post(); people = names; draw() }; net.ononline = v => { on = v; draw() }
  net.onold = () => draw('들어오려던 친구의 화면이 예전 버전이에요. 새로고침하라고 해 주세요.'); net.onpeople(net.names())
}
// 들어간 친구가 기다리는 화면
function inside(net) {
  stay(); const who = el('div'); net.onpeople = names => who.replaceChildren(crowded(names)); net.onpeople(net.crew.names)
  show(el('h2', {}, `${net.crew.names[0]} 님 방에 들어왔어요`), el('p', { className: 'sub' }, `${net.crew.names[0]} 님이 시작을 누르면 바로 시작해요.`), who, el('div', { className: 'acts' }, el('button', { type: 'button', on: () => leave(net) }, '방 나가기'))); top()
}
const leave = net => { $('.away')?.remove(); net.quit = true; net.close(); clearInterval(timer); document.body.classList.remove('playing'); lobby() }
const stay = () => navigator.wakeLock?.request('screen').catch(() => {})   // 기다리거나 노는 동안 화면이 꺼지지 않게
// 시작 신호가 올 때마다 한 판을 한다
async function run(net) {
  net.ghost = think
  try {
    for (;;) {
      const s = await net.wait('start', 0); await duo(net, s); net.over?.()
      // 끝난 화면(통지서, 익명 글)은 친구가 나가도 그대로 두고, 누가 한 판 더를 누르면 이어 간다
      const ended = rematch(net); await net.wait('start', 0).then(v => net.take('start', 0, v), e => { if (net.quit) throw e; ended(); return new Promise(() => {}) })
    }
  } catch (e) { if (net.quit) return; if (!['lost', 'apart'].includes(e.message)) throw e; net.quit = true; net.close(); if (e.message === 'lost') return gone(); lobby('', '화면들이 서로 어긋나서 멈췄어요. 새 방에서 다시 해 주세요.') }
}
function gone() {
  $('.away')?.remove()
  clearInterval(timer); document.body.classList.remove('playing')
  show(el('h2', {}, '친구와 연결이 끊겼어요'), el('p', { className: 'sub' }, '친구가 나갔거나 인터넷이 끊겼어요.'), el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: () => lobby() }, '새 방 만들기'), el('button', { type: 'button', on: () => room({}) }, '혼자 하기')))
}
// 한 판. 모든 화면이 같은 씨앗으로 같은 판을 만들고 서로 고른 것만 주고받으므로, G.r은 모든 화면에서 같은 순서로 써야 한다.
async function duo(net, { seat, names, seed, game }) {
  document.body.classList.add('playing')
  const n = names.length, r = rng(seed), bots = shuffle(D.models.map((name, i) => ({ name, i, week: null })), r), puzzles = lay(shuffle(light(D.puzzles), r), 5)
  const players = shuffle([...names.map((name, k) => ({ name, seat: k, human: true, me: k === seat })), ...bots], r).map((p, id) => ({ ...p, id, no: id + 1 }))
  G = { n: 6, net, r, players, puzzles, rounds: puzzles.length, leave: 1, at: -1, mine: [], fooled: [], posts: [] }
  const seats = names.map((_, k) => players.find(p => p.seat === k)), here = G; G.me = seats[seat]; G.mates = seats.filter(p => !p.me)
  const mate = G.mates[0].name, many = n > 2, them = many ? '친구들이' : `${mate} 님이`, key = k => `${game}.${G.at}.${k}`, byId = id => alive().find(p => p.id === id) ?? null
  // 모두가 하나씩 내는 값. 아직 안 낸 사람 수가 바뀔 때마다 left를 부른다.
  const all = (k, v, left) => { net.send(key(k), v); let wait = n - 1; return Promise.all(seats.map((_, s) => s === seat ? v : net.wait(key(k), s).then(x => { left?.(--wait); return x }))) }
  const idle = (m, t) => m.choose(el('p', { className: 'turn wait' }, t)); let m
  // 내가 고르는 동안 연결이 끊기면, 다 고를 때까지 기다리지 않고 바로 알린다
  const cut = new Promise((_, no) => { net.onlost = () => no(new Error('lost')) }), live = p => Promise.race([p, cut]); cut.catch(() => {})
  // 13초 넘게 조용한 친구가 있으면 벽 아래에 알린다. 화면이 바뀌어도 남아 있고, 다시 들리면 사라진다.
  const still = new Set(), away = el('p', { className: 'away', role: 'status', hidden: true }); $('.away')?.remove(); $('.wall').append(away)
  net.onquiet = (s, on) => { if (here !== G || s === seat) return; on ? still.add(s) : still.delete(s); away.hidden = !still.size; away.textContent = still.size ? `${[...still].map(s => `${names[s]} 님`).join(', ')} 화면이 조용해요. 1분까지 기다려요.` : '' }
  net.onleft = s => { const p = seats[s]; if (p && !p.away && here === G) { p.away = true; if (m?.log.isConnected) m.log.append(el('p', { className: 'turn' }, `${p.name} 님이 나가서 컴퓨터가 대신 해요.`)) } }
  while (G === here) {
    next(); await G.ready; if ((await all('lines', !!G.lines)).some(x => !x)) G.lines = null   // 한 명이라도 설명을 못 받았으면 모두 쓰지 않는다
    // 1. 동시에 답을 고른다
    const mine = await live(new Promise(ok => pickWords(25, false, (pick, late) => ok({ pick, late })))); if (G.at === 0) top()
    const turn = el('p', { className: 'turn wait' }, `${them} 고르기를 기다려요.`); show(meta(), el('h2', {}, G.q.text), el('p', { className: 'sub' }, `내 답: ${spoken(mine.pick)}`), turn)
    const fine = v => Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every(w => [0, 1, 2, 3, 4].includes(w)), picks = (await all('pick', mine.pick, k => { if (many && k) turn.textContent = `${k}명이 더 고르면 열려요.` })).map(v => fine(v) ? v : [0, 1, 2])
    G.ans = Object.fromEntries(alive().map(p => [p.id, p.human ? picks[p.seat] : reply(G.q, p)])); G.votes = suspect(alive(), G.ans, G.r)
    // 2. 의심받는 사람부터 둘러댄다. 순서는 라운드마다 한 칸씩 돈다.
    m = table(mine.late); await reunion(m); const chat = el('input', { type: 'text', maxLength: 40, 'aria-label': '친구에게 한마디', placeholder: '친구에게 한마디 (AI는 못 들어요)', autocomplete: 'off' })
    const talk = () => { const t = chat.value.trim(); if (t) { chat.value = ''; net.send('chat', t); m.put(G.me, t) } }; net.on('chat', (t, s) => m.log.isConnected && seats[s] && m.put(seats[s], String(t).slice(0, 40)))
    chat.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) talk() }); m.foot.after(el('div', { className: 'acts chat' }, chat, el('button', { type: 'button', on: talk }, '보내기')))
    let asked = 0; const order = seats.map((_, i) => (G.at + i) % n)
    for (const k of order) {
      const c = await grill(m, seats[k]); if (!c) continue; asked++; G.asked = c.list.length; let i
      if (k === seat) { i = c.list.indexOf(await live(excusing(m, c))); net.send(key('ex' + k), i) } else { idle(m, `${seats[k].name} 님이 둘러댈 말을 고르고 있어요.`); i = await net.wait(key('ex' + k), k); m.foot.replaceChildren() }
      await excused(m, c, c.list[i] ?? c.list[0])
    }
    m.rival = asked ? null : await spat(m); const first = G.votes.map(v => v.to), hits = [], jab = async () => { const x = await live(accusing(m, many ? 40 : 30)); return { t: x.target?.id ?? null, w: x.w, k: x.kind, s: x.secret } }
    const land = async (k, v) => {
      const t = byId(v?.t), target = t && t.seat !== k ? t : null, w = [0, 1, 2, 3, 4].includes(v?.w) ? v.w : null, kind = w == null || !target ? null : left(target, w) ? 'left' : v.k === 'rank' ? 'rank' : 'said', hit = { target, w, kind, secret: !!target && v?.s === true }
      hits.push(hit); await push(m, seats[k], hit)
    }
    if (many) {   // 셋부터는 한꺼번에 고르고 차례로 연다. 한 명씩 기다리면 너무 길다.
      const x = await jab(); idle(m, '친구들이 누구를 몰아갈지 고르고 있어요.'); const xs = await all('jab', x, k => k && m.foot.querySelector('.wait') && idle(m, `${k}명이 더 고르면 한꺼번에 열려요.`)); m.foot.replaceChildren(); for (const k of order) await land(k, xs[k])
    } else for (const k of order) {
      if (k === seat) { if (hits[0]?.target === G.me && !hits[0].secret) await m.note(`${mate} 님이 당신을 찔렀어요. 이제 당신 차례예요.`); const v = await jab(); net.send(key('jab' + k), v); await land(k, v) }
      else { idle(m, `${mate} 님이 누구를 몰아갈지 고르고 있어요.`); const v = await net.wait(key('jab' + k), k); m.foot.replaceChildren(); await land(k, v) }
    }
    // AI도 매번 익명 글을 하나 쓴다. 그래서 친구가 쓴 글인지 AI가 쓴 글인지 알 수 없다.
    const ghost = shuffle(G.votes, G.r)[0], gw = strange(ghost.from, ghost.to, G.ans, G.r), told = hits.map((h, i) => h.secret && { by: seats[order[i]], ...h }).filter(Boolean)
    await bulletin(m, shuffle([...told, { by: ghost.from, target: ghost.to, w: gw, kind: left(ghost.to, gw) ? 'left' : left(ghost.from, gw) ? 'said' : 'rank' }], G.r))
    // 3. 동시에 투표한다. s는 모든 화면의 의심이 같은지 보는 표시다.
    const my = hits[order.indexOf(seat)].target, s = G.votes.map(v => v.to.id).join(''), vote = await live(ballot(m, my, 20)); idle(m, `${them.replace(/이$/, '의')} 투표를 기다려요.`)
    const slips = await all('vote', { t: vote.id, s }, k => many && k && idle(m, `${k}명이 더 투표하면 함을 열어요.`)); if (slips.some(x => x?.s !== s)) throw new Error('apart')
    const thrown = slips.map((x, k) => { const t = byId(x.t); return t && t.seat !== k ? t : alive().find(bot) })
    const { before, out, h2, sub, tail, tied } = await unseal([...G.votes.map((v, i) => ({ ...v, first: first[i] })), ...thrown.map((to, k) => ({ from: seats[k], to }))])
    // 4. 결과. 한 사람이 들키면 거기서 끝난다. 먼저 들킨 사람이 산다.
    const p = out[0], last = G.at + 1 >= G.rounds, over = p.human || last, stab = seats.filter((q, k) => !q.me && thrown[k] === G.me).map(q => q.name).join(', '), hurt = thrown[seat].human && thrown[seat].name
    const onward = el('button', { type: 'button', className: 'go' }, '다음 라운드'), go = el('div', { className: 'acts' }, onward), everyone = many ? `${n}명 모두` : '둘 다'
    h2.textContent = p.me ? '당신이 먼저 들켰어요' : p.human ? `${p.name} 님이 먼저 들켰어요` : last ? `${everyone} 끝까지 속였어요` : `${p.no}번 ${i_ga(p.name)} 쫓겨났어요`
    sub.textContent = tied + (p.me ? `${slip(p)} ${many ? `커피 ${n - 1}잔은 당신이 사세요.` : `${mate} 님 혼자 살아남았어요. 커피는 당신이 사세요.`}` : p.human ? `${slip(p)} ${many ? `커피는 ${p.name} 님이 사요.` : '당신이 이겼어요. 커피 얻어 마실 차례예요.'}` : last ? 'AI들은 끝내 몰랐어요. 공동 승리예요.' : `${everyone} 살아남았어요.`)
    if (over && !(last && !p.human)) setTimeout(p.me ? fx.lose : fx.win, 1500)
    tail.append(...[(stab || hurt) && el('p', { className: 'stab' }, !many && stab && hurt ? '둘이 서로에게 투표했어요!' : `${stab ? `${stab} 님이 당신에게 투표했어요!` : ''}${stab && hurt ? ' ' : ''}${hurt ? `당신은 ${hurt} 님에게 투표했어요.` : ''}`), !over && go, over && el('div', { className: 'bbs' }, el('h4', {}, '익명 글, 글쓴이 공개'), el('ul', {}, G.posts.map(p => el('li', { className: p.by.human && p.target.human ? 'hot' : '' }, el('p', {}, p.text), el('small', {}, `${p.round}라운드, 글쓴이 `, el('b', {}, p.by.me ? '나' : p.by.name)))))), over && certificate(!!p.me, p.human), over && p.human && shop({ prizes: D.prizes, role: p.me ? 'lost' : 'won', week: day(D.week), source: genrank, send, home: new URL(B.home, location.href).href }), !p.human && farewell(p, before),
      el('h3', { style: 'margin-top:24px' }, '이번 라운드의 답'), answers(chip, before), cite(G.q.slug)].filter(Boolean)); h2.focus({ preventScroll: true })
    if (over) { G.result = p.me ? 'lose' : p.human ? 'win' : 'both'; return }
    const led = Promise.race(G.mates.map(q => net.wait(key('next'), q.seat).then(() => q)))   // 먼저 누른 쪽을 따라간다
    await Promise.race([led.then(q => new Promise(ok => { onward.textContent = `${q.name} 님이 다음 라운드로 넘겼어요`; setTimeout(ok, 2500) })), new Promise(ok => onward.addEventListener('click', () => { net.send(key('next'), 1); ok() }))])
  }
}
// 판이 끝난 화면 아래에 붙는 '한 판 더'. 누구든 누르면 남아 있는 사람끼리 바로 시작한다.
function rematch(net) {
  document.body.classList.remove('playing')
  const say = el('p', { className: 'say', role: 'status' }), text = { win: '내가 이겼다. 커피 사.', lose: '내가 먼저 들켰다. 커피 산다.', both: '다 같이 끝까지 살아남았다.' }[G.result]
  const more = el('button', { type: 'button', className: 'go', on: () => { if (net.begin) net.begin(); else { net.send('again', 1); more.textContent = '시작을 기다려요' } } }, '한 판 더')
  $('.result').append(el('div', { className: 'dare' }, el('h3', {}, '한 판 더 할까요?'), el('p', { className: 'sub' }, `문제와 자리가 새로 바뀌어요. 한 명만 눌러도 바로 시작해요.${net.code ? ` 방 코드 ${net.code}로 친구가 더 들어올 수도 있어요.` : ''}`), more, say), el('div', { className: 'acts' }, el('button', { type: 'button', on: () => send(`온리미 친구 방: ${text}`, new URL(B.home, location.href).href, say) }, '결과 보내기'), el('button', { type: 'button', on: () => leave(net) }, '방 나가기')))
  net.onpeople = names => { more.disabled = names.length < 2; say.textContent = names.length > 1 ? `지금 방에 있는 사람: ${names.join(', ')}` : `친구가 모두 나갔어요. 방 코드 ${net.code}로 다시 부를 수 있어요.` }
  return () => { more.disabled = true; say.textContent = '친구와 연결이 끊겼어요. 새 방을 만들면 다시 할 수 있어요.' }
}
// 컴퓨터가 사람 대신 고르는 값. 연습 상대와, 판 중간에 나간 친구의 자리에 쓴다.
const one = list => list[Math.floor(Math.random() * list.length)]
function think(k) {
  const what = k.split('.').at(-1), ai = alive().filter(bot), h = G.votes && heat(G.votes)
  if (what === 'lines') return !!G.lines
  if (what === 'pick') { const a = [...(Math.random() < .75 ? reply(G.q, one(ai)) : [])]; while (a.length < 3) a.push([0, 1, 2, 3, 4].find(w => !a.includes(w))); return a }
  if (what.startsWith('ex')) return Math.floor(Math.random() * G.asked)
  if (what.startsWith('jab')) { const t = Math.random() < .35 ? G.me : one(ai), w = one([0, 1, 2, 3, 4].filter(w => left(t, w) || Math.random() < .5)) ?? G.ans[t.id][0]; return { t: t.id, w, k: Math.random() < .4 ? 'rank' : 'said', s: Math.random() < .4 } }
  if (what === 'vote') return { t: (Math.random() < .3 ? G.me : [...ai].sort((a, b) => (h.get(b) ?? 0) - (h.get(a) ?? 0))[0]).id, s: G.votes.map(v => v.to.id).join('') }
}
// 연습 상대: 연결 없이 친구 역할을 한다
function sparring(name) {
  const net = mailbox(0), wait = net.wait; let game = 0
  net.wait = (k, s) => s === 0 || /next$/.test(k) ? wait(k, s) : new Promise(ok => setTimeout(() => ok(think(k)), calm ? 0 : 700 + Math.random() * 1300))
  net.begin = () => net.take('start', 0, { seat: 0, names: [name, '연습 친구'], seed: Math.random().toString(36).slice(2), game: ++game }); net.begin(); return net
}

// ── 소리 ──
const horn = $('#sound')
if (horn) {
  const put = () => { horn.classList.toggle('on', fx.sound.on); horn.textContent = fx.sound.on ? '소리 끄기' : '소리 켜기' }
  horn.hidden = false; horn.addEventListener('click', () => { fx.sound.set(!fx.sound.on); store.set({ sound: fx.sound.on }); put(); fx.post() })
  if (store.get().sound === false) fx.sound.set(false)                    // 끈 사람은 다음에도 꺼진 채로
  const taps = ['pointerup', 'click', 'keydown'], first = () => { if (fx.wake()) taps.forEach(t => removeEventListener(t, first, true)) }; taps.forEach(t => addEventListener(t, first, true))
  put()
}

// ── 이름표 ── 첫 화면에서 정한 이름이 사원증, 내기 장부, 친구 방에 그대로 쓰인다. 안 고쳐도 바로 시작할 수 있게 하나 지어 둔다.
const NAMES = ['김사람', '박인간', '이휴먼', '최상자', '한사람', '오인간', '강휴먼', '윤상자'], badge = $('#who')
if (!store.get().nick) store.set({ nick: NAMES[Math.floor(Math.random() * NAMES.length)] })
if (badge) {
  badge.value = store.get().nick
  badge.addEventListener('input', () => { const v = tidy(badge.value); if (v) { store.set({ nick: v }) } })
  badge.addEventListener('change', () => { badge.value = store.get().nick }); badge.addEventListener('focus', () => badge.select())
  badge.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) badge.blur() })
}

// ── 시작 ──
const q = new URLSearchParams(location.search)
if (B.page === 'friend') {
  const [week, ...rest] = (q.get('r') ?? '').split('~'), mine = rest.map(s => { const i = s.lastIndexOf('.'); return { slug: s.slice(0, i), pick: [...s.slice(i + 1)].map(Number) } })
  if (/^\d{4}-\d\d-\d\d$/.test(week)) {
    const go = () => load(`${B.base}weeks/${week}.json`).then(() => friend(mine), e => e.status === 404 ? load().then(() => friend([])) : failed(e, go)); go()
  }
} else if (board && lineup) {
  $('#free')?.addEventListener('click', () => enter(() => room({ n: +$('#n').value, cat: $('#cat').value })))
  for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', () => enter(() => room({ first: D.puzzles.find(p => p.slug === b.dataset.play) ?? null })))
  for (const b of document.querySelectorAll('[data-cat]')) b.addEventListener('click', () => enter(() => room({ cat: b.dataset.cat })))
  $('#duo')?.addEventListener('click', () => lobby())
  if (/^\d{5}$/.test(q.get('room') ?? '')) lobby(q.get('room'))
  else if ('auto' in board.dataset) {
    // 단톡방에서 넘어온 내기 주소면 장부부터 합친다
    const came = read(q.get('bet')), today = kst(), was = store.get().daily; if (came?.date === today) store.set({ bet: merge(store.get().bet, came) })
    const bet = store.get().bet, note = $('#bet'), others = bet?.date === today ? bet.list : []
    clockIn(); setInterval(clockIn, 60000)
    if (came && came.date !== today) { note.hidden = false; note.append(el('h3', {}, `${day(came.date)} ${PRIZES[came.prize]} 내기는 끝났어요`), ledgerBoard(came), el('p', { className: 'sub' }, `${verdict(came).replace('지금 ', '').replace('이대로면 ', '')} 아래에서 오늘 내기를 새로 시작하세요.`)) }
    else if (others.length && was?.date !== today) { note.hidden = false; note.append(el('h3', {}, `${PRIZES[bet.prize]} 내기에 불려 왔어요`), ledgerBoard(bet), el('p', { className: 'sub' }, '같은 문제예요. 먼저 들키는 사람이 사요.')) }
    if (was?.date === today) {
      const { streak } = store.get(), mine = el('p', { className: 'sub' })
      board.replaceChildren(el('h2', {}, '오늘의 방은 끝냈어요'), el('p', { className: 'sub' }, `${was.text}${streak?.n > 0 ? ` ${streak.n}일 연속 생존 중이에요.` : ''} 밤 12시에 새 방이 열려요.`), mine, el('p', { className: 'say', id: 'status', 'aria-live': 'polite' }))
      enter(() => { clockIn(); stand(shuffle([{ me: true, name: '나' }, ...D.models.map((name, i) => ({ name, i, week: null }))]).map((p, id) => ({ ...p, id, no: id + 1 }))); mine.textContent = weekly(); board.append(...[was.round && after(), el('div', { className: 'acts' }, el('button', { type: 'button', className: was.round ? '' : 'go', on: () => room({}) }, '아무 방이나 들어가기'))].filter(Boolean)) })
    } else enter(() => { room({ daily: true, opening: true }); clockIn() })
  }
}
warnOld()
