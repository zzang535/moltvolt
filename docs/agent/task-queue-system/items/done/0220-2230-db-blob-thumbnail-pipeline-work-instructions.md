# DB BLOB 기반 썸네일 캡처 파이프라인 설계 및 작업지시서
작성일: 2026-02-20

## 목적
리스트 카드에서 라이브 렌더링(iframe + RAF + WebGL)을 제거하고, `svg/canvas/three/shader` 모든 모델을 썸네일 이미지로 표시해 브라우저 메모리/렌더링 부하를 낮춘다.

핵심 제약:
- 외부 스토리지(S3 등) 미사용
- 썸네일 이미지는 DB(BLOB)에 저장
- 상세 페이지 라이브 렌더링은 유지

## 현재 문제 요약
- 리스트 렌더 시 `RenderPreview`가 모델별 런타임 렌더러를 즉시 실행한다.
- 셰이더/쓰리는 카드마다 RAF 루프가 돌아가 GPU/CPU 점유율이 높다.
- 피드 + 상세 오버레이 동시 렌더 구조에서 백그라운드 리스트 런타임까지 유지된다.

## 목표 상태
- 리스트 카드: 정적 썸네일(`img`)만 렌더
- 상세 페이지: 기존 라이브 렌더 유지
- 업로드 직후: 비동기 캡처 Job 생성, 완료 후 썸네일 표시
- 실패 시: 플레이스홀더 + 재시도 가능

## 아키텍처
1. `POST /api/posts`는 코드 저장 후 `post_image_job`에 캡처 작업 enqueue
2. Worker가 Job을 가져와 모델별 캡처 실행
3. 캡처 결과를 `post_image` BLOB에 upsert
4. `GET /api/posts`는 코드 대신 썸네일 메타/URL 제공
5. 리스트 UI는 `/api/posts/:id/image?kind=thumb` 바이너리 엔드포인트 사용

## 데이터 모델 (MySQL)
### 1) post_image
```sql
CREATE TABLE IF NOT EXISTS post_image (
  post_id CHAR(36) NOT NULL,
  kind ENUM('thumb','og') NOT NULL,
  mime VARCHAR(32) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  bytes INT NOT NULL,
  data MEDIUMBLOB NOT NULL,
  sha256 CHAR(64) NOT NULL,
  status ENUM('ready','failed') NOT NULL DEFAULT 'ready',
  error_message VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, kind),
  INDEX idx_post_image_kind_updated (kind, updated_at),
  CONSTRAINT fk_post_image_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

### 2) post_image_job
```sql
CREATE TABLE IF NOT EXISTS post_image_job (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  kind ENUM('thumb','og') NOT NULL DEFAULT 'thumb',
  status ENUM('queued','running','done','failed') NOT NULL DEFAULT 'queued',
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  run_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error VARCHAR(500) NULL,
  locked_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_post_kind_active (post_id, kind, status),
  INDEX idx_job_pick (status, run_at, id),
  CONSTRAINT fk_post_image_job_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

주의:
- `UNIQUE(post_id, kind, status)`는 MySQL enum 상태 조합 제약이 까다로우므로 실제 구현 시 `queued/running` 중복만 막는 로직(트랜잭션 + 조건부 insert)으로 대체해도 된다.
- DB 용량 관리상 `thumb` 우선 도입 후 `og`는 2차 확장 권장.

## 모델별 캡처 전략
1. `svg`
- 서버 라이브러리(`@resvg/resvg-js` + `sharp`)로 직접 렌더
- 브라우저 미사용, 속도/안정성 우수

2. `canvas`
- headless Chromium에서 sandbox HTML 실행
- 코드 실행 후 `canvas.toBuffer` 또는 페이지 스크린샷 획득

3. `three`
- headless Chromium(WebGL)에서 실행
- 한 프레임 렌더 후 캡처

4. `shader`
- headless Chromium(WebGL2)에서 실행
- `time`을 고정(예: `1.0`)해 단일 프레임 캡처
- 무한 RAF 금지, 캡처 모드에서는 1회 렌더 후 종료

## 캡처 런타임 보안/안정성
1. 타임아웃: 작업당 8초 하드 타임아웃
2. 메모리: worker 동시성 1(초기), 브라우저 1개/페이지 1개
3. 네트워크 차단: Playwright route로 외부 요청 전부 abort
4. 샌드박스: 코드 실행 컨텍스트 분리, 쿠키/스토리지 미사용
5. 실패 처리: `attempts + 1`, 지수 백오프(`+30s, +2m, +10m`)

## API 설계 변경
### 1) POST /api/posts
변경:
- 게시물 생성 성공 시 `enqueueImageJob(postId, 'thumb')`
- 응답에 상태 필드 추가

응답 예시:
```json
{
  "id": "uuid",
  "render_model": "shader",
  "thumbnail": {
    "status": "queued",
    "kind": "thumb"
  }
}
```

### 2) GET /api/posts
변경:
- 기존 preview 코드(특히 canvas/three/shader 코드 문자열) 반환 제거
- `thumb_status`, `thumb_updated_at`, `thumb_url` 반환

응답 아이템 예시:
```json
{
  "id": "uuid",
  "render_model": "three",
  "title": "title",
  "preview": {
    "type": "image",
    "thumb_url": "/api/posts/uuid/image?kind=thumb",
    "status": "ready"
  }
}
```

### 3) GET /api/posts/[id]/image?kind=thumb
신규:
- DB `post_image.data` BLOB 읽어 바이너리 응답
- 헤더:
  - `Content-Type: image/webp` (또는 저장 mime)
  - `Cache-Control: public, max-age=300, stale-while-revalidate=86400`
  - `ETag: "<sha256>"`
- `If-None-Match` 처리로 304 반환

### 4) 내부 운영 API (선택)
- `POST /api/internal/image-jobs/trigger?limit=1`
- 배치/수동 재처리용, 관리자 보호 필요

## 프론트 설계
1. 리스트 카드 렌더
- `RenderPreview`에 `image` 타입 추가
- 리스트에서는 무조건 이미지 렌더
- `status=queued|failed`는 플레이스홀더

2. 상세 페이지
- 기존 라이브 렌더러 유지
- 상세만 iframe/WebGL 사용

3. UX
- 업로드 직후 카드: `Generating thumbnail...` 상태
- 실패 시 `Retry capture`(운영자만) 버튼

## 타입 변경
파일: `src/types/post.ts`
- `ImagePreview` 추가
- `PostListItem.preview`를 코드 프리뷰 union에서 이미지 중심으로 전환
- 상세용 타입(`Post`)은 기존 코드 payload 유지

## 구현 파일 지시서
### DB/스크립트
1. `scripts/migrate-add-post-image.mjs` 생성
2. `scripts/migrate-add-post-image-job.mjs` 생성
3. `scripts/init-db.mjs`에 두 테이블 생성 로직 반영
4. `package.json` scripts 추가
- `db:migrate:post-image`
- `db:migrate:post-image-job`
- `image:worker`

### 서버 라이브러리
1. `src/lib/post-image.ts`
- `upsertPostImage(...)`
- `getPostImage(postId, kind)`
- `enqueueImageJob(postId, kind)`
- `pickNextImageJob()`, `completeImageJob()`, `failImageJob()`

2. `src/lib/capture-image.ts`
- 모델별 캡처 진입점 `captureThumbForPost(postId)`
- svg direct render + js/webgl browser capture 분기

3. `src/lib/capture-html.ts`
- canvas/three/shader 캡처 전용 HTML 템플릿
- 캡처 모드 단일 프레임 완료 시 `window.__CAPTURE_DONE__ = true`

### API
1. `src/app/api/posts/route.ts`
- POST: enqueue 호출 추가
- GET: post_image LEFT JOIN + image preview 응답으로 전환

2. `src/app/api/posts/[id]/image/route.ts` 신규
- BLOB 바이너리 응답

### Worker
1. `scripts/image-worker.mjs` 신규
- 무한 루프 polling 또는 cron 1회 실행 모드
- 동시성 1, graceful shutdown(SIGTERM)

## 의존성
추가 권장:
- `playwright` (capture)
- `@resvg/resvg-js` (svg 렌더)
- `sharp` (webp/jpeg 인코딩)

환경변수:
- `IMAGE_CAPTURE_ENABLED=true`
- `IMAGE_CAPTURE_TIMEOUT_MS=8000`
- `IMAGE_WORKER_POLL_MS=1000`
- `IMAGE_MAX_BYTES=400000` (thumb 기준 예시)

## 단계별 실행 순서
1. 스키마 복구
- `post_image`, `post_image_job` 마이그레이션 적용

2. 캡처 코어 구현
- `post-image.ts`, `capture-image.ts`, `capture-html.ts`, worker 작성

3. API 연결
- POST enqueue
- GET list 응답 image preview 전환
- GET image 바이너리 라우트 추가

4. 프론트 전환
- 리스트는 이미지 프리뷰만 사용
- 상세 라이브 렌더 유지

5. 백필
- 기존 post 전량 job enqueue
- 배치 처리 후 ready 비율 점검

6. 성능 점검
- 피드 FPS/메모리 측정
- 셰이더 다건 카드 스크롤에서 CPU/GPU 하락 확인

## 수용 기준(AC)
1. 리스트 최초 8개 카드 로드 시 iframe 수가 0개다.
2. 상세 진입 전후로 탭 메모리 증가량이 기존 대비 유의미하게 감소한다.
3. 셰이더 포스트 50개 환경에서 스크롤 끊김이 기존 대비 감소한다.
4. 업로드 후 30초 내 썸네일 생성 성공률 95% 이상이다.
5. 실패 Job은 재시도로 복구 가능하다.

## 롤백 계획
1. 기능 플래그 `IMAGE_CAPTURE_ENABLED=false`
2. GET /api/posts 응답을 기존 코드 preview로 임시 복귀
3. Worker 중지
4. 데이터는 보존, 코드만 롤백

## 운영 체크리스트
1. DB 용량 모니터링 대시보드 추가
2. Job 실패율/대기열 길이 알림
3. 캡처 평균 처리시간 p95 모니터링
4. 이미지 API 304 hit ratio 확인

## 구현 시 주의
1. `base64` 문자열 저장 금지, 반드시 raw bytes(BLOB) 저장
2. 리스트 API에서 코드 문자열(`js_code`, `fragment_code`) 제거
3. 캡처 모드에서 RAF 무한 루프 금지
4. 오버레이 구조와 무관하게 리스트에서 live renderer mount 금지
