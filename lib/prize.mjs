// 벌칙을 어디서 살지. 벌칙마다 GenRank.com 질문 하나를 붙이고, AI 여섯이 먼저 말한 가게를 센다.
import { inOrder } from './puzzle.mjs'

export const PRIZE_QUESTIONS = { coffee: 'cafes-transactional-general', chicken: 'restaurant-brands-best-general', snack: 'convenience-store-desserts' }

// → { slug, text, shops: [{ name, first: 먼저 말한 AI 수, said: 말한 AI 수 }] }
export function countShops(result) {
  const shops = new Map(), heard = (result?.responses ?? []).filter(r => r.status === 'ok').map(r => inOrder(r)).filter(l => l.length)
  for (const list of heard) list.forEach((e, i) => { const s = shops.get(e.key) ?? { name: e.name, first: 0, said: 0 }; s.said++; s.first += i === 0; shops.set(e.key, s) })
  const top = [...shops.values()].filter(s => s.said >= 2 && s.name.length <= 12).sort((a, b) => b.first - a.first || b.said - a.said).slice(0, 4)
  return top.length ? { slug: result.question.slug, text: result.question.text, asked: heard.length, shops: top } : null
}

export async function fetchPrizes(api, week) {
  const slugs = Object.values(PRIZE_QUESTIONS), page = await api.get('/questions/results', { slugs: slugs.join(',') }, { week }), out = {}
  for (const [key, slug] of Object.entries(PRIZE_QUESTIONS)) {
    const r = page?.results?.find(x => x.question?.slug === slug), shops = r && (!r.week_start || r.week_start === week) && countShops(r)
    if (shops) out[key] = shops
  }
  return out
}
