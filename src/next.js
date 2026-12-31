// 판이 끝난 뒤, 결과 화면에서 바로 이어서 하는 일.
//   1. 내기 장부  결과를 적어 단톡방에 넘긴다. 친구들 결과가 쌓이고 꼴찌가 정해진다.
//   2. 살 곳      GenRank.com에서 AI 여섯이 먼저 말한 가게를 골라 지도로 연다.
//   3. 출근부     오늘 결과를 찍고, 다음 승진까지 남은 날과 내일 첫 문제를 보여 준다.
import { el } from './dom.js'
import { PRIZES, losers, merge, order, tidy, told, topic, toward, verdict, write } from './bet.js'

const nav = name => `https://map.naver.com/p/search/${encodeURIComponent(name)}`
const ANY = { coffee: '카페', chicken: '치킨', snack: '편의점' }

export function board(bet) {
  const last = losers(bet.list) ?? []
  return el('ol', { className: 'ledger' }, order(bet.list).map(p => el('li', { className: last.includes(p) ? 'lose' : '' }, el('b', {}, p.name === bet.me ? `${p.name} (나)` : p.name), el('span', {}, told(p)), el('small', {}, `받은 표 ${p.votes}`))))
}

// mine: 오늘의 방 내 결과 { round, votes }
export function ledger({ store, today, mine, send, home, redraw = () => {} }) {
  const box = el('div', { className: 'dare' })
  const now = () => { const b = store.get().bet; return b?.date === today ? b : { date: today, prize: 'coffee', list: [] } }
  let renaming = false
  const draw = (note = '') => {
    const bet = now(), joined = bet.list.some(p => p.name === bet.me), nick = store.get().nick, used = bet.list.some(p => p.name === nick), taken = !joined && (renaming || !nick || used), say = el('p', { className: 'say', 'aria-live': 'polite' }, note)
    const name = el('input', { type: 'text', maxLength: 8, value: renaming && !used ? nick : '', autocomplete: 'off' })
    const pass = async () => {
      let b = now()
      if (!joined) {
        const me = taken ? tidy(name.value) : store.get().nick; if (!me) { say.textContent = '장부에 적을 이름을 넣어 주세요.'; return name.focus() }
        if (b.list.some(p => p.name === me)) { say.textContent = `장부에 ${me} 님이 이미 있어요. 다른 이름을 적어 주세요.`; return name.focus() }
        b = { ...merge(b, { ...b, list: [...b.list, { name: me, ...mine }] }), me }; store.set({ bet: b, nick: me }); draw()
      }
      const text = `온리미 ${PRIZES[b.prize]} 내기\n${order(b.list).map((p, i) => `${i + 1}. ${p.name}: ${told(p)}`).join('\n')}\n${verdict(b) || '나보다 먼저 들키는 사람이 사기.'}`
      const link = new URL(home); link.search = '?bet=' + encodeURIComponent(write(b)); await send(text, link.href, box.querySelector('.say'))
    }
    const pick = el('div', { className: 'acts prizes', role: 'group', 'aria-label': '벌칙 고르기' }, Object.entries(PRIZES).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': k === bet.prize, on: () => { store.set({ bet: { ...now(), prize: k } }); draw() } }, t)))
    redraw(bet); box.replaceChildren(...[
      el('h3', {}, bet.list.length ? `${PRIZES[bet.prize]} 내기 장부` : '단톡방에 넘겨서 내기 시작하기'),
      el('p', { className: 'sub' }, verdict(bet) || '친구가 주소를 열면 똑같은 문제를 풀어요. 결과가 장부에 쌓이고 꼴찌가 사요.'),
      bet.list.length > 0 && board(bet), taken && el('label', { className: 'field' }, used ? `장부에 ${nick} 님이 이미 있어요. 다른 이름` : '장부에 적을 이름', name), pick,
      el('button', { type: 'button', className: 'go', on: pass }, joined ? '장부 다시 넘기기' : bet.list.length ? '내 결과 적고 단톡방에 넘기기' : '단톡방에 넘기기'), say,
      !taken && el('p', { className: 'cite' }, joined ? '친구가 새 주소를 보내면 눌러 보세요. 장부가 합쳐져요.' : [`장부에 '${nick}' 이름으로 적혀요. `, el('button', { type: 'button', className: 'plain', on: () => { renaming = true; draw(); box.querySelector('input').focus() } }, '바꾸기')])].filter(Boolean))
  }
  draw(); return box
}

// role: lost 내가 산다, won 얻어먹는다, open 아직 모른다
export function shop({ prizes, prize = 'coffee', role, week, source, send, home }) {
  const box = el('div', { className: 'shop' }), what = PRIZES[prize], d = prizes?.[prize], say = el('p', { className: 'say', 'aria-live': 'polite' }), best = d?.shops[0]
  const go = (n, main, find = n) => el('a', { className: main && role !== 'won' ? 'btn go' : 'btn', href: nav(find), target: '_blank', rel: 'noopener', 'aria-label': `${n} 지도에서 찾기` }, main ? `${n} 지도에서 찾기` : n)
  box.append(...[
    el('h3', {}, role === 'lost' ? `${topic(what)} 당신이 살 차례예요` : role === 'won' ? `얻어먹을 ${what} 고르기` : `진 사람은 ${what} 사러 가기`),
    best ? el('p', { className: 'sub' }, `"${d.text}"라고 물었더니 AI ${d.asked}명 중 ${best.first}명이 ${best.name}부터 말했어요. 누르면 지도가 열려요.`) : el('p', { className: 'sub' }, '가까운 곳을 지도에서 찾아보세요.'),
    el('div', { className: 'acts' }, best ? d.shops.slice(0, 3).map((s, i) => go(s.name, i === 0)) : go(`가까운 ${ANY[prize]}`, true, ANY[prize]),
      role === 'won' && el('button', { type: 'button', className: 'go', on: () => send(`내가 이겼으니까 ${topic(what)} ${best ? best.name + '에서 ' : ''}사 줘. AI ${best ? `${best.first}명도 여기부터 말했어` : '여섯도 나를 못 찾았어'}.`, home, say) }, '사 달라고 보내기')),
    d && el('p', { className: 'cite' }, '출처: ', el('a', { href: source(d.slug) }, 'GenRank.com에서 이 질문의 AI 답변 보기'), `, ${week} 시작 주`), say].filter(Boolean))
  return box
}

const DAYS = [, '하루만', '이틀만', '사흘만', '나흘만']
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
// days: { '2026-12-31': true(생존) | false(들킴) }, kst(-6..0): 한국 날짜
export function attendance({ days = {}, kst, streak = 0, rank, climb, next, monday, alarm }) {
  const left = Math.ceil((864e5 - (Date.now() + 9 * 36e5) % 864e5) / 6e4), done = kst(0) in days, since = Object.keys(days).sort()[0] ?? kst(0)   // 처음 온 날보다 앞은 빈칸
  const cells = [-6, -5, -4, -3, -2, -1, 0].map(k => { const d = kst(k), v = days[d], t = v == null ? (!k ? '오늘' : d > since ? '결근' : '-') : v ? '생존' : '해고'; return el('li', { className: v == null ? (k ? '' : 'now') : v ? 'in' : 'cut' }, el('span', {}, WEEKDAY[new Date(d + 'T00:00:00Z').getUTCDay()]), el('b', {}, t)) })
  const up = climb(streak), after = `내일 방은 ${Math.floor(left / 60)}시간 ${left % 60}분 뒤에 열려요.`
  return [el('h3', {}, streak ? `내 출근부, ${streak}일째 생존 중인 ${rank(streak)}` : '내 출근부'), el('ol', { className: 'days' }, cells),
    el('p', { className: 'sub' }, !streak ? '하루를 버티면 정직원, 사흘을 이어서 버티면 대리가 돼요. 들키면 처음부터예요.' : up ? `${DAYS[up[0] - streak] ?? `${up[0] - streak}일만`} 더 버티면 ${toward(up[1])} 승진해요. 들키면 처음부터예요.` : '더 올라갈 자리가 없어요. 들키지만 마세요.'),
    el('p', { className: 'tease' }, done || !next ? `${after} ` : '', monday ? '내일은 새 문제가 통째로 들어오는 날이에요.' : next && el('span', {}, '내일 첫 문제: ', el('b', {}, next))),
    el('button', { type: 'button', className: 'plain', on: alarm }, '평일 점심 알림 캘린더에 넣기')]
}
