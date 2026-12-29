// 친구 방의 연결. 두 브라우저가 WebRTC로 바로 이어지고, 게임 서버는 없다.
// 코드로 서로를 찾는 순간에만 PeerJS의 무료 공개 서버를 쓴다. 바로 못 잇는 인터넷이면 PeerJS에 기본으로 들어 있는 중계 서버(TURN)를 지나는데, 내용은 브라우저끼리 잠근 채다.
const ID = 'onlyme-gr27-', LOST = 40000
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s) })
const options = () => { try { return JSON.parse(document.body.dataset.broker || '{}') } catch { return {} } }   // 시험할 때만 다른 서버를 쓴다
export const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000)

// 약속한 이름(k)으로 값(v)을 주고받는다. 먼저 온 값은 물을 때까지 보관한다.
function link(conn, seat, peer) {
  const box = new Map(), asked = new Map(), hear = new Map(); let dead = false, last = Date.now()
  const beat = setInterval(() => { try { conn.send({ k: 'beat' }) } catch {} if (Date.now() - last > LOST) lost() }, 4000)
  const lost = () => { if (dead) return; dead = true; clearInterval(beat); for (const [, a] of asked) a.no(new Error('lost')); net.onlost?.(); setTimeout(() => peer.destroy(), 500) }
  conn.on('data', d => {
    last = Date.now(); if (!d || typeof d.k !== 'string' || d.k === 'beat') return
    if (d.k === 'bye') return lost()
    if (hear.has(d.k)) return hear.get(d.k)(d.v)
    if (asked.has(d.k)) { asked.get(d.k).ok(d.v); asked.delete(d.k) } else if (box.size < 200) box.set(d.k, d.v)
  })
  conn.on('close', lost); conn.on('error', lost); addEventListener('pagehide', () => { try { conn.send({ k: 'bye' }) } catch {} })
  const net = {
    seat, send: (k, v) => { try { conn.send({ k, v }) } catch {} }, on: (k, f) => hear.set(k, f),
    wait: k => dead ? Promise.reject(new Error('lost')) : box.has(k) ? Promise.resolve(box.get(k)).finally(() => box.delete(k)) : new Promise((ok, no) => asked.set(k, { ok, no })),
    close: () => { try { conn.send({ k: 'bye' }) } catch {} setTimeout(lost, 200) }
  }
  return net
}
// 방 만들기. 코드가 정해지면 ready로 알리고, 친구가 들어오면 연결을 돌려준다.
export async function hostRoom(base, ready, tries = 4) {
  await script(base + 'peerjs.min.js'); const c = code(), peer = new Peer(ID + c, options())
  const back = () => { if (!document.hidden && peer.disconnected && !peer.destroyed) peer.reconnect() }   // 링크를 보내러 다른 앱에 다녀와도 방이 살아 있게
  const stop = () => { document.removeEventListener('visibilitychange', back); peer.destroy() }
  try {
    return await new Promise((ok, no) => {
      let taken = false; document.addEventListener('visibilitychange', back)
      peer.on('open', () => ready(c, () => { stop(); no(new Error('stop')) }))
      peer.on('connection', conn => conn.on('open', () => { if (taken) { conn.send({ k: 'full' }); return setTimeout(() => conn.close(), 800) } taken = true; document.removeEventListener('visibilitychange', back); ok(link(conn, 0, peer)) }))
      peer.on('error', e => { if (!taken) no(e) })
    })
  } catch (e) { stop(); if (e.type === 'unavailable-id' && tries) return hostRoom(base, ready, tries - 1); throw e }
}
export async function joinRoom(base, c) {
  await script(base + 'peerjs.min.js'); const peer = new Peer(options())
  try {
    return await new Promise((ok, no) => {
      const stuck = () => no(Object.assign(new Error('slow'), { type: 'slow' })), slow = setTimeout(stuck, 25000), fail = e => { clearTimeout(slow); no(e) }
      peer.on('error', fail)
      peer.on('open', () => {
        const conn = peer.connect(ID + c, { reliable: true, serialization: 'json' }), broke = () => { clearTimeout(slow); stuck() }
        conn.on('error', broke)   // 인터넷이 막혀 있으면 25초를 다 기다리지 않는다
        conn.on('open', () => { clearTimeout(slow); peer.off('error', fail); conn.off('error', broke); ok(link(conn, 1, peer)) })
      })
    })
  } catch (e) { peer.destroy(); throw e }
}
export const trouble = e => ({ 'peer-unavailable': '그런 방이 없어요. 코드가 맞는지, 친구가 방을 닫지 않았는지 확인해 주세요.', slow: '두 기기를 잇지 못했어요. 회사나 학교 와이파이는 막혀 있을 수 있어요. 휴대폰 데이터로 바꾸고 새 방에서 다시 해 보세요.', full: '이미 둘이 하고 있는 방이에요. 새 방을 만들어 보세요.', 'browser-incompatible': '이 브라우저에서는 친구 방을 쓸 수 없어요. 크롬이나 사파리로 열어 주세요.' })[e?.type] ?? '방을 찾아 주는 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'
