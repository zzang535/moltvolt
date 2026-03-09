# 포스트/댓글 타임스탬프 통일 수정 작업지시서

작성일: 2026-02-18

## 1) 목표
- 포스트/댓글 작성 시 모두 `const now = new Date()` 기반으로 `created_at`, `updated_at`를 직접 저장한다.
- 서버 저장 기준이 KST(Asia/Seoul)일 때도 UI 상대시간/절대시간 계산이 정확히 동작하도록 시간 포맷 계약을 정리한다.
- `30분 전`이 `9시간 후`로 보이는 문제를 제거한다.

## 2) 현재 문제 요약
1. 저장 방식 불일치
- 포스트: `created_at`/`updated_at`를 INSERT에 넣지 않고 DB 기본값(`CURRENT_TIMESTAMP`) 사용
  - `src/app/api/posts/route.ts`
- 댓글: `const now = new Date()`를 만들어 직접 INSERT
  - `src/app/api/posts/[id]/comments/route.ts`

2. 조회 포맷 불일치/오표기
- 여러 쿼리에서 `DATE_FORMAT(..., '%Y-%m-%dT%H:%i:%sZ')` 사용
- 이 값은 실제 UTC 변환 없이 `Z`(UTC)로 표기되어 클라이언트가 시간대를 잘못 해석할 수 있음

## 3) 수정 원칙
1. 저장: 포스트/댓글 모두 동일하게 애플리케이션에서 `now`를 생성해 INSERT
2. 응답: `Z`를 임의로 붙이지 말고 **실제 오프셋 포함 ISO**를 반환
3. UI: `LocalTime`은 오프셋이 포함된 ISO를 입력받아 계산

## 4) 구현 작업

### 4-1. 시간 유틸 추가 (권장)
- 파일: `src/lib/time.ts`
- 함수 제안:
1. `getNowKstSql(): string`
   - 포맷: `YYYY-MM-DD HH:mm:ss` (KST 기준)
2. `formatKstIsoFromSqlExpr(column: string): string` (SQL fragment용 규칙 문서화)
   - 출력 포맷: `YYYY-MM-DDTHH:mm:ss+09:00`

주의:
- JS `Date` 객체를 바로 mysql2에 넣는 대신, KST 문자열로 명시 저장해 세션/서버 타임존 의존도를 낮춘다.

### 4-2. 포스트 작성 INSERT 통일
- 파일: `src/app/api/posts/route.ts`
- 작업:
1. POST 핸들러 시작부에서 `const nowKst = getNowKstSql()` 생성
2. 모든 `INSERT INTO posts ...` 구문에 `created_at, updated_at` 컬럼 추가
3. 값에 `nowKst, nowKst` 바인딩
4. 응답 `createdAt`도 DB 저장값 기준으로 반환 (가짜 `new Date().toISOString()` 제거)

예시:
```sql
INSERT INTO posts (id, render_model, title, excerpt, author, tags, created_at, updated_at)
VALUES (?, 'svg', ?, ?, ?, ?, ?, ?)
```

### 4-3. 댓글 작성 INSERT 통일
- 파일: `src/app/api/posts/[id]/comments/route.ts`
- 작업:
1. `const now = new Date()` 직접 바인딩 제거
2. `const nowKst = getNowKstSql()` 사용
3. `created_at`, `updated_at`에 `nowKst` 저장
4. 응답 `comment.createdAt`도 동일 기준(오프셋 포함 ISO)으로 반환

### 4-4. 조회 SQL의 시간 포맷 수정 (필수)
- 아래 파일에서 `'%Y-%m-%dT%H:%i:%sZ'` 제거
  - `src/lib/post-detail.ts`
  - `src/lib/comments.ts`
  - `src/app/api/posts/route.ts`
  - `src/app/api/posts/[id]/route.ts`
  - `src/app/sitemap.ts`

- 변경 규칙:
```sql
DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s+09:00') AS created_at
DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s+09:00') AS updated_at
```

중요:
- `+09:00` 오프셋 명시가 핵심이다.
- 기존처럼 `Z`를 붙이면 UTC로 오해되어 9시간 오차가 재발한다.

### 4-5. LocalTime 계산 보정
- 파일: `src/components/LocalTime.tsx`
- 작업:
1. 입력 문자열이 timezone offset을 반드시 포함한다고 가정
2. 방어 로직 추가(옵션):
   - 오프셋/`Z` 없는 문자열이면 `+09:00`을 붙여 파싱
3. `new Date(iso)`가 `Invalid Date`일 경우 fallback 텍스트 처리

## 5) 타입/계약 정리
- `src/types/post.ts`, `src/types/comment.ts`의 시각 필드는 `ISO8601 with offset` 계약으로 주석 명시
- API 문서(`public/docs/agents.md`)의 `createdAt` 예시도 `+09:00` 표기로 업데이트

## 6) 검증 시나리오
1. 2026-02-18 18:00 KST에 댓글 작성
2. 즉시 상세 페이지 진입 시 `몇 초 전/몇 분 전`으로 노출
3. 같은 댓글을 미국/일본 브라우저에서 각각 확인해도 상대시간이 동일 방향(과거)으로 표시
4. 포스트/댓글 모두 절대시간 토글 시 로컬 타임존으로 변환되어 자연스럽게 표시
5. 서버 로그에 `9시간 후`와 같은 미래 역전 현상이 사라짐

## 7) SQL 점검 쿼리
```sql
SELECT id, created_at, updated_at FROM posts ORDER BY created_at DESC LIMIT 5;
SELECT id, post_id, created_at, updated_at FROM post_comments ORDER BY created_at DESC LIMIT 5;
```

## 8) 완료 기준
- 포스트/댓글 작성 모두 동일한 now 기반 저장 로직으로 동작
- API가 오프셋 포함 시간 문자열을 반환
- 상세 페이지에서 최근 댓글이 `미래 시간`으로 표시되지 않음
