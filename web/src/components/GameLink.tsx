'use client'
import type { ComponentProps } from 'react'
import Link from 'next/link'
import { saveFavorites } from '@/lib/favorites'

// 누르면 고른 게임(slug를 쉼표로 이은 값)을 이 브라우저에 1년 동안 기억하는 필터 링크
export function GameLink({ games, ...props }: { games: string } & ComponentProps<typeof Link>) {
  return <Link scroll={false} onClick={() => saveFavorites(games)} {...props} />
}
