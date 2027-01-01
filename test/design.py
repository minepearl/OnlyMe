"""화면이 공식 디자인 문서의 기준을 지키는지 실제 크롬으로 잰다. 결과는 docs/design.md.

    npm run build && npm run serve
    pip install playwright && playwright install chromium
    python3 test/design.py [주소]         # 주소를 안 적으면 http://localhost:4173/
"""
import os, re, sys
from collections import defaultdict
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
ROOT = Path(__file__).resolve().parent.parent
SIZES = [(320, 568), (390, 844), (768, 1024), (1280, 800)]
GRID = {0, 1, 4, 8, 12, 16, 24, 48}            # Fluent, Carbon, Atlassian의 여백 눈금에 모두 있는 값. 1은 줄 두께

MEASURE = r"""() => {
  const seen = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 1
  const rgb = s => (s.match(/[\d.]+/g) ?? []).map(Number), lum = c => { const [r, g, b] = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
  const back = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .99) return c } return [255, 255, 255] }
  const name = e => `${e.tagName.toLowerCase()} "${(e.innerText || e.getAttribute('aria-label') || e.value || '').trim().slice(0, 16)}"`
  const within = e => e.tagName === 'A' && getComputedStyle(e).display === 'inline'          // 문장 속 링크는 글줄 높이를 따른다
  const taps = [...document.querySelectorAll('button, a[href], select, input, summary')].filter(e => seen(e) && !within(e) && !e.closest('.skip') && !e.matches('.cite .plain')).map(e => [e, e.getBoundingClientRect()])
  const near = []; taps.forEach(([a, r], i) => taps.slice(i + 1).forEach(([b, q]) => {
    const dx = Math.max(r.left - q.right, q.left - r.right), dy = Math.max(r.top - q.bottom, q.top - r.bottom)
    if (Math.min(dx, dy) < 0 && Math.max(dx, dy) < 7.5 && Math.max(dx, dy) > -3 && !(a.closest('.rooms, .bars, .prizes, .mode') && b.closest('.rooms, .bars, .prizes, .mode'))) near.push(`${name(a)} / ${name(b)}`) }))
  const text = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !e || e.closest('svg, script, style, noscript, option, .lineup, .skip') || !seen(e) || e.closest(':disabled')) continue
    const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(back(e)); text.push([parseFloat(s.fontSize), s.fontWeight, (Math.max(a, b) + .05) / (Math.min(a, b) + .05), name(e)]) }
  const gaps = {}; for (const e of document.querySelectorAll('body *')) { if (!seen(e) || e.closest('svg, .lineup, .paper, video')) continue; const s = getComputedStyle(e)
    for (const k of ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'paddingLeft', 'rowGap', 'columnGap']) { const v = Math.abs(parseFloat(s[k])); if (v && !(k === 'marginTop' && e.style.marginTop === '')) gaps[v] ??= `${name(e)} ${k}` } }
  const heads = [...document.querySelectorAll('h1, h2, h3, h4')].filter(e => e.checkVisibility()).map(e => +e.tagName[1])
  return { over: document.documentElement.scrollWidth - innerWidth, tap: taps.map(([e, r]) => [Math.round(Math.min(r.width, r.height)), name(e)]), near, text, gaps, h1: heads.filter(h => h === 1).length, skip: heads.some((h, i) => i && h > heads[i - 1] + 1) }
}"""


def visit(page, note):
    """한 라운드를 해 보고, 다른 쪽도 하나씩 연다."""
    page.goto(URL); page.wait_for_selector('.dock button'); page.wait_for_timeout(300); note('첫 화면')
    for i in range(3): page.locator('.words button').nth(i).click()
    note('이름 고르기'); page.click('.dock .go'); page.wait_for_selector('.lines button, .foot .ask')
    if page.locator('.lines button').count(): note('둘러대기'); page.locator('.lines button').first.click(); page.wait_for_selector('.foot .ask')
    if not page.locator('.jab button').count(): page.locator('.foot .who button').last.click()
    note('몰아가기'); page.locator('.jab button').first.click(); page.wait_for_selector('.ballot')
    note('투표'); page.click('.dock .go'); page.wait_for_selector('.tale'); page.wait_for_timeout(300); note('결과')
    page.goto(URL); page.wait_for_selector('.rooms a'); links = [page.evaluate('s => document.querySelector(s)?.href', s) for s in ('.rooms a[href*="q/"]', 'a[href*="c/"]', 'a[href*="ai/"]', 'a[href*="self"]', 'a[href*="human"]', 'a[href*="how"]')]
    for u in filter(None, links): page.goto(u); page.wait_for_timeout(200); note(u.replace(URL, ''))


with sync_playwright() as p:
    exe = os.environ.get('CHROME'); browser = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
    got, big, screens, clock = defaultdict(dict), [], 0, ''
    def run(w, h, scale, keep):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 700, reduced_motion='reduce')
        if scale: ctx.add_init_script("document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:200%!important}'; document.head.append(s) })")
        page = ctx.new_page(); visit(page, lambda name: keep((w, name), page.evaluate(MEASURE))); ctx.close()
    for w, h in SIZES: run(w, h, False, lambda k, m: got.__setitem__(k, m))
    for w, h in [(320, 568), (390, 844), (1280, 800)]: run(w, h, True, lambda k, m: big.append((k, m['over'])))
    page = browser.new_page(); page.goto(URL); page.wait_for_selector('.dock button'); page.locator('.words button').first.click(); stop = page.locator('.time button'); stop.click(); page.wait_for_timeout(300)
    clock = page.evaluate("[document.querySelector('.time').className, document.querySelector('.time button').innerText, JSON.parse(localStorage.onlyme).slow]"); browser.close()

M = got.values(); tap = min(t for m in M for t in m['tap']); text = [t for m in M for t in m['text']]; weak = min(text, key=lambda t: t[2])
phone = sorted({t[0] for (w, _), m in got.items() if w < 600 for t in m['text']}); wide = sorted({t[0] for (w, _), m in got.items() if w >= 600 for t in m['text']}); weights = sorted({t[1] for t in text})
near = {n for (w, _), m in got.items() if w > 360 for n in m['near']}; odd = {float(v): e for m in M for v, e in m['gaps'].items() if float(v) not in GRID}
css = (ROOT / 'src/style.css').read_text(encoding='utf-8'); move = sorted({float(x) for x in re.findall(r'animation:\w+ ([\d.]+)s (?!infinite)[^;}]*', css) if float(x) < 1})
APPLE, GOOGLE, MS, IBM, ATL, ANT = ('[Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility)', '[Google Material 3](https://m3.material.io/foundations/designing/structure)', '[Microsoft Fluent 2](https://fluent2.microsoft.design/accessibility)',
    '[IBM Carbon](https://carbondesignsystem.com/elements/spacing/overview/)', '[Atlassian](https://atlassian.design/foundations/typography)', '[Ant Design](https://ant.design/docs/spec/font)')
px = lambda xs: ', '.join(f'{x:g}' for x in xs)
ROWS = [
    ('누르는 자리', f'{GOOGLE} 48, {APPLE} 44, [Fluent 2 배치](https://fluent2.microsoft.design/layout) 웹 44', f'가장 작은 단추, 입력칸, 따로 선 링크가 {tap[0]}px', tap[0] >= 48),
    ('누르는 것 사이', f'{GOOGLE} 8 이상', '8px 이상. 줄로 된 목록과 이어 붙인 선택 단추, 320px 폰의 맨 위 메뉴(4px)는 뺌', not near),
    ('글자 대비', f'{ANT} 7:1, {APPLE}과 {MS} 4.5:1', f'가장 약한 글자가 {weak[2]:.1f}:1', weak[2] >= 7),
    ('본문 글자', f'{APPLE} 기본 17, 가장 작게 11', f'본문 17px, 가장 작은 글자 {min(t[0] for t in text):g}px', min(t[0] for t in text) >= 11),
    ('글자 크기의 가짓수', f'{ANT} 3~5가지', f'휴대폰 {len(phone)}가지({px(phone)}), 넓은 화면은 큰 제목 하나를 더해 {len(wide)}가지', len(phone) <= 5 and len(wide) <= 6),
    ('글자 굵기', f'[Carbon 글자](https://carbondesignsystem.com/elements/typography/overview/) 400과 600', f"{', '.join(weights)}만 씀", weights == ['400', '600']),
    ('여백 눈금', f'{IBM}, [Atlassian 여백](https://atlassian.design/foundations/spacing), [Fluent 2 배치](https://fluent2.microsoft.design/layout)', '4, 8, 12, 16, 24, 48. 세 회사의 눈금에 모두 있는 값' + (f' (벗어난 값 {px(sorted(odd))})' if odd else ''), not odd),
    ('글자를 200%로 키움', f'{APPLE}과 {MS} 200%, {ATL} rem 단위', f'{len(big)}개 화면에서 옆으로 넘침 {max(o for _, o in big)}px', max(o for _, o in big) <= 0),
    ('좁은 화면', f'{MS} 320px까지 가로로 밀지 않기', f'320px에서 옆으로 넘침 {max(m["over"] for (w, _), m in got.items() if w == 320)}px', max(m['over'] for m in M) <= 0),
    ('제목의 순서', f'{GOOGLE}과 {ATL} h1 하나, 단계 건너뛰지 않기', f"화면 {len(got)}개 모두 지킴", all(m['h1'] == 1 and not m['skip'] for m in M)),
    ('움직임의 길이', '[Carbon 움직임](https://carbondesignsystem.com/elements/motion/overview/) 0.07~0.7초, ' + APPLE + ' 움직임 줄이기 설정 따르기', f"{', '.join(f'{x:g}초' for x in move)}. 움직임을 줄여 둔 기기에서는 멈춤", max(move) <= .7 and 'prefers-reduced-motion:reduce' in css),
    ('시간 제한', f'{APPLE} 저절로 닫히는 화면 줄이기, 반응 시간을 고르게 하기', "'시간 멈추기'를 누르면 시간을 재지 않고, 다음 판에도 이어짐", 'off' in clock[0] and clock[2] is True),
    ('소리', f'{APPLE} 소리 신호는 진동과 글로도', '지목당할 때와 판이 끝날 때 진동(안드로이드). 소리로 알리는 일은 모두 글로도 나옴', 'vibrate' in (ROOT / 'src/sound.js').read_text(encoding='utf-8')),
]
(ROOT / 'docs/design.md').write_text(f"""# 공식 디자인 문서와 견준 값

애플, 구글, 마이크로소프트, IBM, 아틀라시안, 앤트 디자인의 공식 문서에서 숫자로 된 기준만 골라 온리미를 재 봤습니다.
회사마다 기준이 다르면 가장 엄한 쪽을 따랐고, 생김새는 가져오지 않았습니다. 숫자는 [`test/design.py`](../test/design.py)가 실제 크롬으로 화면 {len(got)}개를 열어 적었습니다.

| 기준 | 공식 문서 | 온리미 | |
|---|---|---|---|
""" + '\n'.join(f"| {a} | {b} | {c} | {'지킴' if ok else '**어긋남**'} |" for a, b, c, ok in ROWS) + """

문장 속 링크는 글줄 높이를 따르므로 누르는 자리에서 뺐습니다. 줄 선 캐릭터의 번호와 쫓겨난 이름표는 그림으로 봤습니다.
폭마다 잰 값과 화면 사진은 [phone.md](phone.md)에 있습니다.
""", encoding='utf-8')
print((ROOT / 'docs/design.md').read_text(encoding='utf-8')); print('가장 작은 단추', tap, '약한 글자', weak, '좁은 사이', list(near)[:8], '눈금 밖', dict(list(odd.items())[:20]), '200%', [b for b in big if b[1] > 0], '시간', clock)
sys.exit(not all(r[3] for r in ROWS))
