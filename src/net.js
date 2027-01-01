// 친구 방의 연결. 방장을 가운데 두고 네 명까지 이어지고, 게임 서버는 없다. 길은 세 가지다.
//   창끼리: 같은 브라우저의 다른 창이면 BroadcastChannel로 잇는다. 인터넷을 거치지 않는다.
//   바로  : PeerJS의 무료 공개 서버로 서로를 찾은 뒤, WebRTC로 기기끼리 바로 주고받는다.
//   돌아서: 폰은 LTE이고 컴퓨터는 와이파이일 때처럼 바로 못 이으면, 누구나 쓰는 공개 MQTT 서버를 지나간다. 내용은 잠가서(AES-GCM) 보낸다.
// 어느 길로 가든 말마다 번호를 붙이고 받았다는 답을 기다리므로, 길이 바뀌거나 휴대폰이 잠깐 잠들어도 빠지거나 겹치지 않는다.
const ID = 'onlyme-gr27-', LOST = 60000, QUIET = 13000, ONLY = new URLSearchParams(location.search).get('road')   // 주소에 road=far가 있으면 돌아가는 길만 쓴다 (시험용)
export const MOST = 4
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s) })
const local = () => { try { return JSON.parse(document.body.dataset.broker || '{}') } catch { return {} } }, options = () => { const { posts, ...o } = local(); return o }   // 시험할 때만 다른 서버를 쓴다
const POSTS = [['wss://public.cloud.shiftr.io', 'public', 'public'], ['wss://broker.emqx.io:8084/mqtt']]   // 가입 없이 누구나 쓰는 공개 MQTT 서버. 앞의 것은 일반 웹과 같은 443 포트라 회사와 학교에서도 잘 열린다
const random = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('')
export const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000)
const bad = type => Object.assign(new Error(type), { type })

// ── 돌아가는 길 ── 아주 작은 MQTT 3.1.1. 붙기, 듣기, 말하기, 살아 있다고 알리기만 한다. 두 서버에 함께 붙어서 하나가 죽어도 이어진다.
// 방에서 만든 열쇠로 잠그므로, 지나가는 서버와 남이 보아도 뜻을 알 수 없다. 열쇠는 PeerJS로 서로를 찾을 때 건넨다.
const enc = new TextEncoder(), str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b] }
const packet = (type, body) => { const n = []; let l = body.length; do { n.push(l % 128 | (l > 127 ? 128 : 0)); l >>= 7 } while (l); return new Uint8Array([type, ...n, ...body]) }
export const newKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
function detour(id, key, side, hear, ready) {
  const socks = new Map(), live = new Set(), mine = `${ID}${id}/${side}`, yours = `${ID}${id}/${side === 'h' ? 'g' : 'h'}`; let on = false, best = null
  const lock = crypto.subtle.importKey('raw', Uint8Array.from(atob(key), c => c.charCodeAt(0)), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const open = async (b, ws) => { try { const p = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await lock, b.slice(12)))); best = ws; hear(p) } catch {} }
  const dial = ([url, user, pass], wait = 1000) => {
    if (!on) return
    let ws, rest = new Uint8Array(0), ping; try { ws = new WebSocket(url, 'mqtt') } catch { return }
    ws.binaryType = 'arraybuffer'; socks.set(url, ws)
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, user ? 0xC2 : 2, 0, 60, ...str('om' + random()), ...user ? [...str(user), ...str(pass)] : []]))
    ws.onmessage = ({ data }) => {
      const more = new Uint8Array(data), b = new Uint8Array(rest.length + more.length); b.set(rest); b.set(more, rest.length); let at = 0
      while (at + 2 <= b.length) {                                                         // 한 번에 여러 말이 오거나 말이 잘려 올 수 있다
        let n = 0, k = at + 1, m = 1; while (k < b.length && b[k] & 128) { n += (b[k++] & 127) * m; m *= 128 } if (k >= b.length) break
        n += b[k++] * m; if (k + n > b.length) break
        const type = b[at] >> 4, body = b.slice(k, k + n); at = k + n
        if (type === 2) body[1] ? ws.close() : ws.send(packet(0x82, [0, 1, ...str(mine), 0]))
        if (type === 9) { live.add(ws); wait = 1000; ping = setInterval(() => ws.readyState === 1 && ws.send(new Uint8Array([0xC0, 0])), 30000); ready() }
        if (type === 3) open(body.slice(2 + (body[0] << 8 | body[1])), ws)
      }
      rest = b.slice(at)
    }
    ws.onclose = () => { clearInterval(ping); live.delete(ws); if (best === ws) best = null; if (socks.get(url) === ws) { socks.delete(url); setTimeout(() => socks.has(url) || dial([url, user, pass], Math.min(wait * 2, 15000)), wait) } }
  }
  const shut = () => { for (const ws of socks.values()) { ws.onclose?.(); ws.onclose = null; ws.close() } socks.clear(); live.clear() }
  return {                                                                                 // 친구의 말이 들려온 서버로 답하고, 답이 없으면 모든 서버로 다시 보낸다
    open() { if (on) return; on = true; (local().posts ?? POSTS).forEach(a => dial(a)) }, close() { on = false; shut() }, again() { if (!on) return; on = false; shut(); this.open() },
    async send(p, all) { if (!live.size) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock, enc.encode(JSON.stringify(p)))), m = packet(0x30, [...str(yours), ...iv, ...c]); for (const ws of all || !best ? live : [best]) try { ws.send(m) } catch {} }
  }
}

// ── 줄 ── 두 사람 사이의 말. n은 번호, a는 '여기까지 받았다', q는 '듣고 있니', bye는 '나간다'.
// near는 바로 이어졌을 때만 있는 길이고, far는 그 길이 없을 때 여는 돌아가는 길이다. 창끼리 이은 줄에는 near만 있다.
// hush(true)는 친구 화면이 13초 동안 조용할 때, hush(false)는 다시 들릴 때 부른다. 60초(LOST)가 지나면 나간 것으로 친다.
function line(hear, lost, id, key, side, hush = () => {}) {
  const out = new Map(), held = new Map(), born = Date.now(); let near = null, sent = 0, got = 0, owe = false, dead = false, heard = false, last = born, tick = born, said = born, direct = born, away = 0, mute = false
  const far = key ? detour(id, key, side, p => take(p), () => out.size ? flush() : put({ q: 1 }, true)) : null, flush = () => { for (const x of out.values()) put(x.p, true) }
  const put = (p, both) => { p.a = got; owe = false; said = Date.now(); if (near) try { near.send(p) } catch {} if (!near || both) far?.send(p, both) }
  const send = d => { if (dead) return; const p = { n: ++sent, d }; out.set(sent, { p, t: Date.now() }); put(p) }
  const drop = () => { const c = near; near = null; c?.close?.() }
  const bye = () => put({ bye: 1 }, true)
  const end = () => { if (dead) return; dead = true; clearInterval(clock); removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', seen); setTimeout(() => { drop(); far?.close() }, 400); lost() }
  const take = (p, road) => {
    if (dead || !p || typeof p !== 'object') return
    last = Date.now(); if (road && road === near) direct = last
    if (mute) hush(mute = false)
    if (!heard) { heard = true; flush() }                                                  // 친구가 이제 막 들리면 그동안 못 들은 말을 바로 다시 보낸다
    if (p.bye) return end()
    for (const n of out.keys()) if (n <= p.a) out.delete(n)
    if (p.n || p.q) { owe = true; setTimeout(() => { if (owe && !dead) put({}) }, 250) }
    if (p.n > got && held.size < 400) held.set(p.n, p.d)
    while (!dead && held.has(got + 1)) { const d = held.get(++got); held.delete(got); if (d && typeof d.k === 'string' && d.k.length <= 40) hear(d) }
  }
  const clock = setInterval(() => {
    const now = Date.now(); if (now - tick > 12000) last = direct = now; tick = now        // 내 화면이 잠들었다 깼으면 친구가 나간 것으로 세지 않는다
    if (now - last > LOST && (got || side === 'h')) return end()
    if (!mute && got && now - last > QUIET) hush(mute = true)
    if (near?.shaky && now - direct > 11000) drop()                                       // 소리 없이 끊긴 길은 버리고 돌아서 간다
    if (!near) { if (now - born > 800) far?.open() } else if (now - near.since > 20000) far?.close()   // 바로 이어져서 잘 가면 돌아가는 길은 닫아 둔다
    const late = [...out.values()].filter(x => now - x.t > 2500).slice(0, 30), pace = near ? 4000 : 8000
    for (const x of late) { x.t = now; put(x.p, true) }                                    // 답이 없는 말은 두 길로 다시 보낸다
    if (!late.length && got && now - last > pace && now - said > pace) put({ q: 1 })
  }, 500)
  const seen = () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 4000) far?.again() }   // 다른 앱에 다녀오면 끊긴 줄 모르고 있을 수 있다
  addEventListener('pagehide', bye); document.addEventListener('visibilitychange', seen); if (ONLY) far?.open()
  return {
    send, take, close() { if (dead) return; bye(); end() }, get near() { return !!near }, get met() { return got > 0 },
    road(r) { near = r },                                                                  // 창끼리 잇는 길
    join(conn) {                                                                           // WebRTC로 바로 가는 길
      const r = { shaky: true, since: 0, send: p => conn.send(p), close: () => conn.close() }, off = () => { if (near === r) near = null }
      conn.on('open', () => { if (dead) return conn.close(); near = r; r.since = direct = Date.now(); for (const x of out.values()) put(x.p) }); conn.on('data', p => take(p, r)); conn.on('close', off); conn.on('error', off)
    }
  }
}

// ── 공개 서버에 붙어 있기 ── 휴대폰에서 카톡에 다녀오거나 와이파이가 바뀌면 끊긴다. 같은 이름으로 다시 붙는다.
async function station(base, id, { call, online, missing }) {
  await script(base + 'peerjs.min.js'); const peer = new Peer(id, options()); let open = false, hung = 0, away = 0
  const again = () => {
    if (!open || peer.destroyed || peer.open) return void (hung = 0)
    if (!peer.disconnected) { if (++hung < 3) return; hung = 0; peer.disconnect() }        // 다시 붙다가 멈춰 있으면 처음부터 붙는다
    try { peer.reconnect() } catch {}
  }
  const fresh = () => { if (open && !peer.destroyed && !peer.disconnected) peer.disconnect(); again() }
  const seen = () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 4000) fresh(); else again() }   // 오래 나갔다 오면 끊긴 줄 모르고 있을 수 있다
  const retry = setInterval(again, 2500), close = () => { clearInterval(retry); document.removeEventListener('visibilitychange', seen); removeEventListener('online', fresh); peer.destroy() }
  document.addEventListener('visibilitychange', seen); addEventListener('online', fresh)
  peer.on('connection', conn => call?.(conn)); peer.on('disconnected', () => online?.(false))
  try {
    await new Promise((ok, no) => {
      const slow = setTimeout(() => no(bad('network')), 12000)
      peer.on('open', () => { if (open) return online?.(true); open = true; clearTimeout(slow); ok() })
      peer.on('error', e => { if (!open) { clearTimeout(slow); no(e) } else if (e.type === 'peer-unavailable') missing?.() })   // 한 번 붙은 뒤의 오류는 다시 붙으면 그만이다
    })
  } catch (e) { close(); throw e }
  return { close, call: (to, metadata) => peer.open ? peer.connect(to, { reliable: true, serialization: 'json', metadata }) : null }
}
const twice = async f => { try { return await f() } catch (e) { if (['browser-incompatible', 'unavailable-id'].includes(e.type)) throw e; await new Promise(ok => setTimeout(ok, 1200)); return f() } }

// ── 우편함 ── 누가(from) 약속한 이름(k)으로 보낸 값을 받는다. 먼저 온 값은 물을 때까지 보관한다.
export function mailbox(seat) {
  const box = new Map(), asked = new Map(), hear = new Map(); let dead = false
  const net = {
    seat, on: (k, f) => hear.set(k, f), send() {}, close() {},
    take(k, from, v) { if (hear.has(k)) return hear.get(k)(v, from); const id = `${from}@${k}`; if (asked.has(id)) { asked.get(id).ok(v); asked.delete(id) } else if (box.size < 800) box.set(id, v) },
    wait(k, from) { const id = `${from}@${k}`; if (box.has(id)) { const v = box.get(id); box.delete(id); return Promise.resolve(v) } return dead ? Promise.reject(new Error('lost')) : new Promise((ok, no) => asked.set(id, { ok, no })) },
    pending: from => [...asked.keys()].filter(id => id.startsWith(from + '@')).map(id => id.slice(id.indexOf('@') + 1)),
    die() { if (dead) return; dead = true; for (const a of asked.values()) a.no(new Error('lost')); asked.clear(); net.onlost?.() }
  }
  return net
}

// ── 방 만들기 ── 코드가 정해지면 ready(net)을 부른다. 시작은 net.begin().
export async function hostRoom(base, me, ready, tries = 4) {
  const c = code(), net = mailbox(0), guests = new Set(), lines = new Map(), over = new Set(); let game = 0, playing = false, rematch = false, channel, st
  const crew = () => [...guests].filter(g => !g.gone)
  const names = () => { const out = []; for (const n of [me.name, ...crew().map(g => g.name)]) { let x = n, i = 2; while (out.includes(x)) x = n.slice(0, 7) + i++; out.push(x) } return out }
  const tell = () => { const all = names(); net.onpeople?.(all); crew().forEach((g, i) => g.w.send({ k: 'crew', v: { names: all, you: i + 1 } })) }
  const pass = (k, s, v) => { for (const g of guests) if (!g.gone && g.seat && g.seat !== s) g.w.send({ k, s, v }) }

  const enter = (id, key, gone) => {
    const g = { name: null, seat: 0, gone: false }
    return g.w = line(({ k, v }) => {
      if (!g.name) {
        if (k !== 'hello') return
        if (v?.mark !== me.mark) { g.w.send({ k: 'old' }); return net.onold?.() }
        if (playing) return g.w.send({ k: 'busy' })
        if (crew().length >= MOST - 1) return g.w.send({ k: 'full' })
        g.name = me.tidy(v.name); guests.add(g); return tell()
      }
      if (k === 'again') { if (playing) rematch = true; else net.begin(); return }
      if (playing && g.seat) { pass(k, g.seat, v); net.take(k, g.seat, v) }
    }, () => {
      gone(); if (!guests.has(g)) return
      g.gone = true; if (!playing || !g.seat) { guests.delete(g); return tell() }
      if (!crew().some(x => x.seat)) return net.die()                                   // 혼자 남았다
      net.onquiet?.(g.seat, false); pass('left', 0, g.seat); net.onleft?.(g.seat); for (const k of net.pending(g.seat)) fill(k, g.seat)
    }, id, key, 'h', on => { if (!playing || !g.seat || g.gone) return; net.onquiet?.(g.seat, on); pass('quiet', g.seat, on) })
  }
  const find = (id, key) => { if (!lines.has(id) && !over.has(id) && lines.size < 20) lines.set(id, enter(id, key, () => { lines.delete(id); over.add(id) })); return lines.get(id) }
  // 판 중간에 나간 사람의 차례는 방장 화면의 컴퓨터가 대신 정해서 모두에게 알린다.
  const fill = (k, s) => { if (/(next|again)$/.test(k)) return; const v = net.ghost(k); pass(k, s, v); net.take(k, s, v) }
  const wait = net.wait; net.wait = (k, s) => { const p = wait(k, s); if (net.pending(s).includes(k) && [...guests].some(g => g.gone && g.seat === s)) fill(k, s); return p }

  net.code = c; net.host = true; net.names = names; net.send = (k, v) => pass(k, 0, v)
  net.begin = () => {
    if (playing) return; for (const g of guests) if (g.gone) guests.delete(g); if (!guests.size) return
    playing = true; rematch = false; const all = names(), seed = Math.random().toString(36).slice(2); game++
    crew().forEach((g, i) => { g.seat = i + 1 }); crew().forEach(g => g.w.send({ k: 'start', s: 0, v: { seat: g.seat, names: all, seed, game } })); net.take('start', 0, { seat: 0, names: all, seed, game })
  }
  net.over = () => { playing = false; if (rematch) net.begin() }
  net.close = () => { for (const l of [...lines.values()]) l.close(); setTimeout(() => { channel?.close(); st.close() }, 400) }

  try {
    st = await twice(() => station(base, ID + c, {
      online: v => net.ononline?.(v),
      call: conn => {                                                                       // 바로 이어지기 전이라도 두드린 사람과 열쇠는 여기서 안다
        const { line: id, key } = conn.metadata ?? {}; if (!id) return conn.on('open', () => { conn.send({ k: 'old' }); net.onold?.() })     // 예전 버전의 화면
        const l = find(String(id), typeof key === 'string' && key.length === 24 ? key : null); l ? ONLY || l.join(conn) : conn.close()
      }
    }))
  } catch (e) { if (e.type === 'unavailable-id' && tries) return hostRoom(base, me, ready, tries - 1); throw e }
  if (window.BroadcastChannel) {
    channel = new BroadcastChannel(ID + c)
    channel.onmessage = ({ data: { from, to, p, knock } }) => { if (to !== 'host') return; if (!knock) return lines.get(from)?.take(p); find(from)?.road({ send: q => channel.postMessage({ to: from, p: q }) }); channel.postMessage({ to: from, open: true }) }
  }
  ready(net); return net
}

// ── 들어가기 ── 방장이 잠깐 다른 앱에 가 있으면 방이 안 보이므로, 90초 동안 계속 두드린다.
export async function joinRoom(base, c, me, tell = () => {}) {
  const net = mailbox(0), id = random(), key = newKey(); let l, close = () => {}
  const greet = road => new Promise((ok, no) => {
    l = line(({ k, s, v }) => {
      if (k === 'old' || k === 'full' || k === 'busy') { no(bad(k)); return l.close() }
      if (k === 'crew') { net.crew = v; net.onpeople?.(v.names); return ok(net) }
      if (k === 'quiet') return net.onquiet?.(s, v)
      if (k === 'left') { net.onquiet?.(v, false); return net.onleft?.(v) }
      if (k === 'start') net.seat = v.seat
      net.take(k, s, v)
    }, () => { no(bad('slow')); net.die(); setTimeout(close, 400) }, id, road ? null : key, 'g', on => net.onquiet?.(0, on)); if (road) l.road(road)
    net.send = (k, v) => l.send({ k, v }); net.close = () => l.close(); l.stop = e => { no(e); l.close() }
    l.send({ k: 'hello', v: { mark: me.mark, name: me.name } })
  })
  // 같은 브라우저의 다른 창에 방이 있는지 먼저 본다
  if (window.BroadcastChannel && !ONLY) {
    const channel = new BroadcastChannel(ID + c)
    const found = await new Promise(ok => { channel.onmessage = ({ data }) => { if (data.to !== id) return; data.open ? ok(true) : l?.take(data.p) }; channel.postMessage({ from: id, to: 'host', knock: true }); setTimeout(() => ok(false), 400) })
    if (found) { close = () => channel.close(); return greet({ send: p => channel.postMessage({ from: id, to: 'host', p }) }) }
    channel.close()
  }
  const host = ID + c, stop = () => l.stop(new Error('stop')); let absent = false, calls = 0, conn
  const st = await twice(() => station(base, ID + 'g' + id, { missing: () => { absent = true; if (l && !l.met) tell(stop) } }))
  // 방장을 만날 때까지 3초마다 두드린다. 만난 뒤에는 바로 가는 길을 두 번 더 뚫어 보고, 안 되면 돌아가는 길로 계속한다.
  const knock = () => { if (l.near || l.met && calls > 3) return; const next = st.call(host, { line: id, key }); if (!next) return; if (l.met) calls++; const was = conn; conn = next; l.join(next); if (was && !was.open) setTimeout(() => was.open || was.close(), 6000) }
  const joined = greet(), timers = [setInterval(() => { if (!l.met) knock() }, 3000), setInterval(() => { if (l.met) knock() }, 12000), setTimeout(() => { if (!l.met) tell(stop) }, 9000), setTimeout(() => { if (!l.met) l.stop(bad(absent ? 'peer-unavailable' : 'slow')) }, 90000)]
  knock(); close = () => { timers.forEach(clearInterval); st.close() }
  return joined
}
export const trouble = e => ({ 'peer-unavailable': '그런 방이 없어요. 코드가 맞는지, 친구가 방을 닫지 않았는지 확인해 주세요.', slow: '방장 화면에서 답이 없어요. 두 화면을 모두 새로고침하고 방을 다시 만들어 보세요. 그래도 안 되면 와이파이를 끄고 휴대폰 데이터로 해 보세요.', full: `이미 ${MOST}명이 다 찼어요. 새 방을 만들어 보세요.`, busy: '지금 한 판 하고 있어요. 끝난 뒤에 다시 들어가 보세요.', old: '두 화면의 문제가 서로 달라요. 둘 다 새로고침한 뒤 다시 들어와 주세요.', 'browser-incompatible': '이 브라우저에서는 친구 방을 쓸 수 없어요. 크롬이나 사파리로 열어 주세요.' })[e?.type] ?? '방을 찾아 주는 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'
