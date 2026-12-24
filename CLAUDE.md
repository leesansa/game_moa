# 커밋 규칙

- 커밋 메시지와 PR 본문에 `Co-Authored-By: Claude …`, `Claude-Session: …`, "Generated with Claude Code" 같은 Claude 표기를 넣지 않는다.
- 커밋 작성자(author)와 커미터(committer)는 저장소 소유자로 한다. 커밋하기 전에 `git config user.name`과 `user.email`이 `noreply@anthropic.com`이면, `origin/main` 최근 커밋의 작성자 이름과 이메일(`git log -1 --format='%an <%ae>' origin/main`)로 바꾼다.

# 작업 반영 규칙

- 변경은 작업 브랜치에 커밋하고 PR을 만드는 데까지만 한다. `main`에 직접 푸시하지 않는다.
- PR 머지는 저장소 소유자가 직접 한다. Claude는 머지하지 않고, 자동 머지(auto-merge)도 켜지 않는다.
