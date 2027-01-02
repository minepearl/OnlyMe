# 온리미

이번엔 사람이 마피아. **진짜 AI 여섯이 투표로 사람을 쫓아내고, 사람은 딴 AI를 사람으로 몰아서 살아남는 게임**입니다.

**[바로 하기](https://minepearl.github.io/OnlyMe/)** | [1분 영상](https://minepearl.github.io/OnlyMe/demo.mp4) | GenRank.com 개발·영상 공모전 2027 개발 트랙

점심을 먹고 단톡방에서 커피 내기할 거리를 찾는 친구들이 엽니다. 설치와 가입이 없고 한 판에 5분쯤 걸립니다.

1. **답 내기.** 질문에 AI가 먼저 말했을 이름 세 개를 고릅니다. 상대의 답은 GenRank.com이 이번 주에 받은 진짜 답입니다.
2. **추궁받기.** AI끼리도 누가 어떤 AI인지 모릅니다. 번호와 답만 보고, 혼자 튀는 쪽을 사람으로 의심해 따집니다. 진짜 AI가 했던 설명을 골라 둘러댑니다.
3. **몰아가기.** 죄 없는 AI의 수상한 답을 대놓고, 또는 익명으로 찔러 표를 떠넘깁니다.
4. **투표.** 표를 가장 많이 받은 쪽이 쫓겨납니다. 내가 아니면 죄 없는 진짜 AI가 해고됩니다.
5. **보충.** 3라운드에 인원이 너무 빠져서 AI를 한 명 더 부릅니다. 사실은 지난주의 AI인데 다른 AI들은 몰라서, 속으로 "설마 사람인가?" 합니다.

버티면 사원증, 들키면 해고 통지서를 받고, 그 결과를 단톡방에 넘겨 꼴찌가 커피를 삽니다. 방 코드로 네 명까지 같은 판에 함께 숨을 수도 있습니다.

## 쓴 GenRank.com API (v2, 모두 GET)

기본 주소는 `https://www.genrank.com/api/v2`이고 `Authorization: Bearer` 키로 부릅니다 (`lib/api.mjs`, `scripts/fetch.mjs`).

| API 경로 | 쓰는 곳 |
|---|---|
| `/runs` | 측정이 끝난 주 확인 |
| `/categories` | 카테고리 이름, 뺄 분야 고르기 |
| `/categories/{key}/questions` | 질문 목록 |
| `/questions/results?slugs=` | 이번 주 AI 답변 원문: 문제, 말투, 벌칙 가게 |
| `/questions/{slug}/results?week=` | 지난 3주 답변: 3라운드에 보충으로 오는 지난주의 AI |
| `/entities/{id}` | 이름의 다른 표기 (Gabia, 가비아) |

응답은 주차별로 `.cache/`에 저장해 같은 주에는 다시 부르지 않습니다. 새 주는 [`.github/workflows/weekly.yml`](.github/workflows/weekly.yml)이 확인하고, 측정이 끝났으면 다시 받아 문제와 쪽을 새로 만듭니다.

```yaml
on:
  schedule:
    - cron: '23 0 * * 1,2'          # 매주 월, 화요일
...
      - run: npm run fetch          # 새 주의 답변 받기
        env: { GENRANK_API_KEY: '${{ secrets.GENRANK_API_KEY }}' }
      - run: npm run build
      - run: git commit -m "이번 주 새 문제" && git push
```

줄여 옮겼습니다. 예약은 12월 28일, 29일에 실제로 돌았고 기록은 [Actions](https://github.com/minepearl/OnlyMe/actions/workflows/weekly.yml)에 있습니다. 키는 Actions 비밀 값으로만 쓰고 저장소와 화면에는 없습니다.

## 실행

Node.js 22.9 이상이 필요합니다.

```
npm install
cp .env.example .env      # GENRANK_API_KEY를 넣습니다
npm run fetch             # 이번 주 문제 만들기 (한도 850번쯤 사용)
npm run build && npm run serve
npm test                  # 규칙 시험과, 가짜 API 서버로 받기부터 사이트까지
```

## 휴대폰 화면

![첫 화면, 이름 고르기, 둘러대기, 몰아가기, 투표, 결과](docs/phone.jpg)

용의자 줄세우기에서 정했습니다. 살구빛 벽, 검은 키재기 선, 흰 번호판입니다. 노는 동안 줄 선 일곱 명이 화면 맨 위에 붙어 있어, 말싸움하는 내내 누구에게 몇 표가 몰렸는지 보입니다. 누를 단추는 엄지가 닿는 맨 아래에 따라옵니다.

| 390x844에서 위부터 | 높이 | 보이는 것 |
|---|---|---|
| 52px | 40px | 큰 제목 "이번엔 사람이 마피아" |
| 96px | 77px | 하는 일 세 줄 |
| 185px | 124px | 줄 선 일곱 명. 파란 번호가 나 |
| 409px | 32px | 오늘의 첫 질문 |
| 515px | 184px | 이름 다섯 개, 두 칸씩, 높이 56px |
| 757px | 56px | '이 답으로 숨기' 단추 |

- **글자**: 제목과 번호는 간판 글씨 Gugi, 읽는 글은 IBM Plex Sans KR. 크기는 15, 17, 20, 24, 32px 다섯 가지, 굵기는 400과 600뿐입니다. rem이라 브라우저 글자를 200%로 키워도 넘치지 않습니다.
- **여백**: 4, 8, 12, 16, 24, 48px 여섯 값. 가까운 이야기일수록 좁습니다.
- **색**: 파랑은 '나'와 오늘, 초록은 친구, 살구색은 AI가 서는 벽. 나머지는 먹색과 흰색입니다. 그림자, 색 번짐, 이모지 아이콘은 없고 구역은 먹색 줄로 나눕니다.

[`test/phone.py`](test/phone.py)가 실제 크롬으로 한 라운드를 해 보고 잽니다. 320x568부터 1280x800까지 여섯 크기에서 옆으로 넘친 폭 0px, 단추 높이 48px 이상, 글자 대비 7:1 이상이고 첫 화면에 단추가 보입니다 ([잰 값](docs/phone.md)). 아래는 [`src/phone.css`](src/phone.css)의 일부입니다.

```css
@media (max-width: 600px) {
  .words { grid-template-columns: 1fr 1fr; gap: var(--g8); margin-top: var(--g12) }
  .words button { min-height: 56px; padding: var(--g8); font-size: var(--t17) }
  .dock { margin: var(--g12) calc(var(--g16) * -1) 0; padding: var(--g8) var(--g16) calc(var(--g8) + env(safe-area-inset-bottom)); border-top: 2px solid var(--ink) }
  .dock button { width: 100%; min-height: 56px; font-size: var(--t20) }
}
```

### 공식 디자인 문서와 견주기

누르는 자리, 글자 대비, 여백처럼 숫자로 된 기준만 여섯 회사의 공식 문서에서 골라, 회사마다 다르면 가장 엄한 쪽에 맞췄습니다. 생김새는 가져오지 않았습니다.

| 기준 | 따른 문서 | 온리미 |
|---|---|---|
| 누르는 자리 48px, 사이 8px | Google Material 3 | 가장 작은 것이 48px |
| 글자 대비 7:1 | Ant Design | 가장 약한 글자가 7.2:1 |
| 글자 200%, 폭 320px에서 안 넘침 | Apple, Microsoft Fluent 2 | 넘침 0px |
| 여백 눈금 | IBM Carbon, Atlassian | 4, 8, 12, 16, 24, 48px |
| 시간 제한을 끌 수 있게 | Apple | 막대 옆 '시간 멈추기' |

기준 열세 가지와 잰 값, 문서 주소는 [docs/design.md](docs/design.md)에 있고 [`test/design.py`](test/design.py)가 다시 잽니다.

## 비었을 때, 느릴 때, 오류가 났을 때

| 상황 | 화면에 나오는 글 |
|---|---|
| 0.7초, 5초 넘게 걸림 | "문제를 가져오고 있어요", "인터넷이 느린가 봐요. 조금만 더 기다려 주세요" |
| 15초가 지남, 서버 오류 | "15초를 기다렸는데 문제가 오지 않았어요", "문제를 가져오지 못했어요" + 다시 가져오기 |
| 인터넷 끊김 | "인터넷이 끊겨 있어요. 연결한 뒤 다시 눌러 주세요" + 다시 가져오기 |
| 조건에 맞는 문제가 없음 | "이 조건에 맞는 문제가 이번 주에는 없어요" + 전체 문제로 하기 |
| 게임 파일이 늦거나 안 옴 | "게임 파일이 늦게 오고 있어요", "게임 파일을 받지 못했어요" + 다시 불러오기 |
| API 실패로 한 주가 밀림 | "새 답변을 아직 받지 못해 …의 문제로 놀고 있어요" |
| 친구 화면이 조용함 | "○○ 님 화면이 조용해요. 1분까지 기다려요" |

느림, 실패, 빈 결과를 다루는 코드는 [`src/states.js`](src/states.js) 한 파일에 있고, [`src/game.js`](src/game.js)가 문제를 받을 때와 방을 열 때 부릅니다. 게임 파일이 안 올 때의 안내만 첫 HTML에 있습니다. 아래가 그 코드 그대로입니다.

```js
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
```

![느릴 때, 서버 오류, 인터넷 끊김, 빈 결과, 게임 파일을 못 받음](docs/states.jpg)

## 쪽마다 다른 주소, 제목, 공유 그림

12월 27일 주에는 정적 HTML 166쪽입니다. 질문 144쪽, 카테고리 10쪽, AI 6쪽이 따로 열리고 제목 166개와 설명 166개가 모두 다릅니다(`npm test`가 확인). 새 주에 빠진 질문의 쪽도 4주 동안 같은 주소로 열립니다.

| 쪽 | 그 쪽의 제목 |
|---|---|
| [q/gaming-pc-best-general.html](https://minepearl.github.io/OnlyMe/q/gaming-pc-best-general.html) | PC방 인기 게임 순위 알려줘 AI 여섯의 답, 그리고 사람으로 몰린 AI |
| [c/animals-dogs.html](https://minepearl.github.io/OnlyMe/c/animals-dogs.html) | 강아지 문제로 하는 온리미 |
| [ai/claude.html](https://minepearl.github.io/OnlyMe/ai/claude.html) | Claude 인사기록: 되묻는 대리 |

공유 그림도 쪽마다 따로 그립니다. 강아지 쪽의 `<head>`에 실제로 나간 값입니다 ([`scripts/head.mjs`](scripts/head.mjs)가 만듭니다).

```html
<title>강아지 문제로 하는 온리미</title>
<meta name="description" content="강아지 질문 6개. AI 여섯이 서로 다르게 답한 문제만 모았어요. 그 사이에 숨어 보세요.">
<meta property="og:image" content="https://minepearl.github.io/OnlyMe/og/c-animals-dogs.png">
```

## 데이터 옆에서 바로 누르는 GenRank.com 링크

데이터 바로 아래마다 "GenRank.com에서 이 질문의 AI 답변 보기" 링크와 측정 주가 있습니다.

| 화면의 데이터 | 옆에 붙은 링크 |
|---|---|
| 한 판의 결과표 (첫 해외여행지) | [genrank.com/ko-kr/q/travel-countries-best-general-2](https://www.genrank.com/ko-kr/q/travel-countries-best-general-2) |
| 벌칙 커피 가게 | [genrank.com/ko-kr/q/cafes-transactional-general](https://www.genrank.com/ko-kr/q/cafes-transactional-general) |
| 지난주와 이번 주의 답 | [genrank.com/ko-kr/q/farm-best-general](https://www.genrank.com/ko-kr/q/farm-best-general) |
| 게임의 라운드마다 나오는 답 | 그 질문의 `genrank.com/ko-kr/q/{slug}` |
| 카테고리 쪽 (강아지) | [genrank.com/ko-kr/c/animals-dogs](https://www.genrank.com/ko-kr/c/animals-dogs) |

## 결과를 본 다음, 그리고 내일

1. **단톡방에 넘기기** (`src/bet.js`): 결과가 적힌 주소를 보내면 친구가 같은 문제를 풀고, 내기 장부에 쌓여 꼴찌가 정해집니다.
2. **꼴찌가 사러 가기** (`src/next.js`, `lib/prize.mjs`): AI 여섯이 먼저 말한 커피, 치킨, 편의점을 골라 지도로 엽니다.
3. **내일 다시 오기** (`src/today.js`): 밤 12시에 새 방이 열립니다. 내일 첫 문제를 미리 보여 주고, 연속으로 버티면 정직원에서 사장까지 승진합니다. 평일 점심 알림을 캘린더에 넣을 수 있습니다.

## 이 데이터가 아니면 몰랐을 것: AI가 지난주의 자기를 사람으로 찍는다

이번 주의 AI 여섯 사이에 지난주의 자기를 앉히고 게임 규칙대로 투표시켰습니다. 265번 중 18번은 AI가 지난주의 자기를 사람으로 찍었습니다. 가족에게 좋은 강아지를 물으면 지난주의 Gemini는 푸들, 이번 주의 Gemini는 골든 리트리버부터 말합니다.

같은 질문을 한 주 뒤에 다시 하면 답의 30%(265번 중 79번)가 첫 이름부터 다릅니다. 같은 주의 다른 AI와는 37%(705번 중 263번)가 다릅니다. 세 주 전과 견줘도 25%라, 시간이 지나 바뀐 게 아니라 물을 때마다 흔들리는 것입니다 (2026년 12월 27일 주, 게임 문제 47개).

그래서 3라운드에 '지난주의 AI'가 실제 지난주 답을 들고 보충으로 들어옵니다. AI들은 서로 누가 누군지 모르니 자기를 만나도 못 알아봅니다. 열여덟 번의 답은 모두 [self.html](https://minepearl.github.io/OnlyMe/self.html)에 원문 링크와 함께 있고, 세는 코드는 [`lib/self.mjs`](lib/self.mjs)입니다.

## 더 보기

- [자세한 규칙, 친구 방, 데이터 처리, 배포](docs/details.md)
- 아이디어, 규칙 방향, 시험: 출품자. 코드, 그림, 문구, 영상 편집: Claude(Anthropic)
- 글꼴 Gugi, IBM Plex Sans KR (SIL OFL), 친구 방 연결 [PeerJS](https://peerjs.com) (MIT), 공유 그림 `@resvg/resvg-js` (MPL-2.0). 영상 목소리는 AI 음성 Supertonic 3 (OpenRAIL-M), 영상 자막은 Noto Sans CJK KR (SIL OFL). 캐릭터는 새로 그렸고 각 회사와 관계없습니다.
