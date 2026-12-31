# 온리미

여기서 사람은 나뿐. **진짜 AI 여섯 사이에 상자를 쓴 사람이 숨는 추리 게임**입니다.

**[바로 하기](https://minepearl.github.io/OnlyMe/)** | [1분 영상](https://minepearl.github.io/OnlyMe/demo.mp4) | GenRank.com 개발·영상 공모전 2027 개발 트랙

단톡방에서 커피 내기할 거리를 찾는 친구들이 점심을 먹고 엽니다. 설치와 가입이 없고 한 판에 5분쯤 걸립니다. AI처럼 답하면 사원증, 사람 티가 나면 해고 통지서를 받습니다. 꼴찌가 커피를 삽니다. 방 코드로 네 명까지 같은 판에 함께 숨을 수도 있습니다.

## 쓴 GenRank.com API (v2, 모두 GET)

기본 주소는 `https://www.genrank.com/api/v2`이고 `Authorization: Bearer` 키로 부릅니다 (`lib/api.mjs`, `scripts/fetch.mjs`).

| API 경로 | 쓰는 곳 |
|---|---|
| `/runs` | 측정이 끝난 주 확인 |
| `/categories` | 카테고리 이름, 뺄 분야 고르기 |
| `/categories/{key}/questions` | 질문 목록 |
| `/questions/results?slugs=` | 이번 주 AI 답변 원문: 문제, 말투, 벌칙 가게 |
| `/questions/{slug}/results?week=` | 지난 3주 답변: 3라운드에 복직하는 지난주의 AI |
| `/entities/{id}` | 이름의 다른 표기 (Gabia, 가비아) |

응답은 주차별로 `.cache/`에 저장해 같은 주에는 다시 부르지 않습니다. 새 주는 `.github/workflows/weekly.yml`이 `cron: '23 0 * * 1,2'`(한국 시간 월, 화 오전 9시 23분)에 확인하고, 측정이 끝났으면 다시 받아 사이트를 새로 만듭니다. 키는 Actions 비밀 값으로만 쓰고 저장소와 화면에는 없습니다.

## 실행

Node.js 22.9 이상이 필요합니다.

```
npm install
cp .env.example .env      # GENRANK_API_KEY를 넣습니다
npm run fetch             # 이번 주 문제 만들기 (한도 850번쯤 사용)
npm run build && npm run serve
npm test                  # 규칙 시험과, 가짜 API 서버로 받기부터 사이트까지
```

## 데이터 옆에서 바로 누르는 GenRank.com 링크

데이터가 보이는 자리마다 바로 아래에 "GenRank.com에서 이 질문의 AI 답변 보기" 링크와 측정 주를 붙였습니다.

| 화면의 데이터 | 옆에 붙은 링크 |
|---|---|
| 한 판의 결과표 (첫 해외여행지) | [genrank.com/ko-kr/q/travel-countries-best-general-2](https://www.genrank.com/ko-kr/q/travel-countries-best-general-2) |
| 벌칙 커피 가게 | [genrank.com/ko-kr/q/cafes-transactional-general](https://www.genrank.com/ko-kr/q/cafes-transactional-general) |
| 지난주와 이번 주의 답 | [genrank.com/ko-kr/q/farm-best-general](https://www.genrank.com/ko-kr/q/farm-best-general) |
| 게임의 라운드마다 나오는 답 | 그 질문의 `genrank.com/ko-kr/q/{slug}` |
| 카테고리 쪽 (강아지) | [genrank.com/ko-kr/c/animals-dogs](https://www.genrank.com/ko-kr/c/animals-dogs) |

## 비었을 때, 느릴 때, 오류가 났을 때

문구와 보여 주는 코드가 모두 [`src/states.js`](src/states.js)에 있습니다. 일부를 옮기면 이렇습니다.

```js
const timers = [
  setTimeout(() => say('문제를 가져오고 있어요.'), 700),
  setTimeout(() => say('인터넷이 느린가 봐요. 조금만 더 기다려 주세요.'), 5000),
  setTimeout(() => stop.abort(), 15000)]

const failed = (error, again) => say(
  navigator.onLine === false ? '인터넷이 끊겨 있어요. 연결한 뒤 다시 눌러 주세요.'
    : error?.name === 'AbortError' ? '15초를 기다렸는데 문제가 오지 않았어요.'
      : '문제를 가져오지 못했어요.', '다시 가져오기', again)
```

조건에 맞는 문제가 없으면 "이 조건에 맞는 문제가 이번 주에는 없어요"와 '전체 문제로 하기' 단추가, 새 주 데이터를 받지 못하면 화면 맨 위에 지난 문제라는 알림이 나옵니다.

## 쪽마다 다른 주소, 제목, 공유 그림

정적 HTML 166쪽을 만들고, 제목, 설명, 공유 그림은 [`scripts/head.mjs`](scripts/head.mjs)가 쪽마다 정합니다.

| 쪽 | 예 | 그 쪽의 제목 |
|---|---|---|
| 질문마다 | [q/gaming-pc-best-general.html](https://minepearl.github.io/OnlyMe/q/gaming-pc-best-general.html) | PC방 인기 게임 순위 알려줘 AI 여섯의 답, 그리고 사람으로 몰린 AI |
| 카테고리마다 | [c/animals-dogs.html](https://minepearl.github.io/OnlyMe/c/animals-dogs.html) | 강아지 문제로 하는 온리미 |
| AI마다 | [ai/claude.html](https://minepearl.github.io/OnlyMe/ai/claude.html) | Claude 인사기록: 되묻는 대리 |

## 결과를 본 다음, 그리고 내일

1. **단톡방에 넘기기** (`src/bet.js`): 결과가 적힌 주소를 보내면 친구가 같은 문제를 풀고, 내기 장부에 쌓여 꼴찌가 정해집니다.
2. **꼴찌가 사러 가기** (`src/next.js`, `lib/prize.mjs`): AI 여섯이 먼저 말한 커피, 치킨, 편의점을 골라 지도로 엽니다.
3. **내일 다시 오기** (`src/today.js`): 밤 12시에 새 방이 열립니다. 내일 첫 문제를 미리 보여 주고, 연속으로 버티면 정직원에서 사장까지 승진합니다. 평일 점심 알림을 캘린더에 넣을 수 있습니다.

## 휴대폰 화면

배치는 [`src/phone.css`](src/phone.css)에 있습니다. 기준 폭은 390px이고 320px에서도 옆으로 넘치지 않습니다. '이 답으로 숨기'와 '투표하기' 단추는 엄지가 닿는 맨 아래에 붙어 따라오고, 단추는 모두 높이 44px 이상입니다.

| 답 고르기 | 회의 | 지난주의 AI 복직 | 내기 장부 |
|---|---|---|---|
| ![이름 다섯 개에서 세 개를 고르는 화면](docs/phone-1.png) | ![AI들이 말투대로 따지는 화면](docs/phone-2.png) | ![지난주의 Claude가 빈자리로 돌아온 화면](docs/back.jpg) | ![친구들 결과가 쌓이고 꼴찌가 정해진 장부](docs/ledger.png) |

## 이 데이터가 아니면 몰랐을 것: AI는 지난주 자기도 못 알아본다

같은 질문을 한 주 뒤에 다시 하면 답의 30%(265번 중 79번)가 첫 이름부터 다릅니다. 같은 주의 다른 AI와는 37%(705번 중 263번)가 다릅니다. 세 주 전과 견줘도 25%라, 시간이 지나 바뀐 게 아니라 물을 때마다 흔들리는 것입니다 (2026년 12월 27일 주, 게임 문제 47개). 그래서 3라운드에 '지난주의 AI'가 실제 지난주 답을 들고 복직해, 이번 주의 자기에게 사람이냐고 의심받습니다. 바뀐 답은 [self.html](https://minepearl.github.io/OnlyMe/self.html)에 원문 링크와 함께 있습니다.

## 더 보기

- [자세한 규칙, 친구 방, 데이터 처리, 배포](docs/details.md)
- 아이디어, 규칙 방향, 시험: 출품자. 코드, 그림, 문구, 영상 편집: Claude(Anthropic)
- 글꼴 Gugi, IBM Plex Sans KR (SIL OFL), 친구 방 연결 [PeerJS](https://peerjs.com) (MIT), 공유 그림 `@resvg/resvg-js` (MPL-2.0). 캐릭터는 새로 그렸고 각 회사와 관계없습니다.
