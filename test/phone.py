"""휴대폰 화면을 실제 크롬으로 열어 재고 찍는다. 결과는 docs/phone.md, docs/phone.jpg, docs/states.jpg.

    npm run build && npm run serve
    pip install playwright && playwright install chromium
    python3 test/phone.py [주소]          # 주소를 안 적으면 http://localhost:4173/
"""
import base64, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
DOCS = Path(__file__).resolve().parent.parent / 'docs'
SIZES = [(320, 568), (360, 640), (390, 844), (430, 932), (768, 1024), (1280, 800)]

# 지금 보이는 화면에서: 옆으로 넘친 폭, 가장 낮은 단추, 가장 작은 글자, 가장 약한 글자 대비, 쓴 글자 크기
MEASURE = """() => {
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
  const rgb = s => (s.match(/[\\d.]+/g) ?? []).map(Number), lum = c => { const [r, g, b] = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
  const back = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .99) return c } return [255, 255, 255] }
  const taps = [...document.querySelectorAll('button, a.btn, select, input')].filter(seen).map(e => e.getBoundingClientRect().height)
  const text = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !e || e.closest('svg, script, style, noscript, option, .lineup') || !seen(e) || e.closest(':disabled')) continue
    const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(back(e)); text.push({ px: parseFloat(s.fontSize), ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05), t: walk.currentNode.data.trim().slice(0, 20) }) }
  const weak = text.reduce((m, x) => x.ratio < m.ratio ? x : m)
  return { over: Math.max(0, document.documentElement.scrollWidth - innerWidth), tap: Math.min(...taps), px: Math.min(...text.map(x => x.px)), ratio: weak.ratio, weak: weak.t, sizes: [...new Set(text.map(x => x.px))] }
}"""
PLACES = [('header', '온리미, 지난주의 AI, 규칙, 소리'), ('h1', '큰 제목 "이번엔 사람이 마피아"'), ('.head .lead', '하는 일 세 줄'), ('.wall', '줄 선 일곱 명. 파란 번호가 나'), ('.badge', '내 이름표'),
          ('#board h2', '오늘의 첫 질문'), ('.words', '이름 다섯 개. 세 개를 순서대로 누름'), ('.dock .go', "'이 답으로 숨기' 단추")]


def play(page, note):
    """한 판의 첫 라운드를 끝까지 하면서 화면마다 note를 부른다."""
    page.goto(URL); page.wait_for_selector('.dock button'); page.wait_for_timeout(300); note('첫 화면')
    for i in range(3): page.locator('.words button').nth(i).click()
    note('이름 고르기'); page.click('.dock .go'); page.wait_for_selector('.lines button, .foot .ask')
    if page.locator('.lines button').count(): note('둘러대기'); page.locator('.lines button').first.click(); page.wait_for_selector('.foot .ask')
    if not page.locator('.jab button').count(): page.locator('.foot .who button').last.click()
    note('몰아가기'); page.locator('.jab button').first.click(); page.wait_for_selector('.ballot')
    note('투표'); page.click('.dock .go'); page.wait_for_selector('.tale'); page.wait_for_timeout(300); note('결과')


def strip(browser, shots, out):
    """찍은 화면을 한 줄로 이어 그림 하나로 만든다."""
    cells = ''.join(f'<figure><img src="data:image/png;base64,{base64.b64encode(s).decode()}"><figcaption>{t}</figcaption></figure>' for t, s in shots)
    page = browser.new_page(viewport={'width': 310 * len(shots) + 10, 'height': 700}, device_scale_factor=1.5)
    page.set_content(f'<style>body{{margin:0;padding:10px;display:flex;gap:10px;background:#fff;width:max-content;font:700 17px "IBM Plex Sans KR","Noto Sans KR",sans-serif;color:#17151c}}figure{{margin:0}}img{{display:block;width:298px;border:1px solid #17151c}}figcaption{{padding:8px 0 0}}</style>{cells}')
    page.locator('body').screenshot(path=str(out), type='jpeg', quality=82); page.close()


with sync_playwright() as p:
    exe = os.environ.get('CHROME'); browser = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
    rows, shots, sizes, places, fails = [], [], set(), [], []
    for w, h in SIZES:
        page = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 700, has_touch=w < 700, reduced_motion='reduce').new_page()
        got = []
        def note(name):
            m = page.evaluate(MEASURE); got.append(m); sizes.update(m['sizes']) if w < 700 else None
            if m['over'] or m['tap'] < 44 or m['ratio'] < 4.5: fails.append((w, h, name, m))
            if (w, h) == (390, 844): shots.append((name, page.screenshot()))
            if name == '첫 화면':
                got[0]['go'] = page.evaluate("document.querySelector('.dock .go').getBoundingClientRect().bottom <= innerHeight")
                if (w, h) == (390, 844): places.extend((t, page.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)] }", s)) for s, t in PLACES)
        play(page, note)
        rows.append((w, h, max(m['over'] for m in got), min(m['tap'] for m in got), min(m['px'] for m in got), min(m['ratio'] for m in got), got[0]['go'])); page.context.close()

    # 느림, 실패, 끊김, 빈 결과를 실제로 만들어 찍는다
    def broken(name, setup, after=lambda g: g.wait_for_timeout(700)):
        g = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, reduced_motion='reduce').new_page()
        setup(g); g.goto(URL, wait_until='commit'); after(g); words = g.evaluate("""() => {
            const read = s => [...document.querySelectorAll(s)].filter(e => e.offsetParent && e.innerText.trim()).map(e => e.innerText.trim())
            const told = read('.notice, #status'); return (told.length ? told : read('#board > h2, #board > .sub, #board > .acts')).join(' / ') }""")
        shot = g.screenshot(); g.context.close(); return name, shot, words
    def only_first(route):
        res = route.fetch(); data = res.json(); data['puzzles'] = [q for q in data['puzzles'] if q['cat'] == data['puzzles'][0]['cat']]; route.fulfill(json=data)
    def nothing(g):
        g.wait_for_selector('.dock button'); keys = g.evaluate("[...document.querySelectorAll('#cat option')].map(o => o.value).filter(Boolean)")
        for k in keys:
            g.select_option('#cat', k); g.click('#free'); g.wait_for_timeout(300)
            if '문제가 이번 주에는 없어요' in g.inner_text('#board'): return
            g.goto(URL); g.wait_for_selector('.dock button')
    rooms = '**/weeks/rooms-*'
    states = [broken('느릴 때 (6초)', lambda g: g.route(rooms, lambda r: None), lambda g: g.wait_for_timeout(6200)),
              broken('서버 오류', lambda g: g.route(rooms, lambda r: r.fulfill(status=500, body=''))),
              broken('인터넷 끊김', lambda g: (g.add_init_script("Object.defineProperty(navigator, 'onLine', { get: () => false })"), g.route(rooms, lambda r: r.abort()))),
              broken('빈 결과', lambda g: g.route(rooms, only_first), nothing),
              broken('게임 파일을 못 받음', lambda g: g.route('**/game.js*', lambda r: r.abort()))]
    strip(browser, shots, DOCS / 'phone.jpg'); strip(browser, [s[:2] for s in states], DOCS / 'states.jpg'); browser.close()

px = sorted(sizes)
(DOCS / 'phone.md').write_text(f"""# 휴대폰 화면에서 잰 값

[`test/phone.py`](../test/phone.py)가 실제 크롬으로 한 라운드(첫 화면, 이름 고르기, 둘러대기, 몰아가기, 투표, 결과)를 해 보고 적었습니다.

## 폭마다

| 화면 | 옆으로 넘친 폭 | 가장 낮은 단추 | 가장 작은 글자 | 가장 약한 글자 대비 | 첫 화면에 '이 답으로 숨기' |
|---|---|---|---|---|---|
""" + '\n'.join(f"| {w}x{h} | {o}px | {t:.0f}px | {s:.0f}px | {r:.1f}:1 | {'보임' if go else '안 보임'} |" for w, h, o, t, s, r, go in rows) + """

줄 선 캐릭터의 번호판과 쫓겨난 이름표는 그림으로 보고 글자 크기에서 뺐습니다.

## 첫 화면의 자리 (390x844)

| 위에서 | 높이 | 보이는 것 |
|---|---|---|
""" + '\n'.join(f'| {y}px | {k}px | {t} |' for t, (y, k) in places) + f"""

휴대폰에서 쓴 글자 크기: {', '.join(f'{x:g}px' for x in px)}.

## 화면

![첫 화면, 이름 고르기, 둘러대기, 몰아가기, 투표, 결과](phone.jpg)

## 느릴 때, 오류가 났을 때, 비었을 때

| 상황 | 화면에 나온 글 |
|---|---|
""" + '\n'.join(f'| {n} | {w} |' for n, _, w in states).replace('\n\n', ' ') + """

![느릴 때, 서버 오류, 인터넷 끊김, 빈 결과, 게임 파일을 못 받음](states.jpg)
""", encoding='utf-8')
print((DOCS / 'phone.md').read_text(encoding='utf-8')); [print('기준 미달', f) for f in fails]
sys.exit(bool(fails))
