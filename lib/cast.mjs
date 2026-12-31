// 여섯 AI 캐릭터. 회사 로고나 마스코트가 아니라, 이번 주 답변에서 센 말버릇으로 성격을 정해 새로 그렸다.
// 좌표는 180×300이고, 화면에서는 반으로 줄여 다른 그림(상자 쓴 사람, 번호판)과 크기를 맞춘다.
const INK = '#17151c', SKIN = '#ffe6d6', SHADE = '#f7c3ab', BLUSH = '#ff8d84'
const P = (d, fill, sw = 4, more = '') => `<path d="${d}" fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"` : ''}${more}/>`
const L = (d, sw = 3, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
const both = s => s + `<g transform="matrix(-1 0 0 1 180 0)">${s}</g>`

const FACE = P('M47 74 C46 100 55 116 75 127 Q90 135 105 127 C125 116 134 100 133 74 C130 40 50 40 47 74Z', SKIN)
const body = neck => P('M90 138 C62 139 43 147 37 172 L20 238 L40 252 L44 304 H136 L140 252 L160 238 L143 172 C137 147 118 139 90 138Z', INK, 0) +
  L('M52 184 L42 236 M128 184 L138 236', 2.5, '#4a4356') + P('M66 141 L90 200 L114 141 Q90 134 66 141Z', '#fff', 0) + P('M79 118 V142 Q90 154 101 142 V118Z', SKIN, 3.5) + P('M80 128 Q90 138 100 128 V134 Q90 143 80 134Z', SHADE, 0) +
  P('M66 141 L78 139 L88 156 L74 166Z M114 141 L102 139 L92 156 L106 166Z', '#fff', 3) + neck + L('M64 142 L84 204 M116 142 L96 204', 3, '#4a4356')

// 눈: 위 속눈썹이 두껍고, 눈동자는 위가 어둡고 아래가 밝다.
const eye = (x, side, { iris, light, look = 0, half = 0, big = 1, shine = '' }) => `<g transform="translate(${x} 94) scale(${side * big} ${big})">` +
  P('M-12 -5 C-12 -16 11 -17 12 -4 C13 8 7 15 0 15 C-8 15 -12 7 -12 -5Z', '#fff', 0) +
  `<g transform="translate(${look * side} 0)">` + P('M-9 -3 C-9 -14 9 -14 9 -3 C9 9 5 14.5 0 14.5 C-5 14.5 -9 9 -9 -3Z', iris, 0) + P('M-7 5 C-4 1 4 1 7 5 C6 11 3 13.5 0 13.5 C-3 13.5 -6 11 -7 5Z', light, 0) + `<ellipse cy="0" rx="4" ry="6" fill="${INK}"/></g>` +
  `<g transform="scale(${side} 1) translate(${look} 0)"><circle cx="-3.6" cy="-5" r="3.6" fill="#fff"/><circle cx="4" cy="7" r="1.9" fill="#fff"/>${shine}</g>` +
  (half ? P(`M-14 -16 H14 V${-9 + half} Q0 ${-13 + half} -13 ${-7 + half}Z`, SKIN, 0) : '') +
  P(`M-13 ${-3 + half * .8} C-12 ${-17 + half} 9 ${-19 + half} 14 ${-7 + half} L19 ${-10 + half} C17 ${-4 + half} 15 ${-1 + half} 13 ${1 + half} C11 ${-11 + half} -8 ${-12 + half} -13 ${-3 + half * .8}Z`, INK, 0) + L('M3 16 Q9 14 11 9', 2) + '</g>'
const eyes = o => eye(68, -1, o) + eye(112, 1, o)
const blush = (o = .6) => both(`<ellipse cx="61" cy="112" rx="7.5" ry="4.5" fill="${BLUSH}" opacity="${o}"/>`)
const brows = (d, c) => both(L(d, 3.5, c))
// 쫓겨날 때: 눈을 질끈 감고 운다
const HIT = c => blush(.9) + both(L('M58 86 L76 95 L58 103', 4.5)) + P('M79 117 Q90 109 101 117 Q103 128 90 128 Q77 128 79 117Z', '#7a2230', 3) + P('M84 124 Q90 120 96 124 Q94 127 90 127 Q86 127 84 124Z', '#ff8d84', 0) + both(P('M52 104 q-7 10 -1 14 q8 1 7 -7 q-1 -5 -6 -7Z', '#8fd3ff', 2.5)) + brows('M58 74 Q68 66 78 70', c)

// 눈을 깜빡일 때: 표정은 그대로 두고 눈만 감는다
const BLINK = both(L('M55 97 Q67 106 80 98', 4.5) + L('M55 97 L50 95', 3))
const open = P('M78 114 Q90 119 102 114 Q102 130 90 130 Q78 130 78 114Z', '#8c2a35', 3) + P('M83 126 Q90 121 97 126 Q94 129 90 129 Q86 129 83 126Z', '#ff8d84', 0)
const MAD = open

const some = n => n.toLocaleString('ko-KR')
export const CAST = [
  { // Claude: 조건을 가장 많이 되묻고 '확인하세요'가 입버릇
    name: 'Claude', slug: 'claude', proof: 'ask', role: '되묻는 대리', habit: (F, i, top) => `답의 ${F.habits.ask[i]}%에서 "알려주시면" 하고 조건을 되물어요.${top('ask')}`,
    hair: '#a4593a', dark: '#6d3421', eye: { iris: '#8a4a1c', light: '#f2b25c' },
    back: c => P('M38 80 C26 12 154 12 142 80 C148 108 142 132 126 146 H54 C38 132 32 108 38 80Z', c.hair),
    neck: P('M90 160 L68 150 V174Z M90 160 L112 150 V174Z', '#ff9b7a', 3) + `<circle cx="90" cy="161" r="6" fill="#ff9b7a" stroke="${INK}" stroke-width="3"/>`,
    front: c => P('M133 184 C128 196 130 206 134 214 L142 210 L150 214 C154 204 152 194 147 184Z', c.hair, 3.5) + P('M134 146 C120 152 122 172 134 178 H146 C160 172 160 152 148 146Z', c.hair, 3.5) + L('M129 154 Q138 170 152 158', 3) + P('M130 112 C116 120 118 142 131 149 H146 C160 142 158 122 146 114Z', c.hair, 3.5) + L('M126 122 Q136 140 152 128', 3) + P('M140 181 L126 174 V190Z M140 181 L154 174 V190Z', '#ff9b7a', 3) +
      P('M39 94 C22 0 158 0 141 94 C137 76 130 64 118 56 C114 66 106 73 97 76 C99 67 98 60 94 53 C84 68 66 75 54 77 C48 81 44 86 39 94Z', c.hair) + L('M94 53 C92 42 93 32 97 24', 3, c.dark) + P('M58 40 C68 31 80 28 88 29 C78 33 68 38 60 46Z', '#d58a63', 0) +
      `<g transform="rotate(24 141 70)">${P('M137 46 H145 V84 L141 94 L137 84Z', '#ffd23f', 3)}${L('M137 53 H145', 3)}</g>` +
      `<g transform="rotate(-8 50 174)">${P('M38 160 H62 V184 H38Z', '#ffe36b', 3)}${L('M43 168 H57 M43 175 H52', 2.5)}</g>`,
    over: both(`<circle cx="68" cy="95" r="18.5" fill="#fff" fill-opacity=".14" stroke="#3b2720" stroke-width="3.5"/>`) + L('M86.5 93 Q90 90 93.5 93', 3.5, '#3b2720'),
    brow: 'M56 74 Q66 70 78 65', mouth: L('M81 118 q4.5 -5 9 0 t9 0', 3) },
  { // Gemini: 답 넷 중 셋에 이모지, 답도 가장 길다
    name: 'Gemini', slug: 'gemini', proof: 'emoji', role: '이모지 인턴', habit: (F, i, top) => `답의 ${F.habits.emoji[i]}%에 이모지가 있어요.${top('emoji')} 한 번에 평균 ${some(F.habits.length[i])}자를 말해요.`,
    hair: '#5cbcff', dark: '#2278c8', eye: { iris: '#5b3fd6', light: '#ff9be0', big: 1.12, shine: '<circle cx="4.5" cy="-6" r="1.7" fill="#fff"/>' },
    back: c => both(P('M42 46 C14 34 0 62 3 98 C5 128 14 150 8 178 C22 172 30 160 32 146 C36 156 36 164 34 172 C48 154 52 126 46 100Z', c.hair) + P('M4.5 118 C8 142 13 156 8 178 C22 172 30 160 32 146 C36 156 36 164 34 172 C44 158 48 142 49 126 C40 134 32 124 26 134 C20 124 12 130 4.5 118Z', '#ff8fc2') + L('M18 60 C14 84 22 100 22 116', 3, c.dark)) + P('M42 70 C36 18 144 18 138 70 L134 118 H46Z', c.hair),
    neck: P('M84 158 H98 L101 166 L108 212 L93 222 L84 210 L86 166Z', '#ffd23f', 3),
    front: c => P('M40 94 C22 0 158 0 140 94 C137 82 132 74 127 67 C126 75 122 80 117 83 C116 73 112 66 106 60 C104 71 97 79 88 82 C88 73 86 67 81 60 C77 70 70 78 60 82 C60 77 59 73 57 69 C49 76 45 84 40 94Z', c.hair) + P('M60 38 C72 28 90 25 102 28 C88 31 74 36 64 46Z', '#c4e8ff', 0) + L('M106 60 C105 50 101 42 96 36 M81 60 C81 52 82 46 85 40', 2.5, c.dark) +
      P('M34 34 l5 8 9 1 -6.5 7 2 9 -9 -4 -8.5 4 1.5 -9 -6.5 -7 9 -1Z', '#ffd23f', 3) + P('M146 58 C130 46 134 32 146 39 C158 32 162 46 146 58Z', '#ff7fb0', 3),
    brow: 'M56 66 Q66 58 78 63', mouth: P('M75 112 Q90 117 105 112 Q104 131 90 131 Q76 131 75 112Z', '#8c2a35', 3) + P('M80 127 Q90 119 100 127 Q96 130 90 130 Q84 130 80 127Z', '#ff8d84', 0) + P('M95 114.5 L99 121 L102 113.5Z', '#fff', 0) },
  { // ChatGPT: 가장 짧게, 이름도 가장 적게. 딱 잘라 골라 준다
    name: 'ChatGPT', slug: 'chatgpt', proof: 'length', role: '칼답 팀장', habit: (F, i, top) => `평균 ${some(F.habits.length[i])}자만 말하고 끝내요.${top('length', Math.min)}`,
    hair: '#efeaf6', dark: '#a79dbd', eye: { iris: '#0f7f70', light: '#6fe3c4', half: 4 },
    back: c => P('M40 74 C28 14 152 14 140 74 C148 96 146 116 154 132 C146 132 141 130 138 127 C140 142 146 152 152 158 C138 160 126 154 120 146 H60 C54 154 42 160 28 158 C34 152 40 142 42 127 C39 130 34 132 26 132 C34 116 32 96 40 74Z', c.hair),
    neck: P('M78 132 Q90 142 102 132 V140 Q90 150 78 140Z', INK, 0) + P('M84 158 H96 L99 168 L95 216 L90 224 L85 216 L81 168Z', '#e23b2e', 3),
    front: c => P('M39 99 C20 0 160 -2 141 101 C138 86 134 76 126 68 C126 78 124 84 119 90 C116 76 108 64 96 56 C84 74 66 84 50 86 C52 80 53 76 53 72 C46 80 42 88 39 99Z', c.hair) + P('M96 56 C92 44 82 34 70 32 C80 26 98 28 106 40 C110 48 104 54 96 56Z', '#fff', 0) + L('M96 56 C94 46 88 38 78 33 M126 68 C124 60 120 53 114 47', 2.5, c.dark) + P('M40 98 C38 110 40 120 46 128 C50 118 50 108 48 90Z M140 100 C142 110 140 120 134 128 C130 118 130 108 132 92Z', c.hair, 3.5) +
      P('M118 44 L125 38 L130 45 L143 29 L149 35 L131 58Z', '#1fb89a', 3) + `<circle cx="137" cy="134" r="5" fill="none" stroke="#e9a91c" stroke-width="3.5"/>`,
    brow: 'M56 73 Q66 66 78 72', mouth: L('M80 117 Q92 124 103 113', 3.5) + L('M103 113 l3 -2', 3) },
  { // 구글 AI 개요: 첫 문장이 가장 길다. 결론을 한숨에 다 말하는 정리 담당
    name: '구글 AI 개요', slug: 'google-ai-overview', proof: 'opening', role: '첫마디 긴 부장', habit: (F, i, top) => `첫 문장이 평균 ${F.habits.opening[i]}자예요.${top('opening')} 숨 쉴 틈이 없어요.`,
    hair: '#4259b4', dark: '#1f2d63', eye: { iris: '#2b45c9', light: '#9db8ff', half: 1 },
    back: c => `<circle cx="126" cy="26" r="22" fill="${c.hair}" stroke="${INK}" stroke-width="4"/>` + L('M114 18 Q126 10 138 22 M116 32 Q128 36 140 28', 3, c.dark) + P('M42 74 C32 16 148 16 138 74 L132 122 H48Z', c.hair),
    neck: P('M74 146 Q90 158 106 146 L108 160 Q90 172 72 160Z', '#ff9b7a', 3) + P('M86 164 L96 164 L104 200 L90 208 L80 198Z', '#ff9b7a', 3),
    front: c => P('M40 92 C22 2 158 2 140 92 C137 82 134 74 129 66 C116 72 84 74 64 56 C62 66 54 76 47 80 C45 84 43 88 40 92Z', c.hair) + P('M42 84 C36 104 38 128 44 148 C52 146 56 138 56 128 C52 112 50 98 52 78Z M138 84 C144 104 142 128 136 148 C128 146 124 138 124 128 C128 112 130 98 128 78Z', c.hair, 3.5) + P('M72 36 C84 28 104 28 116 38 C104 35 88 36 76 43Z', '#8ea4f0', 0) + L('M64 56 C62 46 64 38 70 31', 3, c.dark) +
      P('M96 8 H110 V20 H96Z', '#ffd23f', 3) + P('M92 -4 H106 V8 H92Z', '#6fdcae', 3, ' transform="translate(6 2) rotate(6 99 2)"') + P('M112 -2 H126 V8 H112Z', '#ff9b7a', 3, ' transform="rotate(14 119 3)"'),
    brow: 'M57 72 Q67 67 78 70', mouth: L('M82 116 Q90 123 98 116', 3.5) },
  { // 네이버 AI탭: 모든 답이 '~요', 그런데 혼자 딴 이름을 가장 많이 꺼낸다
    name: '네이버 AI탭', slug: 'naver-ai-tab', proof: 'yo', role: '딴소리 신입', habit: (F, i, top) => `답의 ${F.yo[i]}%에 '~요'가 있어요. 그런데 ${Math.round(F.alone[i] / F.full * 100)}%는 아무도 안 꺼낸 이름부터 말해요.`,
    hair: '#86e6bd', dark: '#2f9d74', eye: { iris: '#c8437e', light: '#ffc1d8', look: 2.5, big: 1.06 },
    back: c => P('M40 70 C28 14 152 14 140 70 C156 78 162 96 152 110 C168 122 166 144 152 152 C164 168 156 190 140 190 C130 200 116 196 112 186 H68 C64 196 50 200 40 190 C24 190 16 168 28 152 C14 144 12 122 28 110 C18 96 24 78 40 70Z', c.hair) + both(L('M30 112 Q38 118 44 114 M30 152 Q40 158 48 150', 3, c.dark)),
    neck: P('M90 162 L66 148 Q60 162 68 176Z M90 162 L114 148 Q120 162 112 176Z', '#ff9fc4', 3) + `<circle cx="90" cy="162" r="6.5" fill="#ff9fc4" stroke="${INK}" stroke-width="3"/>`,
    front: c => P('M38 96 C20 2 160 2 142 96 C136 88 134 80 131 73 C126 82 114 84 109 74 C104 84 88 86 82 75 C76 85 62 86 56 74 C50 78 44 86 38 96Z', c.hair) + P('M54 46 C62 34 78 29 92 30 C78 35 66 42 60 52Z', '#d3fbe8', 0) + L('M109 74 C109 64 107 56 102 48 M82 75 C80 66 80 58 82 50', 2.5, c.dark) +
      `<g transform="translate(92 12)">${P('M-16 6 C-18 -12 14 -16 16 2 C24 2 24 14 12 15 H-8 C-14 14 -16 10 -16 6Z', '#ffd23f', 3.5)}${P('M-15 0 L-24 3 L-15 6Z', '#ff8a3d', 2.5)}<circle cx="-7" cy="-1" r="2.2" fill="${INK}"/>${L('M2 6 Q8 11 13 5', 2.5)}</g>`,
    brow: 'M57 68 Q66 62 77 66', mouth: L('M80 115 q5 7 10 0 q5 7 10 0', 3) },
  { // 네이버 AI 브리핑: 답 열 개 중 여덟 개에 표, 되묻는 일은 거의 없다
    name: '네이버 AI 브리핑', slug: 'naver-ai-briefing', proof: 'table', role: '표 정리 과장', habit: (F, i, top) => `답의 ${F.habits.table[i]}%에 표가 있어요.${top('table')} 되묻는 답은 ${F.habits.ask[i]}%뿐이에요.`,
    hair: '#23805d', dark: '#0d3d2b', eye: { iris: '#0c5a44', light: '#53e0ac', half: 5 },
    back: c => P('M38 74 C28 12 152 12 142 74 L152 226 H28Z', c.hair) + both(L('M36 130 L33 224 M46 150 L45 224', 3, c.dark)),
    neck: P('M84 158 H96 L99 168 L97 214 L90 222 L83 214 L81 168Z', '#fff', 3) + L('M81 176 H99 M82 190 H98 M83 204 H97 M90 160 V220', 2),
    front: c => P('M36 84 C24 0 156 0 144 84 L134 79 H46Z', c.hair) + L('M64 78 V66 M80 78 V62 M98 78 V62 M116 78 V66', 2.5, c.dark) + P('M58 44 C70 32 110 32 122 44 C108 38 72 38 58 44Z', '#5cc79b', 0) + P('M38 78 H54 L55 134 H36Z M142 78 H126 L125 134 H144Z', c.hair, 3.5) +
      `<g transform="rotate(-6 48 62)">${P('M30 48 H62 V70 H30Z', '#fff', 3)}${L('M30 55 H62 M30 62.5 H62 M41 48 V70 M51.5 48 V70', 2)}</g>`,
    brow: 'M57 73 L78 74', mouth: L('M83 118 H97', 3.5) }
]
const face = (c, mood) => mood === 'h' ? HIT(c.dark) : blush() + (mood === 'b' ? BLINK : eyes(c.eye)) + L('M89 106 l2 2', 2.5, '#c9836a') + (mood === 'm' ? MAD : c.mouth)
const madBrow = 'M56 69 L79 78'
const figure = (c, i, mood) => `<g id="c${i}${mood}"><g transform="scale(.5)"><use href="#k${i}"/>${face(c, mood)}${mood === 'm' || mood === 'h' ? '' : brows(c.brow, c.dark)}<use href="#f${i}"/>${c.over && mood !== 'h' ? c.over : ''}${mood === 'm' ? brows(madBrow, INK) : ''}</g></g>`
// k: 뒷머리와 몸, f: 앞머리. 표정 넷(보통, b 깜빡일 때, m 따질 때, h 쫓겨날 때)이 함께 쓴다.
export const castDefs = CAST.map((c, i) => `<g id="k${i}">${c.back(c)}${body(c.neck)}${FACE}</g><g id="f${i}">${c.front(c)}</g>` + ['', 'm', 'h', 'b'].map(m => figure(c, i, m)).join('')).join('\n') +
  `\n<g id="hold"><rect x="17" y="102" width="56" height="34" fill="#fff" stroke="${INK}" stroke-width="3" class="plate"/>${[15, 75].map(x => `<ellipse cx="${x}" cy="119" rx="5.5" ry="7" fill="${SKIN}" stroke="${INK}" stroke-width="2.2"/>`).join('')}</g>`

export const lookOf = name => CAST.findIndex(c => c.name === name)   // 모르는 AI가 들어오면 -1, 로봇으로 나온다
// 말버릇 한 줄. '여섯 중 가장'은 이번 주에도 정말 그럴 때만 붙인다.
export const habit = (F, models, i) => { const c = CAST[lookOf(models[i])]; return c && F?.habits ? c.habit(F, i, (k, f = Math.max) => F.habits[k][i] === f(...F.habits[k]) ? ' 여섯 중 가장 ' + { ask: '많이요.', emoji: '많아요.', length: '짧아요.', opening: '길어요.', table: '많아요.' }[k] : '') : '' }
