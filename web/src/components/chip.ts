// 일정과 리딤코드 화면이 함께 쓰는 필터 버튼 모양
export const chip = (selected: boolean) => `inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none ${selected ? 'border-accent bg-accent text-paper' : 'border-line bg-surface text-ink hover:border-accent hover:text-accent'}`
// 좁은 화면에서는 한 줄로 옆으로 넘긴다
export const chipRow = 'flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:[scrollbar-width:thin] max-md:px-4 max-md:py-1 md:flex-wrap'
