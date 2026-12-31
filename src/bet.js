// 내기 장부. 서버 없이 주소 하나로 단톡방 여러 명의 결과를 모은다.
//   index.html?bet=날짜~벌칙~라운드.받은 표.이름~라운드.받은 표.이름
// 친구가 이 주소로 열면 같은 문제를 풀고, 결과를 더한 새 주소를 다시 넘긴다. 갈라진 주소는 열 때 합친다.
export const PRIZES = { coffee: '커피', chicken: '치킨', snack: '편의점 간식' }
export const SAFE = 6                                       // 다섯 라운드를 다 버틴 사람
const MOST = 12
export const tidy = v => String(v ?? '').replace(/[\p{C}<>~]/gu, '').trim().slice(0, 8)
const union = list => list.filter((p, i) => list.findIndex(q => q.name === p.name) === i).slice(0, MOST)

export const write = b => [b.date, b.prize, ...b.list.map(p => `${p.round}.${p.votes}.${p.name}`)].join('~')
export function read(text) {
  const [date, prize, ...rest] = String(text ?? '').split('~')
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Object.hasOwn(PRIZES, prize ?? '')) return null
  const list = rest.map(s => s.match(/^([1-6])\.(\d{1,2})\.(.+)$/)).filter(m => m && tidy(m[3])).map(m => ({ name: tidy(m[3]), round: +m[1], votes: +m[2] }))
  return { date, prize, list: union(list) }
}
export const merge = (old, now) => old?.date !== now.date ? { ...now } : { ...old, ...now, list: union([...now.list, ...old.list]) }

// 오래 버틴 쪽이 위. 같은 라운드면 표를 덜 받은 쪽이 위.
export const order = list => [...list].sort((a, b) => b.round - a.round || a.votes - b.votes)
// 꼴찌. 혼자면 null, 모두 똑같으면 빈 배열
export function losers(list) {
  if (list.length < 2) return null
  const line = order(list), end = line.at(-1), last = line.filter(p => p.round === end.round && p.votes === end.votes)
  return last.length === line.length ? [] : last
}
export const told = p => p.round >= SAFE ? '끝까지 생존' : `${p.round}라운드에서 들킴`
const tail = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28           // 받침 번호. 0이면 없음, 8이면 ㄹ
export const topic = w => w + (tail(w) ? '은' : '는'), toward = w => w + (tail(w) && tail(w) !== 8 ? '으로' : '로')
export function verdict({ list, prize }) {
  const last = losers(list); if (!last) return ''
  if (!last.length) return '모두 똑같아요. 한 명만 더 부르면 갈려요.'
  const who = last.map(p => p.name).join(', ')
  return `지금 꼴찌는 ${who} 님이에요. 이대로면 ${topic(PRIZES[prize])} ${who} 님이 사요.`
}
