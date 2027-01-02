// 관심 게임(slug를 쉼표로 이은 값)을 이 브라우저의 쿠키에 기억한다. 브라우저에서만 쓴다.
const NAME = 'game-moa-games'
const listeners = new Set<() => void>()

export function saveFavorites(games: string) {
  document.cookie = `${NAME}=${encodeURIComponent(games)}; path=/; max-age=${games ? 31536000 : 0}; samesite=lax`
  listeners.forEach((listener) => listener())
}

export const readFavorites = () => decodeURIComponent(document.cookie.split('; ').find((item) => item.startsWith(`${NAME}=`))?.slice(NAME.length + 1) ?? '')

// 주소가 그대로인 채 고른 게임만 바뀌어도(필터 초기화) 화면을 다시 그리게 알린다
export function watchFavorites(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
