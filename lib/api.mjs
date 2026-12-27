import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

export class QuotaError extends Error {}

// GenRank.com API v2 클라이언트. 받은 응답은 디스크에 두고 같은 주에는 다시 부르지 않는다.
export class GenRank {
  constructor({ key, base = 'https://www.genrank.com/api/v2', cacheDir = '.cache', log = console.log, sleep } = {}) {
    if (!key) throw new Error('GENRANK_API_KEY가 없어요. .env.example을 보고 환경변수로 넣어 주세요.')
    Object.assign(this, { key, base, cacheDir, log, calls: 0 })
    this.sleep = sleep ?? (ms => new Promise(r => setTimeout(r, ms)))
  }

  async get(route, params = {}, { week } = {}) {
    const url = new URL(this.base + route)
    url.searchParams.set('language', 'ko')
    for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v)
    const id = createHash('sha1').update(url.pathname + url.search).digest('hex')
    const file = week && path.join(this.cacheDir, week, id + '.json')
    if (file) try { return JSON.parse(await readFile(file, 'utf8')) } catch {}

    for (let attempt = 0; attempt < 5; attempt++) {
      let res
      try {
        res = await fetch(url, { headers: { Authorization: `Bearer ${this.key}` }, signal: AbortSignal.timeout(30_000) })
      } catch (e) { await this.sleep(2000 * 2 ** attempt); this.last = e; continue }
      this.calls++
      if (res.ok) {
        const body = await res.json()
        // 늦은 응답 대신 온 옛 응답은 저장하지 않는다. 다음 실행 때 새로 받는다.
        if (file && !res.headers.get('x-genrank-stale')) {
          await mkdir(path.dirname(file), { recursive: true })
          await writeFile(file, JSON.stringify(body))
        }
        if (res.headers.get('x-ratelimit-remaining') === '0') {
          const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now()
          if (reset > 0) await this.sleep(Math.min(reset, 60_000) + 500)
        }
        return body
      }
      const err = await res.json().catch(() => ({}))
      if (err.code === 'QUOTA_EXCEEDED') throw new QuotaError(err.error ?? '오늘 또는 이번 달 호출 한도를 다 썼어요.')
      if (res.status === 404) return null
      if (res.status === 429 || res.status === 503) {
        const wait = Number(res.headers.get('retry-after') ?? 10)
        this.log(`  ${res.status}: ${wait}초 기다려요`)
        await this.sleep(Math.min(wait, 90) * 1000 + 500); this.last = new Error(err.error); continue
      }
      throw new Error(`${route} ${res.status} ${err.code ?? ''} ${err.error ?? ''}`)
    }
    throw new Error(`${route} 응답을 받지 못했어요: ${this.last?.message ?? ''}`)
  }
}
