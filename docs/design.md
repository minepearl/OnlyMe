# 공식 디자인 문서와 견준 값

애플, 구글, 마이크로소프트, IBM, 아틀라시안, 앤트 디자인의 공식 문서에서 숫자로 된 기준만 골라 온리미를 재 봤습니다.
회사마다 기준이 다르면 가장 엄한 쪽을 따랐고, 생김새는 가져오지 않았습니다. 숫자는 [`test/design.py`](../test/design.py)가 실제 크롬으로 화면 48개를 열어 적었습니다.

| 기준 | 공식 문서 | 온리미 | |
|---|---|---|---|
| 누르는 자리 | [Google Material 3](https://m3.material.io/foundations/designing/structure) 48, [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) 44, [Fluent 2 배치](https://fluent2.microsoft.design/layout) 웹 44 | 가장 작은 단추, 입력칸, 따로 선 링크가 48px | 지킴 |
| 누르는 것 사이 | [Google Material 3](https://m3.material.io/foundations/designing/structure) 8 이상 | 8px 이상. 줄로 된 목록과 이어 붙인 선택 단추, 320px 폰의 맨 위 메뉴(4px)는 뺌 | 지킴 |
| 글자 대비 | [Ant Design](https://ant.design/docs/spec/font) 7:1, [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility)과 [Microsoft Fluent 2](https://fluent2.microsoft.design/accessibility) 4.5:1 | 가장 약한 글자가 7.2:1 | 지킴 |
| 본문 글자 | [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) 기본 17, 가장 작게 11 | 본문 17px, 가장 작은 글자 15px | 지킴 |
| 글자 크기의 가짓수 | [Ant Design](https://ant.design/docs/spec/font) 3~5가지 | 휴대폰 5가지(15, 17, 20, 24, 32), 넓은 화면은 큰 제목 하나를 더해 6가지 | 지킴 |
| 글자 굵기 | [Carbon 글자](https://carbondesignsystem.com/elements/typography/overview/) 400과 600 | 400, 600만 씀 | 지킴 |
| 여백 눈금 | [IBM Carbon](https://carbondesignsystem.com/elements/spacing/overview/), [Atlassian 여백](https://atlassian.design/foundations/spacing), [Fluent 2 배치](https://fluent2.microsoft.design/layout) | 4, 8, 12, 16, 24, 48. 세 회사의 눈금에 모두 있는 값 | 지킴 |
| 글자를 200%로 키움 | [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility)과 [Microsoft Fluent 2](https://fluent2.microsoft.design/accessibility) 200%, [Atlassian](https://atlassian.design/foundations/typography) rem 단위 | 36개 화면에서 옆으로 넘침 0px | 지킴 |
| 좁은 화면 | [Microsoft Fluent 2](https://fluent2.microsoft.design/accessibility) 320px까지 가로로 밀지 않기 | 320px에서 옆으로 넘침 0px | 지킴 |
| 제목의 순서 | [Google Material 3](https://m3.material.io/foundations/designing/structure)과 [Atlassian](https://atlassian.design/foundations/typography) h1 하나, 단계 건너뛰지 않기 | 화면 48개 모두 지킴 | 지킴 |
| 움직임의 길이 | [Carbon 움직임](https://carbondesignsystem.com/elements/motion/overview/) 0.07~0.7초, [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) 움직임 줄이기 설정 따르기 | 0.15초, 0.32초, 0.4초, 0.7초. 움직임을 줄여 둔 기기에서는 멈춤 | 지킴 |
| 시간 제한 | [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) 저절로 닫히는 화면 줄이기, 반응 시간을 고르게 하기 | '시간 멈추기'를 누르면 시간을 재지 않고, 다음 판에도 이어짐 | 지킴 |
| 소리 | [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) 소리 신호는 진동과 글로도 | 지목당할 때와 판이 끝날 때 진동(안드로이드). 소리로 알리는 일은 모두 글로도 나옴 | 지킴 |

문장 속 링크는 글줄 높이를 따르므로 누르는 자리에서 뺐습니다. 줄 선 캐릭터의 번호와 쫓겨난 이름표는 그림으로 봤습니다.
폭마다 잰 값과 화면 사진은 [phone.md](phone.md)에 있습니다.
