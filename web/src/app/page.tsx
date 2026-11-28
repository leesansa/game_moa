import { redirect } from 'next/navigation'

// shortcut: 홈 화면(오늘 요약·최신 소식)은 아직 없어서 일정 페이지로 보낸다. 홈을 만들면 바꾼다.
export default function Home() {
  redirect('/calendar')
}
