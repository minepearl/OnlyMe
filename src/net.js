// 친구 방의 연결. 방장을 가운데 두고 네 명까지 WebRTC로 바로 이어지고, 게임 서버는 없다.
// 코드로 서로를 찾는 순간에만 PeerJS의 무료 공개 서버를 쓴다. 바로 못 잇는 인터넷이면 PeerJS에 기본으로 들어 있는 중계 서버(TURN)를 지나는데, 내용은 브라우저끼리 잠근 채다.
// 같은 브라우저의 다른 창끼리는 인터넷을 거치지 않고 BroadcastChannel로 잇는다.
const ID = 'onlyme-gr27-', LOST = 60000
export const MOST = 4
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s) })
const options = () => { try { return JSON.parse(document.body.dataset.broker || '{}') } catch { return {} } }   // 시험할 때만 다른 서버를 쓴다
export const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000)
const bad = type => Object.assign(new Error(type), { type })

// ── 연결 하나 ──
function wire(conn, hear, lost) {
  let dead = false, last = Date.now(), tick = last
  const send = d => { try { conn.send(d) } catch {} }, bye = () => send({ k: 'bye' })
  const end = () => { if (dead) return; dead = true; clearInterval(beat); removeEventListener('pagehide', bye); lost() }
  const beat = setInterval(() => {
    const now = Date.now(); if (now - tick > 12000) last = now; tick = now   // 내 화면이 잠들었다 깼으면 친구가 나간 것으로 세지 않는다
    send({ k: 'beat' }); if (now - last > LOST) end()
  }, 4000)
  conn.on('data', d => { last = Date.now(); if (dead || !d || typeof d.k !== 'string' || d.k.length > 40 || d.k === 'beat') return; d.k === 'bye' ? end() : hear(d) })
  conn.on('close', end); conn.on('error', end); addEventListener('pagehide', bye)
  return { send, close() { bye(); setTimeout(() => { end(); try { conn.close() } catch {} }, 200) } }
}
// 같은 브라우저의 창끼리 쓰는 연결. PeerJS 연결과 같은 모양으로 맞춘다.
function tab(channel, me, to) {
  const hear = {}, conn = { on: (k, f) => { (hear[k] ??= []).push(f) }, fire: (k, v) => hear[k]?.forEach(f => f(v)), send: d => channel.postMessage({ from: me, to, d }), close: () => channel.postMessage({ from: me, to, shut: true }) }
  return conn
}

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
// 휴대폰에서 링크를 보내러 카톡에 다녀오면 서버와 연결이 끊긴다. 방을 없애지 않고 같은 코드로 다시 붙는다.
export async function hostRoom(base, me, ready, tries = 4) {
  await script(base + 'peerjs.min.js'); const c = code(), peer = new Peer(ID + c, options()); let away = 0, open = false, hung = 0, game = 0, playing = false, rematch = false, channel
  const net = mailbox(0), guests = new Set(), wires = new Set(), tabs = new Map(), crew = () => [...guests].filter(g => !g.gone)
  const names = () => { const out = []; for (const n of [me.name, ...crew().map(g => g.name)]) { let x = n, i = 2; while (out.includes(x)) x = n.slice(0, 7) + i++; out.push(x) } return out }
  const tell = () => { const all = names(); net.onpeople?.(all); crew().forEach((g, i) => g.w.send({ k: 'crew', v: { names: all, you: i + 1 } })) }
  const pass = (k, s, v) => { for (const g of guests) if (!g.gone && g.seat && g.seat !== s) g.w.send({ k, s, v }) }

  const enter = conn => {
    const g = { name: null, seat: 0, gone: false }
    g.w = wire(conn, ({ k, v }) => {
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
      wires.delete(g.w); if (!guests.has(g)) return
      g.gone = true; if (!playing || !g.seat) { guests.delete(g); return tell() }
      if (!crew().some(x => x.seat)) return net.die()                                   // 혼자 남았다
      pass('left', 0, g.seat); net.onleft?.(g.seat); for (const k of net.pending(g.seat)) fill(k, g.seat)
    }); wires.add(g.w)
  }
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

  const again = () => {
    if (!open || peer.destroyed || peer.open) return void (hung = 0)
    if (!peer.disconnected) { if (++hung < 3) return; hung = 0; peer.disconnect() }     // 다시 붙다가 멈춰 있으면 처음부터 붙는다
    try { peer.reconnect() } catch {}
  }
  const seen = () => { if (document.hidden) { away = Date.now(); return } if (open && !guests.size && !peer.disconnected && away && Date.now() - away > 15000 && !Object.values(peer.connections).flat().length) peer.disconnect(); again() }   // 오래 나갔다 오면 끊긴 줄 모르고 있을 수 있다
  const retry = setInterval(again, 2500), quit = () => { clearInterval(retry); document.removeEventListener('visibilitychange', seen); channel?.close(); setTimeout(() => peer.destroy(), 400) }
  document.addEventListener('visibilitychange', seen); net.close = () => { for (const w of wires) w.close(); quit() }
  if (window.BroadcastChannel) {
    channel = new BroadcastChannel(ID + c)
    channel.onmessage = ({ data: { from, to, d, knock, shut } }) => {
      if (knock && open) { const conn = tab(channel, 'host', from); tabs.set(from, conn); channel.postMessage({ from: 'host', to: from, open: true }); return enter(conn) }
      if (to === 'host') shut ? tabs.get(from)?.fire('close') : tabs.get(from)?.fire('data', d)
    }
  }
  try {
    await new Promise((ok, no) => {
      peer.on('open', () => { if (open) return net.ononline?.(true); open = true; ok() })
      peer.on('disconnected', () => net.ononline?.(false))
      peer.on('connection', conn => { let met = false; conn.on('open', () => { if (!met) { met = true; enter(conn) } }) })   // PeerJS는 open을 가끔 두 번 알린다
      peer.on('error', e => { if (!open) no(e) })   // 한 번 열린 방은 오류가 나도 닫지 않고 다시 붙는다
    })
  } catch (e) { quit(); if (e.type === 'unavailable-id' && tries) return hostRoom(base, me, ready, tries - 1); throw e }
  ready(net); return net
}

// ── 들어가기 ── 방장이 잠깐 다른 앱에 가 있으면 방이 안 보이므로, 90초 동안 계속 두드린다.
export async function joinRoom(base, c, me, tell = () => {}) {
  const net = mailbox(0); let w, close = () => {}
  const greet = conn => new Promise((ok, no) => {
    w = wire(conn, ({ k, s, v }) => {
      if (k === 'old' || k === 'full' || k === 'busy') return no(bad(k))
      if (k === 'crew') { net.crew = v; net.onpeople?.(v.names); return ok(net) }
      if (k === 'left') return net.onleft?.(v)
      if (k === 'start') net.seat = v.seat
      net.take(k, s, v)
    }, () => { no(bad('slow')); net.die(); close() })
    net.send = (k, v) => w.send({ k, v }); net.close = () => { w.close(); setTimeout(close, 400) }; w.send({ k: 'hello', v: { mark: me.mark, name: me.name } })
  })
  // 같은 브라우저의 다른 창에 방이 있는지 먼저 본다
  if (window.BroadcastChannel) {
    const channel = new BroadcastChannel(ID + c), my = Math.random().toString(36).slice(2), conn = tab(channel, my, 'host')
    const found = await new Promise(ok => { channel.onmessage = ({ data }) => { if (data.to !== my) return; if (data.open) return ok(true); data.shut ? conn.fire('close') : conn.fire('data', data.d) }; channel.postMessage({ from: my, knock: true }); setTimeout(() => ok(false), 500) })
    if (found) { close = () => channel.close(); try { return await greet(conn) } catch (e) { channel.close(); throw e } }
    channel.close()
  }
  await script(base + 'peerjs.min.js'); const peer = new Peer(options()), until = Date.now() + 90000; let slow, next, tried = 0; close = () => peer.destroy()
  try {
    const conn = await new Promise((ok, no) => {
      const stuck = () => { if (tried < 3) return knock(); no(bad('slow')) }                // 두 번까지 다시 두드린다. 먼저 열린 쪽을 쓴다
      const knock = () => {
        const conn = peer.connect(ID + c, { reliable: true, serialization: 'json' }); clearTimeout(slow); slow = setTimeout(stuck, [5000, 8000, 25000][tried++])
        conn.on('error', () => { clearTimeout(slow); stuck() })             // 인터넷이 막혀 있으면 25초를 다 기다리지 않는다
        conn.on('open', () => ok(conn))
      }
      peer.on('open', knock)
      peer.on('error', e => { if (e.type !== 'peer-unavailable' || Date.now() > until) return no(e); clearTimeout(slow); tried = 0; tell(() => no(new Error('stop'))); next = setTimeout(knock, 1500) })
    })
    clearTimeout(slow); clearTimeout(next); return await greet(conn)
  } catch (e) { peer.destroy(); throw e } finally { clearTimeout(slow); clearTimeout(next) }
}
export const trouble = e => ({ 'peer-unavailable': '그런 방이 없어요. 코드가 맞는지, 친구가 방을 닫지 않았는지 확인해 주세요.', slow: '두 기기를 잇지 못했어요. 같은 컴퓨터라면 같은 브라우저의 새 창으로 열어 보세요. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보세요. 그래도 안 되면 각자 오늘의 방을 하고 단톡방 내기로 겨룰 수 있어요.', full: `이미 ${MOST}명이 다 찼어요. 새 방을 만들어 보세요.`, busy: '지금 한 판 하고 있어요. 끝난 뒤에 다시 들어가 보세요.', old: '두 화면의 문제가 서로 달라요. 둘 다 새로고침한 뒤 다시 들어와 주세요.', 'browser-incompatible': '이 브라우저에서는 친구 방을 쓸 수 없어요. 크롬이나 사파리로 열어 주세요.' })[e?.type] ?? '방을 찾아 주는 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'
