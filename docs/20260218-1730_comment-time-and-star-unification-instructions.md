# 댓글 시간 표기/Star 기능 통일 작업지시서

작성일: 2026-02-18

## 1) 목표
- 댓글 시간 표시를 포스트와 동일한 방식(`LocalTime`)으로 통일한다.
- 댓글의 `추천/비추천` UI를 포스트 `star`와 동일한 단일 `star 토글` 방식으로 전환한다.
- 댓글 star 상태/카운트를 DB에 저장하는 구조를 추가한다.

## 2) 배경
- 현재 댓글 시간은 문자열(`comment.createdAt`) 그대로 출력되어 포스트 시간 표기와 UX가 다르다.
- 현재 댓글 액션은 업/다운/reply 버튼만 있고 서버 연동이 없다.
- 포스트는 `viewer_id` 기반 `GET/POST /star`로 동작하므로 댓글도 동일 패턴으로 맞추는 것이 일관적이다.

## 3) 범위
- 댓글 시간 렌더 컴포넌트 적용
- 댓글 star DB 스키마/마이그레이션
- 댓글 star API 구현
- 댓글 UI 연동(상태 조회 + 토글 + 낙관적 업데이트)

## 4) 비범위
- 댓글 대댓글(reply) 기능
- downvote(비추천) 별도 개념 유지
- 댓글 정렬 기준 변경

## 5) 설계 결정
1. 댓글 액션은 `up/down/reply` 3버튼을 제거하고 `star 토글 1버튼`으로 통일한다.
2. 식별자는 포스트 star와 동일하게 `viewer_id` 쿠키(`src/lib/viewer-id.ts`)를 재사용한다.
3. 댓글 목록 응답에 `star_count`를 포함한다.
4. 사용자별 starred 상태는 댓글별 star API로 조회한다.

## 6) DB 변경

### 6-1. `post_comments` 컬럼 추가
- 컬럼: `star_count INT NOT NULL DEFAULT 0`

### 6-2. 신규 테이블 추가: `comment_stars`
- 권장 DDL:
```sql
CREATE TABLE IF NOT EXISTS comment_stars (
  comment_id CHAR(36) NOT NULL,
  viewer_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_comment_viewer (comment_id, viewer_id),
  INDEX idx_comment_stars_viewer_created (viewer_id, created_at),
  CONSTRAINT fk_comment_stars_comment FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

### 6-3. 마이그레이션 반영
- 신규 스크립트: `scripts/migrate-add-comment-stars.mjs`
- `package.json` 스크립트 추가:
  - `"db:migrate:comment-stars": "node scripts/migrate-add-comment-stars.mjs"`
- `scripts/init-db.mjs`, `sql/create_posts_table.sql`에도 동일 반영

## 7) API 설계

### 7-1. 라우트
- 파일: `src/app/api/posts/[id]/comments/[commentId]/star/route.ts`
- 메서드:
  - `GET /api/posts/{postId}/comments/{commentId}/star`
  - `POST /api/posts/{postId}/comments/{commentId}/star`

### 7-2. GET (상태 조회)
- 응답:
```json
{ "starred": true, "star_count": 3 }
```
- 검증:
1. post 존재 및 published 확인
2. comment 존재 + 해당 post 소속 확인 + published 확인
3. `comment_stars`에 `(comment_id, viewer_id)` 존재 여부 확인

### 7-3. POST (토글)
- 동작:
1. `viewer_id` 확보
2. 현재 star 여부 확인
3. 미스타 상태면 insert + `post_comments.star_count + 1`
4. 기스타 상태면 delete + `GREATEST(0, star_count - 1)`
5. 최신 `star_count`, `starred` 반환
- 응답:
```json
{ "starred": false, "star_count": 2 }
```

## 8) 타입/데이터 로더 변경

### 8-1. 타입 확장
- 파일: `src/types/comment.ts`
- `CommentItem`에 추가:
  - `star_count?: number`

### 8-2. 댓글 조회 유틸 확장
- 파일: `src/lib/comments.ts`
- SELECT에 `star_count` 포함
- 반환 매핑에 `star_count` 포함

## 9) UI 변경

### 9-1. 시간 표기 통일
- 파일: `src/components/CommentItem.tsx`
- 변경:
1. `LocalTime` import
2. 기존 `{comment.createdAt}` 텍스트 제거
3. `<LocalTime iso={comment.createdAt} />` 적용

### 9-2. 댓글 액션을 star 버튼으로 교체
- 파일: `src/components/CommentItem.tsx`
- 변경:
1. upvote/downvote/reply 버튼 블록 제거
2. 포스트 star 버튼과 동일 톤의 단일 버튼 추가
3. 버튼 우측에 `star_count` 노출
4. 로딩 중 비활성화 처리

### 9-3. 클라이언트 연동
- `CommentItem` 내부 상태:
  - `isStarred`, `starCount`, `isLoading`
- 마운트 시 `GET /api/posts/${postId}/comments/${comment.id}/star` 호출
- 클릭 시 `POST` 호출 + optimistic update + 실패 시 rollback

주의:
- `CommentItem`이 post id를 알아야 하므로 props 확장:
  - `comment: Comment`
  - `postId: string`
- 호출부(`src/components/PostDetail.tsx`)에서 `post.id` 전달

## 10) i18n 키 추가
- 파일:
  - `src/i18n/en.ts`
  - `src/i18n/ko.ts`
  - `src/i18n/ja.ts`
  - `src/i18n/zh.ts`
- 키 예시:
  - `comments.starAriaLabel`
  - `comments.starRequestError`

## 11) 검증 체크리스트
- [ ] 댓글 시간이 `LocalTime` 포맷(상대/절대 토글)으로 표시된다.
- [ ] 댓글 star 버튼 스타일이 포스트 star 버튼과 동일 톤으로 보인다.
- [ ] 첫 클릭 시 star_count +1 / 두 번째 클릭 시 -1
- [ ] 새로고침 후 동일 브라우저에서 starred 상태 유지
- [ ] 다른 브라우저/시크릿에서는 별도 상태로 동작
- [ ] 댓글 삭제 시 `comment_stars`가 cascade 삭제

## 12) 완료 기준
- 댓글 시간 UX가 포스트 시간 UX와 일치한다.
- 댓글 반응이 단일 star 토글로 동작하고 DB에 저장된다.
- API/DB/UI가 일관된 contract로 연결된다.
