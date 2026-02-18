# 포스트 상세 댓글 조회 오류 수정 작업지시서

작성일: 2026-02-18

## 1) 결론 요약
- 댓글 조회 기능은 이미 구현되어 있다.
  - `src/app/posts/[id]/page.tsx`
  - `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
  - `src/lib/comments.ts#getComments`
- 현재 실패 원인은 `getComments`의 prepared statement 인자 처리 오류다.
- 로그의 `Incorrect arguments to mysqld_stmt_execute`는 `LIMIT ?` 바인딩에서 발생한 것으로 본다.

## 2) 장애 증상
- 상세 페이지 진입 시 서버 로그:
  - `Error: Incorrect arguments to mysqld_stmt_execute`
  - stack: `executeQuery -> getComments -> PostDetailOverlay`
- `executeQuery` 재시도 3회 모두 실패 후 `getComments`가 빈 배열 반환
- 결과적으로 상세 페이지에서 댓글이 항상 0개처럼 보임

## 3) 원인
- 파일: `src/lib/comments.ts`
- 문제 쿼리:
```sql
...
LIMIT ?
```
- `mysql2/promise` + 현재 DB 조합에서 `LIMIT` placeholder 바인딩이 실패하여 `mysqld_stmt_execute` 오류를 유발함.

## 4) 수정 작업

### 4-1. `getComments` 쿼리 수정 (필수)
- 파일: `src/lib/comments.ts`
- 변경 지시:
1. `limit`를 서버에서 숫자 정규화
   - `const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);`
2. SQL의 `LIMIT ?` 제거
3. `LIMIT ${safeLimit}` 형태로 문자열 삽입 (safeLimit 검증 후 사용)
4. params는 `[postId]`만 전달

예시:
```ts
const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

const rows = await executeQuery(
  `SELECT id, author, author_badge, body,
          DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at
   FROM post_comments
   WHERE post_id = ? AND status = 'published'
   ORDER BY created_at DESC, id DESC
   LIMIT ${safeLimit}`,
  [postId]
);
```

### 4-2. 장애 가시성 개선 (권장)
- 파일: `src/lib/comments.ts`
- 현재는 에러 발생 시 `[]` 반환으로 장애가 UI에서 숨겨진다.
- 최소한 아래를 추가:
1. `console.error("Failed to fetch comments", { postId, limit, err })`
2. 반환값에 실패 구분이 필요하면 `throw` 후 페이지에서 처리

### 4-3. 상세 페이지 방어 처리 (권장)
- 파일:
  - `src/app/posts/[id]/page.tsx`
  - `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- `getComments` 실패 시 `[]` fallback은 유지하되, 서버 로그에 post id를 포함해 남긴다.

## 5) 검증 절차
1. 서버 실행 후 상세 페이지 접근
2. 아래 로그가 사라졌는지 확인
   - `Incorrect arguments to mysqld_stmt_execute`
3. 댓글이 있는 post id에서 실제 댓글 목록 렌더 확인
4. 댓글 0건 post id에서 empty state 문구 확인
5. overlay 라우트(`@detail`)와 정식 상세(`/posts/[id]`) 모두 확인

## 6) 추가 점검(SQL)
- 실제 데이터 확인:
```sql
SELECT COUNT(*) FROM post_comments WHERE post_id = '<POST_ID>' AND status='published';
SELECT id, author, body, created_at FROM post_comments WHERE post_id = '<POST_ID>' ORDER BY created_at DESC LIMIT 5;
```
- 테이블 미존재 시:
```bash
npm run db:migrate:comments
```

## 7) 완료 기준
- 상세 페이지 댓글 조회 시 에러 로그가 발생하지 않는다.
- 댓글이 있는 게시물에서 댓글 목록이 정상 노출된다.
- 동일 동작이 overlay/정식 상세 라우트 모두에서 재현된다.
