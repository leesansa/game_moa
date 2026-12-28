import { mdhm, remaining } from '@/lib/date'

// 리딤코드 만료일. "3일 남음"부터 붉은색으로 알린다.
export function CodeExpiry({ at, now }: { at: string | null; now: number }) {
  if (!at) return <span className="inline-flex rounded-md bg-soft px-2 py-1 text-xs leading-4 font-semibold text-muted">만료일 미공개</span>
  const soon = Date.parse(at) - now < 4 * 864e5
  return (
    <span className={`inline-flex flex-wrap gap-x-1.5 rounded-md px-2 py-1 text-sm leading-5 font-bold tabular-nums ${soon ? 'bg-alert-soft text-alert' : 'bg-soft text-accent'}`}>
      <span>{mdhm(at)}까지</span><span>{remaining(at, now)}</span>
    </span>
  )
}
