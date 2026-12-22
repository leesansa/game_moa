// 그림을 불러와도 되는 공식 채널의 이미지 서버. next.config.ts의 허용 목록으로도 쓴다.
export const IMAGE_HOSTS = [
  'play-lh.googleusercontent.com', // 게임 아이콘 (Google Play)
  'upload-os-bbs.hoyolab.com', // 원신·스타레일·젠레스
  'hw-media-cdn-mingchao.kurogame.com', // 명조
  'dszw1qtcnsa5e.cloudfront.net', // 넥슨 포럼 (블루 아카이브·아주르 프로밀리아)
  'na-nikke-aws.playerinfinite.com', // 니케
  't1.daumcdn.net', // 우마무스메 카페
  'd2x8kymwjom7h7.cloudfront.net', // 에픽세븐 스토브
  'web-static.hg-cdn.com', // 명일방주: 엔드필드
  'clan.akamai.steamstatic.com', // 림버스 컴퍼니 Steam 공지
  // 관리자가 직접 넣을 때 쓰는 곳
  'i.ytimg.com', // 유튜브 썸네일
  'nng-phinf.pstatic.net', // 네이버 라운지
  'pbs.twimg.com', // 공식 X
]

// 허용하지 않은 서버의 주소를 next/image에 넘기면 화면이 오류로 멈추므로 먼저 확인한다
export const showable = (url: string | null | undefined): url is string =>
  !!url && URL.canParse(url) && new URL(url).protocol === 'https:' && IMAGE_HOSTS.includes(new URL(url).hostname)
