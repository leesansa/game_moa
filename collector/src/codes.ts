import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getJson } from './hoyolab.ts'

// 리딤코드: 공지에는 코드가 거의 실리지 않아, 코드가 살아 있는지 매일 확인해 주는 비공식 공개 API hoyo-codes를 읽는다.
// https://github.com/seriaati/hoyo-codes 만료일은 주지 않고, 특정 지역에서만 되는 코드가 섞일 수 있다.
export type RedeemCode = { code: string; rewards: string }

const Response = z.object({ codes: z.array(z.object({ code: z.string(), status: z.string(), rewards: z.string().nullish() })) })

export function parseCodes(json: unknown): RedeemCode[] {
  const found = new Map<string, RedeemCode>()
  for (const c of Response.parse(json).codes) {
    const code = c.code.trim().toUpperCase()
    if (c.status === 'OK' && /^[A-Z0-9]{4,30}$/.test(code) && !found.has(code)) found.set(code, { code, rewards: (c.rewards ?? '').trim() })
  }
  // 상시 코드가 늘 있어서 0개는 API 이상으로 본다. 그대로 저장하면 기존 코드가 모두 꺼진다.
  if (!found.size) throw new Error('쓸 수 있는 리딤코드가 하나도 없음')
  return [...found.values()]
}

export const fetchCodes = async (url: string) => parseCodes(await getJson(url))

// 저장하고 새로 생긴 코드 수를 돌려준다. 이번 목록에 없는 코드는 만료된 것으로 보고 끈다.
export async function saveCodes(db: SupabaseClient, gameId: number, codes: RedeemCode[], at = new Date().toISOString()): Promise<number> {
  const old = await db.from('redeem_codes').select('code').eq('game_id', gameId)
  if (old.error) throw new Error(`redeem_codes 조회: ${old.error.message}`)
  const known = new Set(old.data.map((r) => r.code as string))
  const saved = await db
    .from('redeem_codes')
    .upsert(codes.map((c) => ({ game_id: gameId, code: c.code, rewards: c.rewards, is_active: true, last_seen_at: at })), { onConflict: 'game_id,code' })
  if (saved.error) throw new Error(`redeem_codes 저장: ${saved.error.message}`)
  const off = await db.from('redeem_codes').update({ is_active: false }).eq('game_id', gameId).lt('last_seen_at', at)
  if (off.error) throw new Error(`redeem_codes 만료 처리: ${off.error.message}`)
  return codes.filter((c) => !known.has(c.code)).length
}
