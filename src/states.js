// 화면이 느리거나, 실패하거나, 비었을 때. 보여 주는 문구와 코드가 모두 이 파일에 있다.
//   느림      0.7초, 5초가 지나면 #status에 알린다
//   실패      15초가 지남, 인터넷 끊김, 서버 오류마다 다른 문구와 '다시 가져오기' 단추
//   빈 결과   고른 조건에 맞는 문제가 없음, 이번 주 문제가 아직 없음
//   파일 실패  게임 파일을 못 받으면 이 파일도 없으므로, 첫 HTML에 있는 #slow, #broken 띠가 알린다 (scripts/build.mjs)
//   지난 자료 새 주 데이터를 받지 못하면 화면 맨 위 #late 띠에 알린다
import { $, el } from './dom.js'

export const say = (text, label, act) => {
  const box = $('#status'); if (!box) return
  box.textContent = text; if (act) box.append(' ', el('button', { type: 'button', on: act }, label))
}

// 문제 파일 받기. 늦어지면 기다리는 동안 알리고, 15초가 지나면 그만둔다.
export async function receive(url) {
  const stop = new AbortController(), timers = [
    setTimeout(() => say('문제를 가져오고 있어요.'), 700),
    setTimeout(() => say('인터넷이 느린가 봐요. 조금만 더 기다려 주세요.'), 5000),
    setTimeout(() => stop.abort(), 15000)]
  try {
    const res = await fetch(url, { signal: stop.signal })
    if (!res.ok) throw Object.assign(new Error('http'), { status: res.status })
    const data = await res.json(); say(''); return data
  } finally { timers.forEach(clearTimeout) }
}

export const failed = (error, again) => say(
  navigator.onLine === false ? '인터넷이 끊겨 있어요. 연결한 뒤 다시 눌러 주세요.'
    : error?.name === 'AbortError' ? '15초를 기다렸는데 문제가 오지 않았어요.'
      : '문제를 가져오지 못했어요.', '다시 가져오기', again)

export const empty = (anyPuzzle, playAll) => anyPuzzle
  ? [el('h2', {}, '이 조건에 맞는 문제가 이번 주에는 없어요'), el('p', { className: 'sub' }, '주제를 전부로 바꾸거나 AI 수를 줄이면 할 수 있어요.'), el('div', { className: 'acts' }, el('button', { type: 'button', className: 'go', on: playAll }, '전체 문제로 하기'))]
  : [el('h2', {}, '이번 주 문제가 아직 없어요'), el('p', { className: 'sub' }, '새 문제는 매주 월요일에 올라와요.')]

export const expired = home => [el('h2', {}, '문제가 너무 오래됐어요'), el('p', { className: 'sub' }, '친구가 숨은 문제는 4주 동안만 열려요. 직접 숨어서 새로 보내 보세요.'), el('div', { className: 'acts' }, el('a', { className: 'btn go', href: home }, '나도 숨어 보기'))]

// 측정 주가 15일 넘게 지났으면 지난 문제로 놀고 있다고 알린다.
export function warnOld(bar = $('#late')) {
  if (bar && Date.now() - new Date(bar.dataset.week + 'T00:00:00+09:00') > 15 * 864e5) { bar.hidden = false; document.body.prepend(bar) }
}
