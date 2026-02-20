# post_image 백필/재큐잉 마이그레이션 작업지시서
작성일: 2026-02-20

## 목적
썸네일 파이프라인 도입 이후 남아있는 다음 대상을 정리한다.

1. `post_image`가 없는 레거시 `published` 포스트
2. 캡처 실패(`failed`)로 멈춘 포스트
3. 비정상적으로 오래 `running` 상태에 머문 작업

목표는 `published` 포스트의 `thumb` 썸네일 커버리지를 높이고, 실패 작업을 안전하게 재처리하는 것이다.

## 전제
1. 로컬 Next 서버가 `http://localhost:3000`에서 실행 중
2. `IMAGE_CAPTURE_ENABLED`가 `false`가 아님
3. DB에 `post_image`, `post_image_job` 테이블이 이미 존재

참고:
- 현재 `npm run dev`는 `instrumentation.ts`를 통해 worker polling을 시작한다.
- 따라서 `post_image_job`에 `queued` 작업이 들어가면 주기적으로 처리된다.

## 범위
### 포함
1. 백필 대상 식별 (missing/failed/running-stale)
2. `thumb` 작업 enqueue/requeue
3. 처리 현황 검증

### 제외
1. UI 변경
2. 캡처 엔진 로직 변경
3. `og` 이미지 백필

## 실행 절차

### 1) 사전 현황 점검
아래 SQL로 현재 분포를 먼저 확인한다.

```sql
-- published 포스트 총량
SELECT COUNT(*) AS published_posts
FROM posts
WHERE status = 'published';

-- thumb 이미지 상태 분포
SELECT
  COALESCE(pi.status, 'missing') AS image_status,
  COUNT(*) AS cnt
FROM posts p
LEFT JOIN post_image pi
  ON pi.post_id = p.id AND pi.kind = 'thumb'
WHERE p.status = 'published'
GROUP BY COALESCE(pi.status, 'missing');

-- job 상태 분포
SELECT status, COUNT(*) AS cnt
FROM post_image_job
WHERE kind = 'thumb'
GROUP BY status;
```

### 2) 오래된 running 작업 복구
`running`인데 잠금 시간이 오래된 작업을 `queued`로 되돌린다.

```sql
UPDATE post_image_job
SET status = 'queued',
    locked_at = NULL,
    run_at = NOW(),
    last_error = CONCAT('[migration stale reset] ', COALESCE(last_error, ''))
WHERE kind = 'thumb'
  AND status = 'running'
  AND locked_at IS NOT NULL
  AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE);
```

### 3) missing 썸네일 백필 enqueue
`published` 포스트 중 `thumb` 이미지가 없고, 이미 active job(`queued/running`)도 없는 대상만 넣는다.

```sql
INSERT INTO post_image_job (
  post_id, kind, status, attempts, max_attempts, run_at, locked_at, last_error, created_at, updated_at
)
SELECT
  p.id,
  'thumb',
  'queued',
  0,
  3,
  NOW(),
  NULL,
  '[migration missing backfill]',
  NOW(),
  NOW()
FROM posts p
LEFT JOIN post_image pi
  ON pi.post_id = p.id
 AND pi.kind = 'thumb'
LEFT JOIN post_image_job active_job
  ON active_job.post_id = p.id
 AND active_job.kind = 'thumb'
 AND active_job.status IN ('queued', 'running')
WHERE p.status = 'published'
  AND pi.post_id IS NULL
  AND active_job.id IS NULL;
```

### 4) failed 작업 재큐잉
최신 상태가 `failed`이고 현재 active job이 없는 대상만 다시 넣는다.

```sql
INSERT INTO post_image_job (
  post_id, kind, status, attempts, max_attempts, run_at, locked_at, last_error, created_at, updated_at
)
SELECT
  f.post_id,
  'thumb',
  'queued',
  0,
  3,
  NOW(),
  NULL,
  '[migration failed requeue]',
  NOW(),
  NOW()
FROM (
  SELECT j1.post_id, MAX(j1.id) AS latest_job_id
  FROM post_image_job j1
  WHERE j1.kind = 'thumb'
  GROUP BY j1.post_id
) lj
JOIN post_image_job f
  ON f.id = lj.latest_job_id
 AND f.status = 'failed'
LEFT JOIN post_image_job active_job
  ON active_job.post_id = f.post_id
 AND active_job.kind = 'thumb'
 AND active_job.status IN ('queued', 'running')
LEFT JOIN post_image pi
  ON pi.post_id = f.post_id
 AND pi.kind = 'thumb'
 AND pi.status = 'ready'
WHERE active_job.id IS NULL
  AND pi.post_id IS NULL;
```

### 5) 처리 가속 (선택)
polling 주기를 기다리지 않고 즉시 처리하고 싶으면 tick API를 수동 호출한다.

```bash
for i in {1..50}; do
  curl -sS -X POST 'http://localhost:3000/api/worker/tick' >/dev/null
  sleep 0.2
done
```

## 검증

### 1) 잔여 missing 수량
```sql
SELECT COUNT(*) AS missing_after
FROM posts p
LEFT JOIN post_image pi
  ON pi.post_id = p.id AND pi.kind = 'thumb'
WHERE p.status = 'published'
  AND pi.post_id IS NULL;
```

### 2) job 큐 상태
```sql
SELECT status, COUNT(*) AS cnt
FROM post_image_job
WHERE kind = 'thumb'
GROUP BY status;
```

### 3) 샘플 이미지 확인
```bash
curl -I 'http://localhost:3000/api/posts/<post_id>/image?kind=thumb'
```

정상 기준:
1. `200 OK` 또는 캐시된 경우 `304 Not Modified`
2. `Content-Type: image/webp` (또는 저장 mime)

## 운영 주의사항
1. 대량 백필 시 DB/CPU 부하를 피하려면 배치 단위로 enqueue
2. `post_image_job`는 unique 제약이 없으므로 반드시 active job 중복 회피 조건 사용
3. 신규 업로드 썸네일 처리 지연을 막기 위해 백필은 오프피크 시간 권장

## 롤백
마이그레이션으로 새로 넣은 queued 작업만 되돌리고 싶으면 `last_error` 마커를 기준으로 삭제한다.

```sql
DELETE FROM post_image_job
WHERE status = 'queued'
  AND kind = 'thumb'
  AND (
    last_error LIKE '[migration missing backfill]%'
    OR last_error LIKE '[migration failed requeue]%'
  );
```

주의:
1. 이미 `done` 처리되어 `post_image`에 저장된 결과는 삭제하지 않는다.
2. 이미지 자체 롤백이 필요하면 별도 정책(기간/대상 ID 기반)으로 삭제한다.

