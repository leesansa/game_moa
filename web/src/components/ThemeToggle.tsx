'use client'
import { useSyncExternalStore } from 'react'

// 고른 모드는 <html data-theme>과 이 브라우저에 저장한다. 고르지 않으면 기기 설정을 따른다.
const dark = '(prefers-color-scheme: dark)'
const read = () => document.documentElement.dataset.theme ?? (matchMedia(dark).matches ? 'dark' : 'light')
const subscribe = (onChange: () => void) => {
  const media = matchMedia(dark)
  media.addEventListener('change', onChange)
  window.addEventListener('themechange', onChange)
  return () => {
    media.removeEventListener('change', onChange)
    window.removeEventListener('themechange', onChange)
  }
}
const choose = (theme: string) => {
  document.documentElement.dataset.theme = theme
  try { localStorage.setItem('game-moa:theme', theme) } catch {} // 저장이 막혀 있으면 새로고침 전까지만 유지
  window.dispatchEvent(new Event('themechange'))
}

export function ThemeToggle() {
  const current = useSyncExternalStore(subscribe, read, () => '')
  return (
    <div role="group" aria-label="화면 모드" className="inline-flex rounded-full border border-line bg-surface p-1">
      {([['light', '☀', '화이트 모드'], ['dark', '☾', '다크 모드']] as const).map(([theme, icon, name]) => (
        <button key={theme} type="button" aria-pressed={current === theme} onClick={() => choose(theme)} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors motion-reduce:transition-none ${current === theme ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}>
          <span aria-hidden="true">{icon}</span>{name}
        </button>
      ))}
    </div>
  )
}
