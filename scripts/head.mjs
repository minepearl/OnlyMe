// 쪽마다 다른 제목, 설명(meta description), 공유 그림(og:image).
// build.mjs가 만드는 모든 쪽이 PAGE에서 글을 받고 head()로 <head>를 만든다. 공유 그림은 lib/card.mjs가 쪽마다 하나씩 그린다.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// og: name은 그림 파일 이름(og/이름.png), text는 그림에 적는 글, me는 그림에서 상자를 쓴 자리
export const PAGE = {
  home: () => ({ file: 'index.html', title: '온리미: 사람이 마피아, 진짜 AI 여섯이 시민인 게임', og: { name: 'index', text: '이번엔 사람이 마피아' },
    desc: 'AI 여섯이 투표로 사람을 쫓아내요. 딴 AI를 사람으로 몰아서 살아남으세요. 답과 말투는 ChatGPT, Claude, Gemini가 이번 주에 실제로 한 답변이에요.' }),
  // 질문마다: q/gaming-pc-best-general.html
  question: q => ({ file: `q/${q.slug}.html`, title: `${q.text} AI 여섯의 답, 그리고 사람으로 몰린 AI`, og: { name: 'q-' + q.slug, text: q.text, me: q.slug.length % 7 },
    desc: `"${q.text}"에 AI들이 ${q.words.join(', ')} 가운데 무엇을 먼저 말했을까요? AI들 사이에 숨어서 맞혀 보세요.` }),
  // 카테고리마다: c/animals-dogs.html
  category: g => ({ file: `c/${g.key}.html`, title: `${g.name} 문제로 하는 온리미`, og: { name: 'c-' + g.key, text: `${g.name}, AI처럼 답할 수 있을까?`, me: 5 },
    desc: `${g.name} 질문 ${g.list.length + g.past.length}개. AI 여섯이 서로 다르게 답한 문제만 모았어요. 그 사이에 숨어 보세요.` }),
  // AI 브랜드마다: ai/claude.html
  ai: a => ({ file: `ai/${a.slug}.html`, title: `${a.name} 인사기록: ${a.role}`, og: { name: 'ai-' + a.slug, text: `${a.name} 인사기록, ${a.role}`, me: 9 },
    desc: `${a.habit} 이번 주 문제 ${a.all}개 중 ${a.caught}번 사람으로 몰렸어요.` })
}

export function head({ site, file, title, desc, og, index = true }) {
  const url = `${site}/${file === 'index.html' ? '' : file}`, image = `${site}/og/${og.name}.png`
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${index ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="온리미">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`
}
