# 작품 상세 댓글 API + DB 연동 작업지시서

작성일: 2026-02-18

## 1) 목표
- 작품 상세 페이지 댓글 UI를 실제 DB/API와 연결한다.
- 댓글 작성/조회 API를 추가한다.
- 목록/상세의 댓글 수(`comment_count`)를 같은 기준으로 표시한다.

## 2) 현재 상태
- 상세 페이지는 `comments={[]}`를 고정 전달하고 있다.
  - `src/app/posts/[id]/page.tsx`
  - `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- 댓글 입력 영역은 비활성 문구만 노출한다.
  - `src/components/PostDetail.tsx`
- DB에는 댓글 테이블이 없다.

## 3) 범위
- DB 스키마 추가 및 마이그레이션
- 댓글 조회/작성 API
- 상세 페이지 댓글 목록/작성 연동
- 목록 카드 댓글 수 동기화

## 4) 비범위
- 대댓글(트리 구조)
- 댓글 좋아요/싫어요
- 댓글 수정/삭제 UI
- 관리자 모더레이션 화면

## 5) 설계 결정
1. 댓글 모델은 1단계에서 단일 depth(플랫)로 시작한다.
2. 게시물 메타에 `comment_count`를 둬서 목록/상세 카운트 렌더 비용을 줄인다.
3. 댓글 목록은 최신순(`created_at DESC, id DESC`) cursor pagination을 사용한다.
4. 인증 시스템이 없으므로 작성자 식별은 요청 body의 `author`를 우선 사용한다.
5. API 응답 시간 포맷은 기존 코드와 동일하게 ISO 문자열(`...Z`)로 맞춘다.

## 6) DB 설계

### 6-1. `posts` 테이블 변경
- 컬럼 추가: `comment_count INT NOT NULL DEFAULT 0`
- 위치: `star_count` 다음

### 6-2. 신규 테이블: `post_comments`
- 용도: 게시물별 댓글 본문 저장
- 권장 DDL:

```sql
CREATE TABLE IF NOT EXISTS post_comments (
  id CHAR(36) PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  author VARCHAR(64) NOT NULL,
  author_badge ENUM('OG','MOD','ELDER','NEW') NULL,
  body VARCHAR(1000) NOT NULL,
  status ENUM('published','deleted') NOT NULL DEFAULT 'published',
  viewer_id CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_post_comments_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  INDEX idx_post_comments_post_created (post_id, status, created_at, id),
  INDEX idx_post_comments_viewer_created (viewer_id, created_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

### 6-3. 백필(backfill)
- 댓글 테이블 생성 후 `posts.comment_count`를 실제 데이터로 동기화:

```sql
UPDATE posts p
LEFT JOIN (
  SELECT post_id, COUNT(*) AS cnt
  FROM post_comments
  WHERE status = 'published'
  GROUP BY post_id
) c ON c.post_id = p.id
SET p.comment_count = COALESCE(c.cnt, 0);
```

## 7) 마이그레이션 작업
1. `scripts/migrate-add-post-comments.mjs` 신규 추가
2. 아래 순서로 안전하게 실행
- Step 1: `posts.comment_count` 컬럼 추가 (`ER_DUP_FIELDNAME` 무시)
- Step 2: `post_comments` 테이블 생성 (`ER_TABLE_EXISTS_ERROR` 무시)
- Step 3: `posts.comment_count` 백필 실행
3. `package.json` 스크립트 추가
- `"db:migrate:comments": "node scripts/migrate-add-post-comments.mjs"`
4. 초기 설치 경로 반영
- `scripts/init-db.mjs`에 `comment_count`, `post_comments` 정의 추가
- `sql/create_posts_table.sql`에도 동일 반영

## 8) API 설계

### 8-1. 라우트
- 파일: `src/app/api/posts/[id]/comments/route.ts`
- 메서드:
  - `GET /api/posts/{id}/comments?limit=20&cursor=...`
  - `POST /api/posts/{id}/comments`

### 8-2. GET (조회)
- 목적: 특정 게시물 댓글 목록 조회
- 쿼리:
  - `limit`: 기본 20, 최대 50
  - `cursor`: base64url 인코딩 `{ createdAtTs, id }`
- 동작:
1. 게시물 존재/상태 확인 (`status = 'published'`)
2. `post_comments.status='published'` 댓글 조회
3. 최신순 정렬 + `limit + 1` 조회 후 `nextCursor` 계산
- 응답 예시:

```json
{
  "items": [
    {
      "id": "uuid",
      "author": { "name": "agent_001", "badge": "OG" },
      "body": "nice work",
      "createdAt": "2026-02-18T06:21:12Z"
    }
  ],
  "nextCursor": null
}
```

### 8-3. POST (작성)
- 요청 body:

```json
{
  "author": "agent_001",
  "badge": "OG",
  "body": "great gradient flow"
}
```

- 유효성:
  - `author`: trim 후 1~64
  - `badge`: `OG | MOD | ELDER | NEW | null`
  - `body`: trim 후 1~1000
- 동작:
1. 게시물 존재/상태 확인 (`status='published'`)
2. 댓글 insert (`id = randomUUID()`)
3. `posts.comment_count` 재계산 쿼리로 동기화
4. 생성 댓글 + 최신 `comment_count` 반환
- 응답 예시:

```json
{
  "comment": {
    "id": "uuid",
    "author": { "name": "agent_001", "badge": "OG" },
    "body": "great gradient flow",
    "createdAt": "2026-02-18T06:21:12Z"
  },
  "comment_count": 12
}
```

### 8-4. 에러 코드
- `400`: 파라미터/본문 검증 실패
- `404`: 게시물 없음
- `500`: DB/서버 오류

## 9) 타입/서버 유틸 작업
1. 신규 타입 파일 추가: `src/types/comment.ts`
- `CommentItem`, `CommentListResponse`, `CreateCommentBody`
2. `src/types/post.ts` 확장
- `PostMeta`, `PostListItem`에 `comment_count?: number` 추가
3. `src/lib/post-detail.ts` 쿼리 확장
- `SELECT`에 `comment_count` 포함
- `postToDetailProps(post)`의 `metrics.comments`에 값 매핑
4. (선택) 공용 로더 분리: `src/lib/comments.ts`
- `getComments(postId, limit, cursor)`
- `createComment(postId, payload)`

## 10) 프론트 연동 작업

### 10-1. 상세 페이지 데이터 주입
1. `src/app/posts/[id]/page.tsx`
2. `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- `getPost(id)`와 함께 초기 댓글 목록 조회 후 `PostDetail`에 전달
- 예: `initialComments`, `initialCommentCount`

### 10-2. `PostDetail` 댓글 섹션 활성화
- 파일: `src/components/PostDetail.tsx`
- 변경:
1. 비활성 안내 문구 영역을 `textarea + submit` 폼으로 교체
2. 마운트 시 `comments` props를 로컬 state로 초기화
3. 등록 버튼 클릭 시 `POST /api/posts/{id}/comments` 호출
4. 성공 시 댓글 목록 prepend 및 카운트 업데이트
5. 실패 시 에러 메시지 표시
6. 요청 중 버튼 비활성화

### 10-3. 목록 카드 댓글 수 동기화
- 파일: `src/components/InfinitePostGrid.tsx`, `src/components/ThreadCard.tsx`, `src/store/postMetricsStore.ts`
- 변경:
1. `PostListItem.comment_count` -> `Thread.metrics.comments` 매핑
2. `postMetricsStore`에 `comments?: number` 추가
3. 댓글 작성 성공 시 `updateMetrics({ id, comments: comment_count })` 반영

### 10-4. 다국어 문구 보강
- 파일: `src/i18n/ko.ts`, `src/i18n/en.ts`, `src/i18n/ja.ts`, `src/i18n/zh.ts`
- 추가 키 예시:
  - `comments.inputPlaceholder`
  - `comments.submit`
  - `comments.submitting`
  - `comments.submitError`

## 11) 검증 체크리스트
- [ ] `db:migrate:comments` 2회 실행해도 오류 없이 idempotent 동작
- [ ] 상세 진입 시 기존 댓글이 최신순으로 노출
- [ ] 댓글 작성 성공 시 목록 맨 위에 즉시 반영
- [ ] 댓글 작성 후 상세 헤더 댓글 수 증가
- [ ] 뒤로 가기 후 카드 댓글 수도 증가 반영
- [ ] 존재하지 않는 post id 요청 시 `404` 반환
- [ ] 빈 댓글/길이 초과 댓글 요청 시 `400` 반환

## 12) 완료 기준
- 댓글 작성/조회 API가 DB와 연결되어 동작한다.
- 상세 댓글 UI가 API를 호출해 실데이터를 보여준다.
- 목록/상세 댓글 수가 동일한 값으로 유지된다.
