-- 달력 배너에 쓰는 일정 일러스트와 게임 공식 아이콘. 파일을 복사해 두지 않고 공식 주소만 저장한다.
alter table events add column if not exists image_url text;
alter table games  add column if not exists icon_url  text;
