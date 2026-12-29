// 친구 방의 연결. 두 브라우저가 WebRTC로 바로 이어지고, 게임 서버는 없다.
// 코드로 서로를 찾을 때 PeerJS의 무료 공개 서버를 쓴다. 바로 이어지면 고른 답과 대화는 그 서버를 거치지 않는다.
const ID = 'onlyme-gr27-', LOST = 40000
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s) })
const options = () => { try { return JSON.parse(document.body.dataset.broker || '{}') } catch { return {} } }   // 시험할 때만 다른 서버를 쓴다
export const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000)

// 약속한 이름(k)으로 값(v)을 주고받는다. 먼저 온 값은 물을 때까지 보관한다.
// pipe는 두 기기를 바로 이은 길(direct)이거나, 바로 못 이을 때 서버를 거치는 길(relay)이다.
function link(pipe, seat, peer) {
  const box = new Map(), asked = new Map(), hear = new Map(); let dead = false, last = Date.now()
  const beat = setInterval(() => { pipe.send({ k: 'beat' }); if (Date.now() - last > LOST) lost() }, pipe.pace)
  const lost = () => { if (dead) return; dead = true; clearInterval(beat); for (const [, a] of asked) a.no(new Error('lost')); net.onlost?.(); setTimeout(() => peer.destroy(), 500) }
  pipe.open(d => {
    last = Date.now(); if (!d || typeof d.k !== 'string' || d.k === 'beat') return
    if (d.k === 'bye') return lost()
    if (hear.has(d.k)) return hear.get(d.k)(d.v)
    if (asked.has(d.k)) { asked.get(d.k).ok(d.v); asked.delete(d.k) } else if (box.size < 200) box.set(d.k, d.v)
  }, lost)
  addEventListener('pagehide', () => pipe.send({ k: 'bye' }))
  const net = {
    seat, send: (k, v) => pipe.send({ k, v }), on: (k, f) => hear.set(k, f),
    wait: k => dead ? Promise.reject(new Error('lost')) : box.has(k) ? Promise.resolve(box.get(k)).finally(() => box.delete(k)) : new Promise((ok, no) => asked.set(k, { ok, no })),
    close: () => { pipe.send({ k: 'bye' }); setTimeout(lost, 200) }
  }
  return net
}
const direct = conn => ({ pace: 4000, send: d => { try { conn.send(d) } catch {} }, open: (data, lost) => { conn.on('data', data); conn.on('close', lost); conn.on('error', lost) } })

// 바로 이어지지 않는 인터넷(회사, 학교, 일부 이동통신)에서는 같은 PeerJS 서버를 거쳐 고른 것만 주고받는다.
// 서버가 내용을 읽지 못하게 두 브라우저끼리만 아는 열쇠로 잠근다.
const post = (peer, to, m) => { try { peer.socket.send({ type: 'CANDIDATE', dst: to, payload: { onlyme: m } }) } catch {} }
const mail = (peer, f) => peer.socket.on('message', m => { if (m?.payload?.onlyme) f(m.src, m.payload.onlyme) })
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))), bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
const keys = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey'])
const open = async pair => text(await crypto.subtle.exportKey('raw', pair.publicKey))
async function relay(peer, to, pair, theirs) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' }, key = await crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', bytes(theirs), curve, false, []) }, pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const early = []; let got = d => early.push(d), out = Promise.resolve(), into = Promise.resolve()
  mail(peer, (from, m) => { if (from === to && m.box) into = into.then(async () => got(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(m.iv) }, key, bytes(m.box)))))).catch(() => {}) })
  return { pace: 12000,
    send: d => { out = out.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)); post(peer, to, { iv: text(iv), box: text(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(d)))) }) }).catch(() => {}) },
    open: (data, lost) => { got = data; early.forEach(data); peer.on('disconnected', lost) } }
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
      peer.on('connection', conn => conn.on('open', () => { if (taken) { conn.send({ k: 'full' }); return setTimeout(() => conn.close(), 800) } taken = true; document.removeEventListener('visibilitychange', back); ok(link(direct(conn), 0, peer)) }))
      mail(peer, async (from, m) => {   // 바로 못 이은 친구가 서버를 거쳐 문을 두드린다
        if (!m.knock) return; if (taken) return post(peer, from, { full: 1 })
        taken = true; document.removeEventListener('visibilitychange', back); const pair = await keys(), pipe = await relay(peer, from, pair, m.knock); post(peer, from, { yes: await open(pair) }); ok(link(pipe, 0, peer))
      })
      peer.on('error', e => { if (!taken) no(e) })
    })
  } catch (e) { stop(); if (e.type === 'unavailable-id' && tries) return hostRoom(base, ready, tries - 1); throw e }
}
export async function joinRoom(base, c) {
  await script(base + 'peerjs.min.js'); const peer = new Peer(options())
  try {
    return await new Promise((ok, no) => {
      const to = ID + c, slow = setTimeout(() => no(Object.assign(new Error('slow'), { type: 'slow' })), 25000); let done = false
      const fail = e => { if (done) return; clearTimeout(slow); no(e) }, win = pipe => { done = true; clearTimeout(slow); peer.off('error', fail); ok(link(pipe, 1, peer)) }
      peer.on('error', fail)
      peer.on('open', () => {
        const conn = peer.connect(to, { reliable: true, serialization: 'json' }); let near = false; conn.on('open', () => { if (!done) { near = true; win(direct(conn)) } })
        setTimeout(async () => {   // 7초 안에 바로 이어지지 않으면 서버를 거친다
          if (done || near) return; done = true; conn.close(); const pair = await keys()
          mail(peer, async (from, m) => { if (from !== to) return; if (m.yes) win(await relay(peer, to, pair, m.yes)); if (m.full) { clearTimeout(slow); no(Object.assign(new Error('full'), { type: 'full' })) } })
          post(peer, to, { knock: await open(pair) })
        }, 7000)
      })
    })
  } catch (e) { peer.destroy(); throw e }
}
export const trouble = e => ({ 'peer-unavailable': '그런 방이 없어요. 코드가 맞는지, 친구가 방을 닫지 않았는지 확인해 주세요.', slow: '친구 기기와 이어지지 않았어요. 둘 다 새로고침한 뒤 새 방에서 다시 해 보세요.', full: '이미 둘이 하고 있는 방이에요. 새 방을 만들어 보세요.', 'browser-incompatible': '이 브라우저에서는 친구 방을 쓸 수 없어요. 크롬이나 사파리로 열어 주세요.' })[e?.type] ?? '방을 찾아 주는 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'
