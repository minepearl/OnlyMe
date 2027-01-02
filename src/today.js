// 오늘의 방. 날짜가 같으면 누구에게나 같은 문제와 같은 AI가 나온다. 매일 밤 12시(한국 시간)에 바뀐다.
import { rng, shuffle } from './engine.js'

export const BACK = 2   // 3라운드(0부터 세어 2)에 지난주의 AI를 보충으로 부른다. 그 뒤 문제에는 지난주 답이 있어야 한다. 모자라면 섞은 그대로 쓴다.
export function lay(list, n) {
  const back = list.filter(p => p.past?.[0]).slice(0, n - BACK)
  return back.length < n - BACK ? list.slice(0, n) : [...list.filter(p => !back.includes(p)).slice(0, BACK), ...back]
}
// 처음 온 사람도 아는 이름으로 겨룰 수 있게, 오늘의 방과 친구 방에는 사람, 작품, 동물, 여행, 행사 문제만 낸다. 이름이 길거나 영어투성이인 문제도 뺀다.
const EASY = ['people', 'content', 'animals', 'places', 'events']
export function light(list) {
  const easy = list.filter(p => EASY.includes(p.cat) && p.text.length <= 24 && p.words.every(w => w.length <= 10) && p.words.filter(w => !/[가-힣]/.test(w)).length <= 1)
  return easy.length >= 15 && easy.filter(p => p.past).length >= 6 ? easy : list
}
// 한 주의 문제를 한 번 섞어 두고 하루에 다섯 개씩 차례로 꺼낸다. 그래서 그 주에는 어제 푼 문제가 다시 나오지 않는다.
export function today(D, date, sample) {
  const r = rng(`${D.week} ${date}`), bots = shuffle(D.models.map((name, i) => ({ name, i, week: null })), r).slice(0, 6)
  const all = shuffle(light(D.puzzles.filter(p => p.slug !== sample)), rng(D.week)), back = all.filter(p => p.past?.[0]), rest = all.filter(p => !p.past?.[0]), k = Math.max(0, Math.round((Date.parse(date) - Date.parse(D.week)) / 864e5))
  if (back.length < 5 - BACK || rest.length < BACK) return { r, bots, puzzles: lay(shuffle(all, r), 5) }
  const take = (list, n) => Array.from({ length: n }, (_, i) => list[(k * n + i) % list.length])
  return { r, bots, puzzles: [...take(rest, BACK), ...take(back, 5 - BACK)] }
}

// 연속으로 버틴 날만큼 승진한다. 한 번이라도 들키면 처음부터.
export const RANKS = [[1, '정직원'], [2, '주임'], [3, '대리'], [5, '과장'], [7, '부장'], [10, '이사'], [14, '사장']]
export const rank = n => RANKS.filter(([d]) => n >= d).at(-1)?.[1] ?? '수습'
export const climb = n => RANKS.find(([d]) => d > n)      // 다음 승진: [며칠째, 직급]

// 평일 점심 12시 30분에 울리는 캘린더 알림 파일
export const lunchAlarm = (url, date) => `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//OnlyMe//KO
BEGIN:VEVENT
UID:lunch@onlyme
DTSTAMP:${date.replaceAll('-', '')}T000000Z
DTSTART:${date.replaceAll('-', '')}T123000
DURATION:PT10M
RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR
SUMMARY:온리미 커피 내기
DESCRIPTION:오늘의 방이 열렸어요. ${url}
URL:${url}
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:온리미 커피 내기
TRIGGER:PT0M
END:VALARM
END:VEVENT
END:VCALENDAR
`.replaceAll('\n', '\r\n')
