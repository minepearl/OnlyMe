// 친구 방의 연결. 방장을 가운데 두고 네 명까지 이어지고, 게임 서버는 없다. 길은 세 가지다.
//   창끼리: 같은 브라우저의 다른 창이면 BroadcastChannel로 잇는다. 인터넷을 거치지 않는다.
//   돌아서: 코드로 서로를 찾아 주는 PeerJS의 무료 공개 서버를 지나간다. 방을 찾자마자 이 길로 시작하므로, 폰은 LTE이고 컴퓨터는 와이파이여도 이어진다.
//   바로  : 그사이 WebRTC가 이어지면 그때부터는 기기끼리 바로 주고받고, 끊기면 다시 돌아서 간다.
// 어느 길로 가든 말마다 번호를 붙이고 받았다는 답을 기다리므로, 길이 바뀌거나 휴대폰이 잠깐 잠들어도 빠지거나 겹치지 않는다.
const ID = 'onlyme-gr27-', LOST = 60000, ONLY = new URLSearchParams(location.search).get('road')   // 주소에 road=server가 있으면 돌아가는 길만 쓴다 (시험용)
export const MOST = 4
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s) })
const options = () => { try { return JSON.parse(document.body.dataset.broker || '{}') } catch { return {} } }   // 시험할 때만 다른 서버를 쓴다
const random = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('')
export const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000)
const bad = type => Object.assign(new Error(type), { type })

// ── 줄 ── 두 사람 사이의 말. n은 번호, a는 '여기까지 받았다', q는 '듣고 있니', bye는 '나간다'.
// far는 언제나 있는 길로 보내는 함수이고, near는 바로 이어졌을 때만 있는 길이다.
function line(far, hear, lost) {
  const out = new Map(), held = new Map(); let near = null, sent = 0, got = 0, owe = false, dead = false, last = Date.now(), tick = last, said = last, direct = last
  const via = (road, p) => { try { road(p) } catch {} }
  const put = (p, both) => { p.a = got; owe = false; said = Date.now(); if (near) via(p => near.send(p), p); if (!near || both) via(far, p) }
  const send = d => { if (dead) return; const p = { n: ++sent, d }; out.set(sent, { p, t: Date.now() }); put(p) }
  const drop = () => { const c = near; near = null; c?.close() }
  const bye = () => put({ bye: 1 }, true)
  const end = () => { if (dead) return; dead = true; clearInterval(clock); removeEventListener('pagehide', bye); setTimeout(drop, 300); lost() }
  const take = (p, road) => {
    if (dead || !p || typeof p !== 'object') return
    last = Date.now(); if (road && road === near) direct = last
    if (p.bye) return end()
    for (const n of out.keys()) if (n <= p.a) out.delete(n)
    if (p.n || p.q) { owe = true; setTimeout(() => { if (owe && !dead) put({}) }, 250) }
    if (p.n > got && held.size < 400) held.set(p.n, p.d)
    while (!dead && held.has(got + 1)) { const d = held.get(++got); held.delete(got); if (d && typeof d.k === 'string' && d.k.length <= 40) hear(d) }
  }
  const clock = setInterval(() => {
    const now = Date.now(); if (now - tick > 12000) last = direct = now; tick = now        // 내 화면이 잠들었다 깼으면 친구가 나간 것으로 세지 않는다
    if (now - last > LOST && got) return end()
    if (near && now - direct > 11000) drop()                                              // 소리 없이 끊긴 길은 버리고 돌아서 간다
    const late = [...out.values()].filter(x => now - x.t > 2500).slice(0, 30), pace = near ? 4000 : 8000
    for (const x of late) { x.t = now; put(x.p, true) }                                    // 답이 없는 말은 두 길로 다시 보낸다
    if (!late.length && got && now - last > pace && now - said > pace) put({ q: 1 })
  }, 1000)
  addEventListener('pagehide', bye)
  return {
    send, take, close() { if (dead) return; bye(); end() }, get near() { return !!near }, get met() { return got > 0 },
    join(conn) { conn.on('open', () => { if (dead) return conn.close(); near = conn; direct = Date.now() }); conn.on('data', p => take(p, conn)); const off = () => { if (near === conn) near = null }; conn.on('close', off); conn.on('error', off) }
  }
}

// ── 공개 서버에 붙어 있기 ── 휴대폰에서 카톡에 다녀오거나 와이파이가 바뀌면 끊긴다. 같은 이름으로 다시 붙는다.
// PeerJS 서버는 두 사람의 연결 정보를 전해 주는 곳이다. 같은 통로로 게임의 짧은 말도 전한다.
async function station(base, id, { packet, call, online, missing }) {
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
  peer.socket.on('message', m => { if (m.type === 'CANDIDATE' && m.payload?.line) packet(m.src, m.payload.line, m.payload.p) })
  peer.on('connection', conn => call?.(conn)); peer.on('disconnected', () => online?.(false))
  try {
    await new Promise((ok, no) => {
      const slow = setTimeout(() => no(bad('network')), 12000)
      peer.on('open', () => { if (open) return online?.(true); open = true; clearTimeout(slow); ok() })
      peer.on('error', e => { if (!open) { clearTimeout(slow); no(e) } else if (e.type === 'peer-unavailable') missing?.() })   // 한 번 붙은 뒤의 오류는 다시 붙으면 그만이다
    })
  } catch (e) { close(); throw e }
  return { close, post: (to, line, p) => peer.socket.send({ type: 'CANDIDATE', dst: to, payload: { line, p } }), call: (to, line) => peer.connect(to, { reliable: true, serialization: 'json', metadata: { line } }) }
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

  const enter = (far, gone) => {
    const g = { name: null, seat: 0, gone: false }
    return g.w = line(far, ({ k, v }) => {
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
      pass('left', 0, g.seat); net.onleft?.(g.seat); for (const k of net.pending(g.seat)) fill(k, g.seat)
    })
  }
  // 처음 보는 줄은 첫 말(1번)로만 시작한다. 이미 끝난 줄에는 끝났다고 답한다.
  const find = (at, far) => { let l = lines.get(at); if (!l && !over.has(at) && lines.size < 20) { l = enter(far, () => { lines.delete(at); over.add(at) }); lines.set(at, l) } return l }
  const arrive = (at, p, far) => { if (!p) return; if (!lines.has(at) && (p.n !== 1 || over.has(at))) return void (p.bye || far({ bye: 1 })); find(at, far)?.take(p) }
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
      packet: (from, id, p) => arrive(from + '/' + id, p, q => st.post(from, id, q)), online: v => net.ononline?.(v),
      call: conn => {
        const id = conn.metadata?.line; if (!id) return conn.on('open', () => { conn.send({ k: 'old' }); net.onold?.() })     // 예전 버전의 화면
        find(conn.peer + '/' + id, q => st.post(conn.peer, id, q))?.join(conn)
      }
    }))
  } catch (e) { if (e.type === 'unavailable-id' && tries) return hostRoom(base, me, ready, tries - 1); throw e }
  if (window.BroadcastChannel) {
    channel = new BroadcastChannel(ID + c)
    channel.onmessage = ({ data: { from, to, p, knock } }) => { if (knock) channel.postMessage({ to: from, open: true }); else if (to === 'host') arrive('tab/' + from, p, q => channel.postMessage({ to: from, p: q })) }
  }
  ready(net); return net
}

// ── 들어가기 ── 방장이 잠깐 다른 앱에 가 있으면 방이 안 보이므로, 90초 동안 계속 두드린다.
export async function joinRoom(base, c, me, tell = () => {}) {
  const net = mailbox(0), id = random(); let l, close = () => {}
  const greet = far => new Promise((ok, no) => {
    l = line(far, ({ k, s, v }) => {
      if (k === 'old' || k === 'full' || k === 'busy') { no(bad(k)); return l.close() }
      if (k === 'crew') { net.crew = v; net.onpeople?.(v.names); return ok(net) }
      if (k === 'left') return net.onleft?.(v)
      if (k === 'start') net.seat = v.seat
      net.take(k, s, v)
    }, () => { no(bad('slow')); net.die(); setTimeout(close, 400) })
    net.send = (k, v) => l.send({ k, v }); net.close = () => l.close(); l.stop = e => { no(e); l.close() }
    l.send({ k: 'hello', v: { mark: me.mark, name: me.name } })
  })
  // 같은 브라우저의 다른 창에 방이 있는지 먼저 본다
  if (window.BroadcastChannel && !ONLY) {
    const channel = new BroadcastChannel(ID + c)
    const found = await new Promise(ok => { channel.onmessage = ({ data }) => { if (data.to !== id) return; data.open ? ok(true) : l?.take(data.p) }; channel.postMessage({ from: id, knock: true }); setTimeout(() => ok(false), 400) })
    if (found) { close = () => channel.close(); return greet(p => channel.postMessage({ from: id, to: 'host', p })) }
    channel.close()
  }
  const host = ID + c, stop = () => l.stop(new Error('stop')); let absent = false, calls = 0, conn
  const st = await twice(() => station(base, ID + 'g' + id, { packet: (from, x, p) => { if (from === host && x === id) l?.take(p) }, missing: () => { absent = true; if (l && !l.met) tell(stop) } }))
  // 말은 돌아서 먼저 가고, 그사이 바로 가는 길을 네 번까지 뚫어 본다
  const dig = () => { if (l.near || calls >= 4 || ONLY) return; conn?.close(); conn = st.call(host, id); if (conn) { calls++; l.join(conn) } }   // 서버와 끊겨 있으면 다음 차례에 한다
  const joined = greet(p => st.post(host, id, p)), timers = [setTimeout(dig, 600), setInterval(dig, 12000), setTimeout(() => { if (!l.met) tell(stop) }, 8000), setTimeout(() => { if (!l.met) l.stop(bad(absent ? 'peer-unavailable' : 'slow')) }, 90000)]
  close = () => { timers.forEach(clearInterval); st.close() }
  return joined
}
export const trouble = e => ({ 'peer-unavailable': '그런 방이 없어요. 코드가 맞는지, 친구가 방을 닫지 않았는지 확인해 주세요.', slow: '방장 화면에서 답이 없어요. 두 화면을 모두 새로고침하고 방을 다시 만들어 보세요. 그래도 안 되면 와이파이를 끄고 휴대폰 데이터로 해 보세요.', full: `이미 ${MOST}명이 다 찼어요. 새 방을 만들어 보세요.`, busy: '지금 한 판 하고 있어요. 끝난 뒤에 다시 들어가 보세요.', old: '두 화면의 문제가 서로 달라요. 둘 다 새로고침한 뒤 다시 들어와 주세요.', 'browser-incompatible': '이 브라우저에서는 친구 방을 쓸 수 없어요. 크롬이나 사파리로 열어 주세요.' })[e?.type] ?? '방을 찾아 주는 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'
