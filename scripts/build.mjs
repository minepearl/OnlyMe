// data/rooms.json → dist/ 정적 사이트
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { oddest } from '../src/engine.js'
import { card } from '../lib/card.mjs'
import { CAST, castDefs, habit, lookOf } from '../lib/cast.mjs'
import { compareSelf } from '../lib/self.mjs'
import { PAGE, esc, head } from './head.mjs'
import { sample } from './sample.mjs'
import { PRIZES } from '../src/bet.js'
import { today } from '../src/today.js'

const root = fileURLToPath(new URL('..', import.meta.url)), out = path.resolve(root, process.env.OUT_DIR || 'dist'), dir = path.resolve(process.env.DATA_DIR || path.join(root, 'data'))
const R = JSON.parse(await readFile(path.join(dir, 'rooms.json'), 'utf8')), figures = (await readFile(path.join(root, 'src/figures.svg'), 'utf8')).replace('</defs>', castDefs + '</defs>')
const SITE = (process.env.SITE_URL || 'http://localhost:4173').replace(/\/$/, ''), REPO = process.env.REPO_URL, live = R.status === 'live', film = existsSync(path.join(root, 'assets/demo.mp4'))
// 파일 주소 끝에 내용으로 만든 표시를 붙인다. 업데이트 직후에 새 페이지가 브라우저에 남은 옛 코드와 섞이지 않게.
const CODE = ['style.css', 'phone.css', 'game.js', 'dom.js', 'states.js', 'next.js', 'bet.js', 'today.js', 'engine.js', 'voice.js', 'net.js', 'sound.js', 'paper.js', '../vendor/peerjs.min.js'], hash = createHash('sha1').update(JSON.stringify(R))
for (const f of CODE) hash.update(await readFile(path.join(root, 'src', f)))
const V = '?v=' + hash.digest('hex').slice(0, 8)
const [y, m, d] = R.week.split('-').map(Number), week = `${y}년 ${m}월 ${d}일 시작 주`
const gr = { q: s => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(s)}`, c: k => `https://www.genrank.com/ko-kr/c/${encodeURIComponent(k)}` }
const shut = n => /(핑|탭)$/.test(n), iga = n => n + (shut(n) ? '이' : '가'), copula = n => n + (shut(n) ? '이에요' : '예요')

// 이번 주 발견: 여섯 AI가 서로 지목하면 누가 사람으로 몰리나
for (const p of R.puzzles) p.odd = oddest(p.a)
const board = R.models.map((name, i) => ({ name, i, n: R.puzzles.filter(p => p.odd === i).length })).sort((a, b) => b.n - a.n)
const tops = board.filter(b => b.n === board[0].n), human = { n: board[0].n, name: tops.map(b => b.name).join(', '), each: tops.length > 1 ? '각각 ' : '' }   // 동점이면 함께 부른다
const share = Math.round(human.n / R.puzzles.length * 100)
const reason = p => { const a = p.a[p.odd], solo = a.findIndex((w, i) => p.a.every((b, k) => k === p.odd || b[i] !== w)); return solo < 0 ? '전체 순서가 다른 AI들과 가장 달랐어요.' : `혼자 '${p.words[a[solo]]}'${/[가-힣]$/.test(p.words[a[solo]]) && (p.words[a[solo]].at(-1).charCodeAt(0) - 0xac00) % 28 ? '을' : '를'} ${['첫', '두', '세'][solo]} 번째로 말했어요.` }
// 지난 몇 주의 같은 집계. 매주 사람으로 몰리는 AI가 바뀐다.
const before = [], gone = []   // gone: 지난 4주에 냈다가 이번 주에는 빠진 문제. 주소를 살려 두려고 쪽을 계속 만든다.
const weekText = s => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월 ${d}일 시작 주` }
for (const f of (await readdir(path.join(dir, 'weeks')).catch(() => [])).sort().reverse()) {
  const w = JSON.parse(await readFile(path.join(dir, 'weeks', f), 'utf8')); if (w.week >= R.week || w.puzzles.length < 10) continue
  for (const p of w.puzzles) if (![...R.puzzles, ...gone].some(q => q.slug === p.slug)) gone.push({ ...p, odd: oddest(p.a), from: w })
  const n = w.models.map((_, i) => w.puzzles.filter(p => oddest(p.a) === i).length), top = Math.max(...n), [, mm, dd] = w.week.split('-').map(Number)
  before.push({ when: `${mm}월 ${dd}일 주`, name: w.models.filter((_, i) => n[i] === top).join(', '), n: top, each: n.filter(x => x === top).length > 1 ? '각각 ' : '', all: w.puzzles.length })
}
const trend = before.length ? `<p class="sub">${before.map(b => `${b.when}에는 ${esc(b.name)} (문제 ${b.all}개 중 ${b.each}${b.n}번)`).join(', ')}</p>` : ''
const proof = (list, r) => list.map(p => `<li><a href="${r}q/${p.slug}.html">${esc(p.text)}<span>${tops.length > 1 ? esc(R.models[p.odd]) + ': ' : ''}${esc(reason(p))}</span></a><p class="cite"><a href="${gr.q(p.slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${week}</p></li>`).join('')
const topProof = tops.length > 1 ? tops.flatMap(t => R.puzzles.filter(p => p.odd === t.i).slice(0, 2)).slice(0, 4) : R.puzzles.filter(p => p.odd === tops[0].i).slice(0, 3)
// 답변 전체를 세어 찾은 사실. 숫자는 매주 새로 센다.
const F = R.facts, pct = (n, all) => Math.round(n / all * 100), best = (v, f = Math.max) => { const t = f(...v); return { n: t, name: R.models.filter((_, i) => v[i] === t).join(', ') } }
const some = n => n.toLocaleString('ko-KR'), nun = n => n + (shut(n) ? '은' : '는')
const lone = F?.lone?.[0], loneLine = x => `다섯은 모두 '${x.rest}'부터 말했는데 ${R.models[x.i]}만 아무도 꺼내지 않은 '${x.only}'부터 말했어요.`
const factList = !F?.full ? '' : `<ul class="facts">${[
  `<b>${F.full}개 중 ${F.same}개</b>여섯 AI가 같은 이름부터 말한 질문이에요. 여섯이 전부 다른 이름부터 말한 질문도 ${F.apart}개예요.`,
  `<b>${pct(best(F.alone).n, F.full)}%</b>${esc(iga(best(F.alone).name))} 다른 다섯이 한 번도 꺼내지 않은 이름부터 말한 비율이에요. 가장 낮은 건 ${esc(best(F.alone, Math.min).name)}, ${pct(best(F.alone, Math.min).n, F.full)}%예요.`,
  `<b>${best(F.yo).n}% 대 ${best(F.yo, Math.min).n}%</b>답변에 '~요'로 끝나는 문장이 있는 비율이에요. ${esc(nun(best(F.yo).name))} ${best(F.yo).n}%, ${esc(nun(best(F.yo, Math.min).name))} ${best(F.yo, Math.min).n}%예요.`
].map(x => `<li>${x}</li>`).join('')}</ul>`
const loneList = xs => `<ul class="rooms why">${xs.map(x => `<li><a href="${gr.q(x.slug)}">${esc(x.text)}<span>${esc(loneLine(x))}</span></a><p class="cite">출처: <a href="${gr.q(x.slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${week}</p></li>`).join('')}</ul>`
const inCat = key => p => p.cat === key || p.leaf === key, cats = { ...Object.assign({}, ...gone.map(p => p.from.cats ?? {})), ...R.cats }
const groups = Object.entries(cats).map(([key, name]) => ({ key, name, list: R.puzzles.filter(inCat(key)), past: gone.filter(inCat(key)) }))
const rootsOf = groups.filter(g => R.puzzles.some(p => p.cat === g.key)).sort((a, b) => b.list.length - a.list.length)
const paged = groups.filter(g => g.list.length + g.past.length >= (live ? 5 : 1)), pastOk = R.puzzles.filter(p => p.past).length >= 5

const looks = R.models.map(lookOf), figure = i => looks[i] >= 0 ? `c${looks[i]}` : 'ai'
const lineup = me => `<div class="wall"><div class="wrap"><ol class="lineup" id="lineup" style="--cols:7">${[0, 1, 2, 3, 4, 5, 6].map(i => `<li${i === me ? ' class="me"' : ''}><svg viewBox="0 0 90 150" aria-hidden="true"><use href="#${i === me ? 'human' : me < 0 ? 'ai' : figure(i > me ? i - 1 : i)}"/>${i === me ? '<rect x="17" y="102" width="56" height="34" stroke="#17151c" stroke-width="3" class="plate"/>' : me < 0 ? '<use href="#plate"/>' : '<use href="#hold"/>'}<text x="45" y="127" class="n">${i + 1}</text></svg></li>`).join('')}</ol></div></div>`
const bust = (i, mood = '') => `<svg viewBox="0 -4 90 96" aria-hidden="true"><use href="#${looks[i] >= 0 ? figure(i) + mood : 'ai'}"/></svg>`
// 말버릇 숫자마다 그 버릇이 드러난 실제 답 하나를 근거로 붙인다
const shown = i => looks[i] >= 0 ? F?.show?.[CAST[looks[i]].proof]?.[i] : null, aiPage = i => looks[i] >= 0 ? `ai/${CAST[looks[i]].slug}.html` : null
const cast = r => `<ul class="cast">${R.models.map((n, i) => `<li>${bust(i)}<h3>${aiPage(i) ? `<a href="${r}${aiPage(i)}">${esc(n)}</a>` : esc(n)}</h3>${looks[i] >= 0 ? `<p class="role">${CAST[looks[i]].role}</p>` : ''}<p>${esc(habit(R.facts, R.models, i))}</p>${shown(i) ? `<p class="cite">${aiPage(i) ? `<a href="${r}${aiPage(i)}">인사기록 보기</a>, ` : ''}<a href="${gr.q(shown(i).slug)}">GenRank.com에서 이 답변 보기</a></p>` : ''}</li>`).join('')}</ul>`
// 지난주의 자기와 이번 주의 자기를 견준 결과
const S = compareSelf(R), old = S.ago[0], steady = S.ago.length > 1 && S.ago.at(-1).pct <= old.pct + 5
const selfBars = !old ? '' : `<ul class="bars">${[...S.ago.map((a, k) => [`${['한', '두', '세'][k]} 주 전의 자기`, a.pct]), ['같은 주의 다른 AI', S.others.pct]].map(([t, n], k, all) => `<li${k === all.length - 1 ? ' class="hi"' : ''}><span>${t}</span><i style="width:${Math.max(1, n / Math.max(...all.map(x => x[1])) * 100)}%"></i><span>${n}%</span></li>`).join('')}</ul>`
const accused = S.rows.filter(x => x.self)   // 이번 주의 AI가 게임 규칙대로 투표했더니 지난주의 자기를 찍은 경우
const selfFact = !old ? '' : `같은 질문을 한 주 뒤에 다시 했더니, 답 ${old.n}개 가운데 ${old.first}개(${old.pct}%)가 첫 이름부터 달라졌어요. 남남인 다른 AI와 갈리는 비율은 ${S.others.pct}%예요.`
const selfLead = !old ? '' : accused.length ? `이번 주의 AI 여섯 사이에 지난주의 자기를 앉히고 투표시켰더니, ${old.n}번 중 ${accused.length}번은 지난주의 자기를 사람으로 찍었어요. 같은 질문인데 답의 ${old.pct}%가 첫 이름부터 바뀌었거든요.` : selfFact
const selfWhy = steady ? `${S.ago.length === 3 ? '세' : '두'} 주 전과 견줘도 ${S.ago.at(-1).pct}%라서, 세월이 지나 바뀐 게 아니라 물을 때마다 흔들린다는 뜻이에요.` : ''
const selfHow = `게임 문제 가운데 지난 답까지 받아 둔 질문 ${S.questions}개에서 셌어요. 답이 조금 갈리는 질문만 문제로 내니, 모든 질문의 평균은 아니에요.`
const say3 = (x, a) => esc(a.map(w => x.words[w]).join(', ')), weekOf = s => { const [, m, d] = s.split('-').map(Number); return `${m}월 ${d}일 주` }
const selfCase = (x, k = -1) => `<li><h3>${looks[x.i] >= 0 ? bust(x.i).replace('<svg ', '<svg class="hd" ').replace('0 -4 90 96', '6 -2 78 78') : ''}<span>${esc(R.models[x.i])}, "${esc(x.text)}"</span></h3><div class="then"><div><b>지난주</b><p>${say3(x, x.old)}</p></div><div><b>이번 주</b><p>${say3(x, x.now)}</p></div></div>${x.self && k < 0 ? `<p class="sub">그래서 이번 주의 ${esc(nun(R.models[x.i]))} 지난주의 자기에게 표를 줬어요.</p>` : ''}<p class="cite">출처: <a href="${gr.q(x.slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${weekOf(x.week)}와 ${weekOf(R.week)}</p></li>`
const flipped = S.rows.filter(x => x.now[0] !== x.old[0]), turned = flipped.filter(x => !x.self), wide = x => x.text.length + say3(x, x.old).length + say3(x, x.now).length
const poster = flipped.filter(x => x.self).sort((a, b) => wide(a) - wide(b))[0] ?? flipped[0]   // 첫 화면에는 짧아서 바로 읽히는 하나
const source = (href, text, when = week) => `<p class="cite">출처: <a href="${href}">${text}</a>, ${when}</p>`

// 한 판의 끝과 벌칙. 첫 화면에서 결과가 어떻게 나오고 그다음 무엇을 하는지 먼저 보여 준다.
const T = sample(R), P = R.prizes ?? {}, map = n => `https://map.naver.com/p/search/${encodeURIComponent(n)}`
const prizeList = Object.entries(PRIZES).filter(([k]) => P[k]).map(([k, t]) => `<li><h3>${t}</h3><p>AI ${P[k].asked}명 중 ${P[k].shops[0].first}명이 <b>${esc(P[k].shops[0].name)}</b>부터 말했어요. 누르면 지도가 열려요.</p><p class="acts">${P[k].shops.slice(0, 3).map(s => `<a class="btn" href="${map(s.name)}" target="_blank" rel="noopener" aria-label="${esc(s.name)} 지도에서 찾기">${esc(s.name)}</a>`).join('')}</p><p class="cite">출처: <a href="${gr.q(P[k].slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${week}</p></li>`).join('')
const ending = !T ? '' : `<section class="band pale" id="ending"><div class="wrap"><h2>한 판은 이렇게 끝나요</h2><p class="lead">"${esc(T.q.text)}"에 AI 여섯이 모두 말한 '${esc(T.left)}'${/[가-힣]$/.test(T.left) && (T.left.at(-1).charCodeAt(0) - 0xac00) % 28 ? '을' : '를'} 나만 빼놓았어요. <b>${T.mine}표를 받고 해고됐어요.</b></p>
<table class="proof"><tr><th scope="row">나</th><td>${esc(T.pick.map(w => T.q.words[w]).join(', '))}</td><td>${T.mine}표, 해고</td></tr>${T.q.a.map((a, i) => { const to = T.votes[i].to; return `<tr><th scope="row">${esc(R.models[i])}</th><td>${esc(a.map(w => T.q.words[w]).join(', '))}</td><td>${to.me ? '나를 의심' : esc(to.name) + ' 의심'}</td></tr>` }).join('')}<tr class="from"><td colspan="3">출처: <a href="${gr.q(T.q.slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${week}</td></tr></table>
<h3 style="margin-top:24px">결과 화면에서 바로 이어서 해요</h3><ol class="how"><li><p><b>단톡방에 넘기기.</b> 내 결과가 적힌 주소를 보내면 친구가 똑같은 문제를 풀어요. 결과가 내기 장부에 쌓이고 꼴찌가 정해져요.</p></li><li><p><b>꼴찌가 커피 사러 가기.</b> ${prizeList ? '저가 커피, 치킨, 편의점 가운데 AI 여섯이 먼저 말한 곳을 골라 지도로 열어요.' : '커피, 치킨, 편의점 간식 가운데 벌칙을 고르고, 살 곳을 지도로 열어요.'}</p></li><li><p><b>내일 다시 출근하기.</b> 밤 12시에 새 방이 열리고, 사흘 버티면 대리, 이레 버티면 부장으로 승진해요. 평일 점심 알림을 캘린더에 넣을 수도 있어요.</p></li></ol><div class="acts"><a class="btn go" href="#board">오늘의 방에서 내기 시작하기</a></div></div></section>`
const prizeBand = prizeList && `<section class="band"><div class="wrap"><h2>벌칙도 AI 여섯이 골라 줘요</h2><ul class="prizes3">${prizeList}</ul></div></section>`

// 이번 주 오늘의 방 편성표: 새 데이터가 들어오는 월요일부터 일요일까지 날짜마다 첫 문제
const plusDays = n => new Date(Date.parse(R.week) + n * 864e5).toISOString().slice(0, 10)
const timetable = !live ? '' : `<ol class="times">${[1, 2, 3, 4, 5, 6, 7].map(plusDays).map(d => { const [, mm, dd] = d.split('-').map(Number), q = today(R, d, T?.q.slug).puzzles[0]; return `<li data-day="${d}"><b>${mm}월 ${dd}일 ${'일월화수목금토'[new Date(d).getUTCDay()]}</b><span>${esc(q?.text ?? '')}</span></li>` }).join('')}</ol>`

const pages = []
// from: 지난 주의 쪽이면 그 주의 자료. 그 주의 문제 파일과 AI 순서로 논다.
function page({ file, title, desc, main, og, play = true, index = true, kind = '', json, from }) {
  const r = '../'.repeat(file.split('/').length - 1)
  pages.push({ file, og, index: index && live, html: `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${head({ site: SITE, file, title, desc, og, index: index && live })}
<link rel="icon" href="${r}icon.svg" type="image/svg+xml"><link rel="preload" href="${r}gugi.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600&display=swap"><link rel="stylesheet" href="${r}style.css${V}"><link rel="stylesheet" href="${r}phone.css${V}">${json ? `<script type="application/ld+json">${JSON.stringify(json).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body data-base="${r}" data-home="${r}index.html" data-rooms="${r}weeks/${from ? from.week : `rooms-${R.week}`}.json${V}" data-v="${V}" data-page="${kind}" data-cast="${from ? from.models.map(lookOf) : looks}"${from ? ` data-lines="${from.week}/"` : ''}${T ? ` data-sample="${T.q.slug}"` : ''}${process.env.BROKER ? ` data-broker="${esc(process.env.BROKER)}"` : ''}>
${from ? `<div class="notice"><p class="wrap">지난 문제예요. ${weekText(from.week)}의 답변으로 놀아요. <a href="${r}index.html">이번 주 문제 하러 가기</a></p></div>` : live ? '' : `<div class="notice"><p class="wrap">미리보기라 문제가 ${R.puzzles.length}개뿐이에요. 답과 설명은 모두 ${week} 실제 AI 답변이에요.</p></div>`}
<a class="skip" href="#main">본문으로 건너뛰기</a>
<header class="wrap top"><a href="${r}index.html"><b>온리미</b></a><nav aria-label="온리미">${old ? `<a href="${r}self.html">지난주의 AI</a>` : ''}<a href="${r}how.html">규칙</a>${play ? '<button id="sound" type="button" hidden>소리 끄기</button>' : ''}</nav></header>
${main(r).replace('<main>', '<main id="main" tabindex="-1">')}
${play ? `<div class="notice" id="slow" role="status" hidden><p class="wrap">게임 파일이 늦게 오고 있어요. 조금만 더 기다려 주세요. 문제와 AI 답은 지금도 볼 수 있어요.</p></div>
<div class="notice" id="broken" role="alert" hidden><p class="wrap">게임 파일을 받지 못했어요. 인터넷을 확인한 뒤 다시 불러와 주세요. <a href="">다시 불러오기</a></p></div>
${live && !from ? `<div class="notice" id="late" data-week="${R.week}" hidden><p class="wrap">새 답변을 아직 받지 못해 ${week}의 문제로 놀고 있어요.</p></div>` : ''}
<noscript><div class="notice nojs"><p class="wrap">자바스크립트가 꺼져 있어 게임은 할 수 없어요. 문제와 AI 답은 그대로 볼 수 있어요.</p></div></noscript>
<script>/* 게임 파일이 4초 안에 안 오면 늦는다고, 받지 못하면 실패했다고 화면 맨 위에 알린다. game.js가 켜지면 opened()를 부른다. */
const tell = e => { e.hidden = false; document.body.prepend(e) }, waiting = setTimeout(() => tell(slow), 4000), opened = () => { clearTimeout(waiting); slow.hidden = true }, failed = () => { opened(); tell(broken) }</script>
` : ''}<footer><div class="wrap"><p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p><p>${from ? weekText(from.week) : week}에 AI 여섯 곳이 실제로 한 답변이에요. 게임에 쓰려고 이름 다섯 개만 추려, 먼저 말한 순서로 놓았어요. 좋은 순서나 인기 순위가 아니에요.</p><p>캐릭터는 답변에서 센 말버릇을 보고 새로 그렸어요. 각 회사와는 관계없어요.</p>${REPO ? `<p><a class="tap" href="${esc(REPO)}">GitHub에서 코드 보기</a></p>` : ''}</div></footer>
${figures.trim()}
${play ? `<script type="module" src="${r}game.js${V}" onerror="failed()"></script>` : ''}</body></html>` })
}
const roomList = (list, r) => `<ul class="rooms">${list.map(p => `<li><a href="${r}q/${p.slug}.html">${esc(p.text)}<span>${esc(cats[p.leaf] ?? cats[p.cat] ?? '')}</span></a></li>`).join('')}</ul>`
const ranks = `<ol class="rank">${board.map(b => `<li><span>${esc(b.name)}</span><div class="bar" style="width:${Math.max(1, b.n / human.n * 100)}%"></div><span>${b.n}번</span></li>`).join('')}</ol>`

page({ ...PAGE.home(),
  json: { '@context': 'https://schema.org', '@type': 'VideoGame', name: '온리미', url: SITE + '/', inLanguage: 'ko', gamePlatform: 'Web', genre: '마피아, 추리', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' },
    ...(film ? { trailer: { '@type': 'VideoObject', name: '온리미 1분 시연 영상', description: '사람이 마피아가 되어 진짜 AI 여섯의 투표에서 살아남는 한 판을 실제 화면으로 보여 줍니다.', thumbnailUrl: SITE + '/demo.jpg', contentUrl: SITE + '/demo.mp4', uploadDate: '2027-01-02T00:00:00+09:00', duration: 'PT69S' } } : {}) },
  main: r => `<main><div class="wrap head"><h1>이번엔 사람이 마피아</h1><p class="lead">AI 여섯이 투표로 사람을 쫓아내요. 딴 AI를 사람으로 몰아서 살아남으세요. AI는 지난주의 자기도 사람으로 찍어요.</p></div>
${lineup(3)}<div class="wrap badge"><label for="who">내 이름표</label><input id="who" type="text" maxlength="8" autocomplete="off" placeholder="이름" aria-describedby="why"><span id="why">사원증과 내기 장부에 적혀요</span></div><div class="wrap called" id="bet" hidden></div><div class="wrap board" id="board" data-auto><p class="meta"><span>오늘의 방, 1 / 5 라운드</span><span>7명 남음</span></p><h2>${esc(R.puzzles[0].text)}</h2><p class="sub">AI 여섯은 이미 답했어요. 먼저 말했을 이름 3개를 순서대로 누르세요. 남들과 너무 다르면 들켜요.</p><div class="words">${R.puzzles[0].words.map(w => `<button type="button">${esc(w)}</button>`).join('')}</div><p class="say" id="status" aria-live="polite"></p></div>
<div class="wrap other"><div class="roster" id="days"><h3>내 출근부</h3><p class="sub">하루 한 판이면 돼요. 매일 밤 12시에 새 문제로 방이 열려요. 연속으로 버티면 정직원에서 주임, 대리, 과장, 부장, 이사, 사장까지 승진하고, 들키면 처음부터예요.</p></div><div class="dare duo"><h3>친구랑 같이 숨기</h3><p class="sub">방 코드 하나로 네 명까지 이어져요. 같이 AI를 속이거나, 친구를 AI들에게 넘기세요.</p><button id="duo" class="go" type="button">친구 방 만들기, 들어가기</button></div><p class="sub">위의 '오늘의 방'은 모두에게 같은 문제가 나와요. AI들의 답은 ${week}에 GenRank.com이 받은 실제 답변이고, 답을 고르면 원문 주소가 함께 열려요.</p><div class="pickers"><button id="free" type="button">다른 방 들어가기</button><label for="n">AI <select id="n">${[6, ...(pastOk ? [12, 24] : [])].map(n => `<option value="${n}"${n === 6 ? ' selected' : ''}>${n}명${n > 6 ? ' (지난주 답까지)' : ''}</option>`).join('')}</select></label>
<label for="cat">주제 <select id="cat"><option value="">전부</option>${live ? rootsOf.filter(g => g.list.length >= 5).map(g => `<option value="${g.key}">${esc(g.name)}</option>`).join('') : ''}</select></label></div>
<div class="week"><span>이번 주 가장 사람 같은 AI</span><b>${esc(human.name)}</b><a class="tap" href="${r}human.html">문제 ${R.puzzles.length}개 중 ${human.each}${human.n}번 사람으로 몰렸어요</a></div></div>
<section class="band"><div class="wrap"><h2>회의에서 이렇게 싸워요</h2><ol class="how"><li><p><b>답 내기.</b> AI가 먼저 말했을 이름 세 개를 골라요. AI 여섯의 답은 GenRank.com이 이번 주에 받아 둔 진짜 답이에요.</p></li><li><p><b>추궁받기.</b> AI끼리도 누가 어떤 AI인지 몰라요. 번호와 답만 보고, 혼자 튀는 쪽을 사람으로 의심해 따져요. 진짜 AI가 했던 설명으로 둘러대세요.</p></li><li><p><b>몰아가기.</b> 죄 없는 AI의 수상한 답을 대놓고, 또는 익명으로 찔러 표를 떠넘겨요. 편드는 AI도 있고 발끈하는 AI도 있어요.</p></li><li><p><b>투표.</b> 표를 가장 많이 받은 쪽이 쫓겨나요. 내가 아니면 죄 없는 진짜 AI가 해고돼요.</p></li><li><p><b>보충.</b> 3라운드에는 인원이 너무 빠져서 AI를 한 명 더 불러요. 지난주의 AI인데 다른 AI들은 몰라서 속으로 '설마 사람인가?' 해요. 다섯 라운드를 버티면 사원증, 들키면 해고 통지서가 나와요.</p></li></ol>${film ? `<video controls playsinline preload="none" poster="${r}demo.jpg"><source src="${r}demo.mp4" type="video/mp4"></video><p class="cite">실제로 한 판을 찍은 1분 영상이에요. 목소리는 AI로 만들었어요.</p>` : ''}</div></section>
${ending}
${old ? `<section class="band"><div class="wrap"><h2>AI가 지난주의 자기를 사람으로 찍었어요</h2><p class="lead">${selfLead}</p>${poster ? `<ul class="cases">${selfCase(poster)}</ul>` : ''}<h3 style="margin-top:24px">일주일 만에 첫 이름이 바뀐 비율</h3>${selfBars}<p class="sub">${selfWhy} 게임 3라운드에 보충으로 오는 지난주의 AI는 이 답을 그대로 들고 와요.</p><p class="cite"><a class="tap" href="${r}self.html">${accused.length ? `지난주의 자기를 찍은 ${accused.length}번을` : `바뀐 답 ${flipped.length}개를`} GenRank.com 원문과 함께 보기</a></p></div></section>` : ''}
${timetable ? `<section class="band pale"><div class="wrap"><h2>이번 주 오늘의 방</h2><p class="sub">날마다 첫 문제예요. 밤 12시에 다음 방이 열리고, 이번 주에는 같은 문제가 다시 나오지 않아요. 월요일에는 새 주의 답변으로 문제를 통째로 바꿔요.</p>${timetable}</div></section>` : ''}
${prizeBand}
<section class="band pale"><div class="wrap"><h2>이번 주 가장 사람 같은 AI는 ${esc(copula(human.name))}</h2><p class="sub">문제 ${R.puzzles.length}개에서 AI 여섯끼리만 서로 지목하게 했더니, ${esc(iga(human.name))} ${human.each}${human.n}번 사람으로 몰려 쫓겨났어요.</p>${ranks}${trend}<h3 style="margin-top:24px">이런 답 때문에 몰렸어요</h3><ul class="rooms why">${proof(topProof, r)}</ul><p class="cite"><a class="tap" href="${r}human.html">문제 ${R.puzzles.length}개의 결과 모두 보기</a></p></div></section>
<section class="band"><div class="wrap"><h2>같이 일할 AI 여섯</h2><p class="sub">직급은 농담이지만 말버릇은 진짜예요. ${week}에 받은 답변 ${some(F?.answers ?? 0)}개에서 셌고, 회의에서도 이 말투로 따져요.</p>${cast(r)}</div></section>
<section class="band"><div class="wrap"><h2>이번 주 문제</h2>${roomList(R.puzzles.slice(0, 12), r)}${paged.length ? `<p class="cite">주제별로 보기: ${rootsOf.filter(g => paged.includes(g)).map(g => `<a href="${r}c/${g.key}.html">${esc(g.name)}</a>`).join(', ')}</p>` : ''}</div></section>
<section class="band pale"><div class="wrap"><h2>안 될 때는</h2><ul class="help"><li><b>느려요</b><p>"문제를 가져오고 있어요", 5초가 넘으면 "인터넷이 느린가 봐요"가 나와요. 기다리면 이어져요.</p></li><li><b>오류가 나요</b><p>"인터넷이 끊겨 있어요", "문제를 가져오지 못했어요"처럼 까닭이 나와요. 옆의 '다시 가져오기'를 누르세요.</p></li><li><b>고른 주제에 문제가 없어요</b><p>"이 조건에 맞는 문제가 이번 주에는 없어요"가 나오면 '전체 문제로 하기'를 누르세요.</p></li><li><b>친구가 멈췄어요</b><p>"친구 화면이 조용해요"가 뜨면 1분까지 기다려요. 그래도 안 오면 컴퓨터가 대신 하거나 판을 멈춰요.</p></li><li><b>친구가 못 들어와요</b><p>방을 만든 폰에서 온리미 화면을 열어 두세요. 다른 앱에 다녀와도 같은 코드로 다시 이어져요.</p></li><li><b>지난주 날짜가 보여요</b><p>새 주의 답변을 받지 못하면 지난 문제로 이어 가고, 화면 맨 위에 그렇다고 알려요.</p></li></ul></div></section></main>` })

if (old) page({ file: 'self.html', title: 'AI가 지난주의 자기를 사람으로 찍었어요, 온리미', desc: selfLead, og: { name: 'self', text: '지난주의 나를 사람으로 찍었다', me: 9 }, play: false,
  main: r => `<main><div class="wrap head"><h1>AI가 지난주의 자기를 사람으로 찍었어요</h1><p class="lead">${selfLead}</p><p class="sub">찍는 규칙은 게임과 같아요. 자기 답과도, 남들 답과도 가장 동떨어진 답에 한 표를 줘요.</p></div>
${accused.length ? `<section class="band"><div class="wrap"><h2>지난주의 자기를 찍은 ${accused.length}번</h2><ul class="cases">${accused.map(selfCase).join('')}</ul></div></section>` : ''}
<section class="band"><div class="wrap"><h2>일주일 만에 말이 바뀐 비율</h2><p class="lead">${selfFact}</p>${selfBars}<p class="sub">첫 이름이 달랐던 비율이에요. ${selfWhy}</p><p class="sub">${selfHow}</p><p class="cite">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${S.ago.map((_, k) => weekOf(R.puzzles.find(p => p.past).past[k].week)).reverse().join(', ')}, ${weekOf(R.week)}</p></div></section>
<section class="band pale"><div class="wrap"><h2>누가 가장 자주 바뀌었나</h2><ul class="bars">${S.per.map((q, i) => ({ ...q, i })).sort((a, b) => b.pct - a.pct).map((q, k, all) => `<li${k ? '' : ' class="hi"'}><span>${aiPage(q.i) ? `<a href="${r}${aiPage(q.i)}">${esc(R.models[q.i])}</a>` : esc(R.models[q.i])}</span><i style="width:${Math.max(1, q.pct / (all[0].pct || 1) * 100)}%"></i><span>${q.pct}%</span></li>`).join('')}</ul><p class="sub">질문마다 한 번씩 견준 숫자라 AI마다 ${Math.min(...S.per.map(q => q.n))}~${Math.max(...S.per.map(q => q.n))}번이에요. 몇 %포인트 차이는 크게 볼 것이 아니에요. 세 이름과 순서까지 똑같았던 답은 ${S.same}%였어요.</p></div></section>
<section class="band"><div class="wrap"><h2>첫 이름이 바뀐 답 ${flipped.length}개</h2><p class="sub">위에 나온 답은 빼고 적었어요.</p><ul class="cases">${turned.slice(0, 6).map(selfCase).join('')}</ul>${turned.length > 6 ? `<details><summary>나머지 ${turned.length - 6}개 보기</summary><ul class="cases">${turned.slice(6).map(selfCase).join('')}</ul></details>` : ''}</div></section>
<div class="wrap board"><p>게임 3라운드에는 이 답을 든 지난주의 AI가 보충으로 들어와요. 다른 AI들은 그게 누군지 몰라요.</p><div class="acts"><a class="btn go" href="${r}index.html">만나러 가기</a></div></div></main>` })

// AI마다 인사기록 한 쪽
const order = (v, i, f) => v.filter(x => f === Math.min ? x < v[i] : x > v[i]).length + 1
R.models.forEach((name, i) => {
  if (!aiPage(i) || !F?.habits) return
  const C = CAST[looks[i]], H = F.habits, lines = [['되묻는 답', `${H.ask[i]}%`, H.ask], ['이모지가 있는 답', `${H.emoji[i]}%`, H.emoji], ['표가 있는 답', `${H.table[i]}%`, H.table], ['답 하나의 길이', `평균 ${some(H.length[i])}자`, H.length], ['첫 문장의 길이', `평균 ${H.opening[i]}자`, H.opening], ["'~요'로 끝나는 말이 있는 답", `${F.yo[i]}%`, F.yo], ['아무도 안 꺼낸 이름부터 말한 답', `${pct(F.alone[i], F.full)}%`, F.alone]]
  const hers = board.find(b => b.i === i), q = S.per[i], mine = flipped.filter(x => x.i === i), ex = shown(i)
  page({ ...PAGE.ai({ slug: C.slug, name, role: C.role, habit: habit(F, R.models, i), all: R.puzzles.length, caught: hers.n }), play: false,
    main: r => `<main><div class="wrap head"><h1>${esc(name)}<br>${esc(C.role)}</h1></div><div class="wrap board" style="padding-top:0"><div class="file">${bust(i)}<div><p class="lead" style="margin-top:0">${esc(habit(F, R.models, i))}</p>${ex ? `<p class="said1">"${esc(ex.quote)}"</p><p class="cite">"${esc(ex.text)}"에 실제로 한 답이에요. <a href="${gr.q(ex.slug)}">GenRank.com에서 이 질문의 AI 답변 보기</a>, ${week}</p>` : ''}</div></div>
<h2 style="margin-top:48px">말버릇</h2><table>${lines.map(([t, v, all]) => `<tr><th scope="row">${t}</th><td>${v}</td><td>여섯 중 ${order(all, i)}번째</td></tr>`).join('')}</table><p class="cite">${week} 답변 ${some(F.answers)}개에서 셌어요. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>
${q?.n ? `<h2 style="margin-top:48px">지난주의 자기와 견주면</h2><p>질문 ${q.n}개 중 ${q.first}개(${q.pct}%)에서 첫 이름이 달라졌어요.${q.out ? ` 지난주의 ${esc(name)}${shut(name) ? '을' : /[가-힣]$/.test(name) ? '를' : '를'} 이번 주의 여섯 사이에 세우면 ${q.out}번은 사람으로 몰려 쫓겨나요.` : ''}</p>${mine.length ? `<ul class="cases">${mine.slice(0, 3).map(selfCase).join('')}</ul>` : ''}<p class="cite"><a class="tap" href="${r}self.html">여섯 AI 모두 견줘 보기</a></p>` : ''}
<h2 style="margin-top:48px">사람으로 몰린 기록 ${hers.n}번</h2><p class="sub">AI 여섯끼리만 세워 두고 서로 사람을 찾게 한 결과예요.</p><ul class="rooms why">${proof(R.puzzles.filter(p => p.odd === i).slice(0, 4), r)}</ul>
<p class="cite">다른 인사기록: ${R.models.map((n, k) => k !== i && aiPage(k) ? `<a href="${r}${aiPage(k)}">${esc(n)}</a>` : '').filter(Boolean).join(', ')}</p><div class="acts"><a class="btn go" href="${r}index.html">이 AI 사이에 숨기</a></div></div></main>` })
})

const hist = board.filter(b => b.n)
page({ file: 'human.html', title: `이번 주 가장 사람 같은 AI, ${human.name}`, desc: `AI 여섯이 서로 사람을 찾게 했더니 문제 ${R.puzzles.length}개 가운데 ${human.each}${human.n}개에서 ${iga(human.name)} 사람으로 몰렸어요.`, og: { name: 'human', text: `이번 주 가장 사람 같은 AI는 ${human.name}`, me: 2 }, play: false,
  main: r => `<main><div class="wrap head"><h1>이번 주 가장 사람 같은 AI는<br>${esc(copula(human.name))}</h1><div class="crown">${tops.map(t => bust(t.i, 'h')).join('')}</div><p class="lead">사람 없이 AI 여섯만 세워 두고 "누가 사람이야?"라고 물었어요. 문제 ${R.puzzles.length}개 가운데 ${human.each}${human.n}개(${share}%)에서 ${esc(iga(human.name))} 지목당했어요.</p>${ranks}${trend}<p class="sub">근거가 된 문제 ${R.puzzles.length}개와 원문 링크는 아래에 모두 있어요. ${week}의 답변이에요.</p><p class="sub">남들과 다르게 답했다는 뜻이지, 틀렸거나 더 똑똑하다는 뜻은 아니에요. 매주 새 답변으로 다시 세요.</p></div>
${F?.full ? `<section class="band pale"><div class="wrap"><h2>답변 ${some(F.answers)}개를 세어 봤더니</h2>${factList}<p class="sub">여섯 AI가 모두 이름을 말한 질문 ${F.full}개에서 센 숫자예요. 같은 이름인지는 GenRank.com이 붙인 이름으로 비교했어요.</p>${F.lone?.length ? `<h3 style="margin-top:24px">혼자 딴소리한 AI</h3>${loneList(F.lone)}` : ''}</div></section>` : ''}
${hist.map(b => `<section class="band"><div class="wrap"><h2>${esc(iga(b.name))} 몰린 문제 ${b.n}개</h2><ul class="rooms why">${proof(R.puzzles.filter(p => p.odd === b.i).slice(0, 5), r)}</ul>${b.n > 5 ? `<details><summary>나머지 ${b.n - 5}개 보기</summary><ul class="rooms why">${proof(R.puzzles.filter(p => p.odd === b.i).slice(5), r)}</ul></details>` : ''}</div></section>`).join('')}<div class="wrap board"><a class="btn go" href="${r}index.html">나도 숨어 보기</a></div></main>` })

for (const p of [...R.puzzles, ...gone]) {
  const from = p.from, models = (from ?? R).models, odd = models[p.odd]
  page({ ...PAGE.question(p), from,
    main: r => `<main><div class="wrap head"><h1>${esc(p.text)}</h1><p class="lead">AI 여섯이 ${esc(p.words.join(', '))} 가운데 먼저 말한 순서가 서로 달라요. 이 사이에 숨을 수 있을까요?</p></div>
${lineup(p.slug.length % 7)}<div class="wrap board" id="board"><div class="acts" style="margin-top:0"><button class="go" type="button" data-play="${esc(p.slug)}">이 문제로 숨기</button></div><p class="say" id="status" aria-live="polite"></p>${source(gr.q(p.slug), 'GenRank.com에서 이 질문의 AI 답변 보기', from && weekText(from.week))}
<details><summary>AI들의 답 먼저 보기 (정답이 나와요)</summary><p>AI끼리 지목하면 <b>${esc(odd)}</b>${shut(odd) ? '이' : '가'} 쫓겨나요. ${esc(reason(p))}</p><table>${p.a.map((a, i) => `<tr><th scope="row">${esc(models[i])}</th><td>${esc(a.map(w => p.words[w]).join(', '))}${p.lines?.[i]?.[0] ? `<br><small>"${esc(p.lines[i][0])}"</small>` : ''}</td></tr>`).join('')}</table></details>
${p.leaf && paged.some(g => g.key === p.leaf) ? `<p class="cite"><a href="${r}c/${p.leaf}.html">${esc(cats[p.leaf])} 문제 더 보기</a></p>` : ''}</div></main>` })
}
for (const g of paged) page({ ...PAGE.category(g),
  main: r => `<main><div class="wrap head"><h1>${esc(g.name)}</h1><p class="lead">${g.list.length ? `이번 주에 AI들의 답이 갈린 문제가 ${g.list.length}개 있어요.` : '이번 주에는 AI들의 답이 갈린 문제가 없어요. 지난 문제로 놀 수 있어요.'}</p></div>${lineup(5)}<div class="wrap board" id="board"><div class="acts" style="margin-top:0">${g.list.length ? `<button class="go" type="button" data-cat="${g.key}">이 주제로 숨기</button>` : `<a class="btn go" href="${r}index.html">이번 주 문제로 숨기</a>`}</div><p class="say" id="status" aria-live="polite"></p>${g.list.length ? roomList(g.list.slice(0, 40), r) : ''}${g.past.length ? `<h2 style="margin-top:24px">지난 문제</h2>${roomList(g.past.slice(0, 40), r)}` : ''}${source(gr.c(g.key), 'GenRank.com에서 이 카테고리 순위 보기')}</div></main>` })
page({ file: 'friend.html', index: false, kind: 'friend', title: '친구가 진짜 AI들 사이에 숨었어요', desc: 'AI 여섯과 사람 한 명의 답을 보고, 몇 번이 친구인지 찾아보세요.', og: { name: 'friend', text: '이 중에 네 친구가 숨어 있다. 몇 번일까?', me: 9 },
  main: r => `<main><div class="wrap head"><h1>몇 번이 친구일까요?</h1></div>${lineup(-1)}<div class="wrap board" id="board"><p class="say" id="status" aria-live="polite"></p><p class="sub">친구가 보낸 주소로 열면 문제가 나와요.</p><div class="acts"><a class="btn go" href="${r}index.html">나도 숨어 보기</a></div></div></main>` })
page({ file: 'how.html', title: '온리미 규칙', desc: '사람이 마피아인 게임의 규칙. AI 여섯이 누구를 의심하고, 어떻게 몰아가고, 어떻게 투표하는지.', og: { name: 'how', text: '사람이 마피아일 때의 규칙', me: 0 }, play: false,
  main: r => `<main><div class="wrap head"><h1>규칙</h1><p class="lead">다섯 라운드 동안 매번 가장 사람 같은 참가자가 쫓겨나요. 끝까지 남으면 사원증이, 들키면 해고 통지서가 나와요.</p></div><div class="wrap board"><h2>AI는 이렇게 의심해요</h2><ol class="how"><li><p>상대는 실제 AI의 답이에요. 새로 지어내지 않고, GenRank.com이 이번 주에 받아 둔 답변에서 이름 다섯 개의 순서만 가져와요.</p></li><li><p>AI도 누가 사람인지 증거는 없어요. 그래서 자기 답과도, 다른 모두의 답과도 가장 동떨어진 참가자에게 한 표를 던져요. 틀린 의심이라 진짜 AI도 자주 쫓겨나니, 그걸 이용하세요. 표를 많이 받은 쪽이 나가고, 동점이면 전체와 더 다른 쪽이 나가요. 여러 명이 나가는 큰 방에서는 한두 표는 세지 않아요.</p></li><li><p>왜 말했냐, 왜 그 등수로 찍었냐, 왜 빼놨냐고 따질 수 있어요. 말한 걸 따지면 그 이름을 뺀 AI가, 등수를 따지면 다른 등수로 찍은 AI가, 빼놓은 걸 따지면 그 이름을 말한 AI가 편들어요. 상대와 똑같이 한 AI는 발끈해서 당신을 의심해요. 당신도 똑같이 답해 놓고 따지면 편들던 AI까지 돌아서요. 회의에서 한마디도 안 한 참가자에게는 왜 말이 없냐고 찌를 수 있어요.</p></li><li><p>대놓고 따지는 대신 사내 익명 게시판에 글을 써도 돼요. 누가 썼는지 모르니 발끈하는 AI가 없는 대신 효과가 절반이고, 회의에서는 가만히 있은 것으로 보여요.</p></li></ol>
<h2 style="margin-top:48px">회의에서 누가 하는 말인가요?</h2><p>테두리가 있는 말풍선은 GenRank.com이 받아 둔 AI 답변에서 그대로 옮긴 문장이에요. "왜 그것부터 말했어?" 같은 나머지 대사는 답의 순서를 비교해 게임이 만든 말이에요. 말투는 그 AI가 이번 주 답변에서 보인 말버릇을 따라 했어요.</p><p class="sub">추궁받으면 이름을 가린 설명 두 개가 나와요. 맞는 설명을 대면 진짜 AI와 똑같이 말한 셈이라 의심하던 AI의 절반은 반드시 돌아서고, 다른 이름의 설명을 대거나 20초 안에 말하지 못하면 커져요. 같은 이름을 말한 참가자에게 떠넘길 수도 있어요.</p>
<h2 style="margin-top:48px">친구랑 같이 하기</h2><p>방을 만들면 숫자 다섯 개짜리 코드가 나와요. 친구가 그 코드를 넣으면 AI 여섯 사이에 네 명까지 함께 숨어요. 둘이면 한 명씩 돌아가며 누군가를 몰아가고, 셋부터는 동시에 골라 차례로 열어요. 투표는 동시에 해요. 친구를 찔러도 돼요. 익명 게시판에는 AI도 매 라운드 글을 하나씩 써서, 나를 저격한 글이 친구 글인지 AI 글인지는 판이 끝나야 알 수 있어요. 한 명이 들키면 거기서 끝나고 그 사람이 커피를 사요. 다섯 라운드를 모두 버티면 공동 승리예요. 판 중간에 나간 친구의 자리는 컴퓨터가 대신해요.</p><p class="sub">게임 서버는 없어요. 코드로 서로를 찾을 때 PeerJS의 공개 서버를 쓰고, 이어지면 기기끼리 바로 주고받아요. 한 명은 와이파이, 한 명은 휴대폰 데이터라 바로 못 이어질 때는 공개 중계 서버(shiftr.io, EMQX)를 거치는데, 내용은 방마다 새로 만든 열쇠로 잠가서 보내요. 잠깐 다른 앱에 다녀와도 1분 안에 돌아오면 하던 판이 이어져요. 우리는 이름과 대화를 저장하지 않아요.</p>
<h2 style="margin-top:48px">단톡방 내기</h2><p>'오늘의 방'은 모두에게 같은 문제가 나와요. 판이 끝나고 '단톡방에 넘기기'를 누르면 내 결과가 적힌 주소가 나가요. 친구가 그 주소로 들어와 판을 끝내면 장부에 이름이 쌓이고, 가장 먼저 들킨 사람이 꼴찌예요. 같은 라운드에서 들켰으면 표를 더 많이 받은 쪽이 꼴찌예요.</p><p class="sub">장부는 서버가 아니라 주소에 적혀요. 이름과 라운드, 받은 표만 들어가고 하루가 지나면 닫혀요. 둘이 동시에 넘겨 주소가 갈라져도 두 주소를 모두 열면 합쳐져요.</p><h2 style="margin-top:48px">지난주의 AI</h2><p>${accused.length ? `게임 규칙대로 투표시켜 보니 ${old.n}번 중 ${accused.length}번은 AI가 지난주의 자기를 사람으로 찍었어요. ` : ''}3라운드가 되면 인원이 모자라서 AI를 한 명 더 불러요. 지난주의 AI예요. 같은 질문에 지난주에 실제로 했던 답을 그대로 들고 와요. AI들은 서로 누가 누군지 모르니, 이번 주의 자기도 답이 다르면 속으로 사람이라고 의심해요.${old ? ` <a href="${r}self.html">같은 질문을 다시 했을 때 답이 얼마나 바뀌는지</a> 세어 봤어요.` : ''}</p><h2 style="margin-top:48px">방 크기</h2><p>AI는 6명, 12명, 24명 가운데 고를 수 있어요. 여섯이 넘으면 같은 AI의 지난 3주 답이 다른 참가자로 들어와요.</p><p class="cite">데이터 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${week}</p><p class="cite">글꼴: <a href="${r}licenses/OFL-Gugi.txt">Gugi</a>, <a href="${r}licenses/OFL-IBMPlexSansKR.txt">IBM Plex Sans KR</a> (SIL Open Font License). 친구 방 연결: <a href="${r}licenses/PEERJS-LICENSE.txt">PeerJS</a> (MIT)</p><div class="acts"><a class="btn go" href="${r}index.html">숨으러 가기</a></div></div></main>` })
page({ file: '404.html', index: false, play: false, title: '없는 페이지예요', desc: '지난주 문제였을 수 있어요.', og: { name: 'index' }, main: () => `<main><div class="wrap head"><h1>여긴 아무도 없어요</h1><p class="lead">지난주 문제였을 수 있어요. <a href="${SITE}/">이번 주 방으로 가기</a></p></div></main>` })

await rm(out, { recursive: true, force: true })
for (const f of ['og', 'weeks', 'lines']) await mkdir(path.join(out, f), { recursive: true })
for (const p of pages) { const f = path.join(out, p.file); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, p.html); if (p.og.text) await writeFile(path.join(out, 'og', p.og.name + '.png'), card(p.og.text, p.og.me)) }
for (const f of [...CODE, 'gugi.woff2', 'icon.svg']) await cp(path.join(root, 'src', f), path.join(out, path.basename(f)))
for (const f of CODE.filter(f => /^\w+\.js$/.test(f))) await writeFile(path.join(out, f), (await readFile(path.join(root, 'src', f), 'utf8')).replace(/(from '\.\/\w+\.js)'/g, `$1${V}'`))   // 불러오는 파일마다 같은 표시
for (const [from, to] of [['fonts/OFL-Gugi.txt', 'OFL-Gugi.txt'], ['fonts/OFL-IBMPlexSansKR.txt', 'OFL-IBMPlexSansKR.txt'], ['PEERJS-LICENSE.txt', 'PEERJS-LICENSE.txt']]) await cp(path.join(root, 'assets', from), path.join(out, 'licenses', to))   // 글꼴과 연결 도구를 나눠 줄 때는 라이선스 글도 함께 둔다
await writeFile(path.join(out, 'weeks', `rooms-${R.week}.json`), JSON.stringify({ week: R.week, models: R.models, ...(old ? { self: { q: S.questions, ago: old.pct } } : {}), prizes: P, puzzles: R.puzzles.map(({ lines, about, odd, ...p }) => p) }))
for (const p of R.puzzles) if (p.lines) await writeFile(path.join(out, 'lines', p.slug + '.json'), JSON.stringify({ own: p.lines, about: p.about }))
for (const f of await readdir(path.join(dir, 'weeks')).catch(() => [])) {   // 지난 문제. 설명은 문제마다 따로 두어, 여는 문제 것만 받게 한다.
  const w = JSON.parse(await readFile(path.join(dir, 'weeks', f), 'utf8')), at = path.join(out, 'lines', w.week)
  await writeFile(path.join(out, 'weeks', f), JSON.stringify({ ...w, cats: undefined, puzzles: w.puzzles.map(({ lines, about, ...p }) => p) }))
  if (w.puzzles.some(p => p.lines)) await mkdir(at, { recursive: true })
  for (const p of w.puzzles) if (p.lines) await writeFile(path.join(at, p.slug + '.json'), JSON.stringify({ own: p.lines, about: p.about }))
}
if (film) for (const f of ['demo.mp4', 'demo.jpg']) await cp(path.join(root, 'assets', f), path.join(out, f))
await writeFile(path.join(out, '.nojekyll'), '')
await writeFile(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
await writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.filter(p => p.index).map(p => `<url><loc>${SITE}/${p.file === 'index.html' ? '' : p.file}</loc><lastmod>${R.week}</lastmod></url>`).join('')}</urlset>`)
console.log(`dist/에 ${pages.length}쪽, 문제 ${R.puzzles.length}개를 만들었어요.${live ? '' : ' 미리보기 데이터라 검색에 잡히지 않게 해 뒀어요.'}`)
