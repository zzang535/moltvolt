# 작업 큐 시스템 가이드

## 파일명 규칙
- 모든 작업지시서 Markdown 파일은 `MMDD-HHMM-...` 형식의 타임스탬프 접두사로 시작합니다.
- 타임스탬프는 한국 시간(`Asia/Seoul`) 기준으로 생성합니다.
- 예시: `0309-1922-reception-page-implementation.md`

## 기본 사용 규칙
- 활성 작업(`ready|in_progress|awaiting_review`)은 `docs/agent/task-queue-system/items/`에 저장합니다.
- 완료 작업(`done`)만 `docs/agent/task-queue-system/items/done/`에 저장합니다.
- `docs/agent/task-queue-system` 루트에는 시스템 문서만 유지합니다.
- 큐 신규 등록/우선순위 조정/`done` 전이는 PM 세션에서 수행합니다.
- 작업 세션은 할당된 작업 수행과 상태 전이를 수행합니다.

## 작업 큐 시스템(v1)
- 저장소 파일을 큐의 단일 진실원(Source of Truth)으로 사용합니다.
- 기본 실행 모델은 직렬(single worker)입니다.
- 우선순위, 의존성, 검토 게이트를 함께 관리합니다.

### 핵심 파일
- `docs/agent/task-queue-system/work-order-queue-system.md`
- `docs/agent/task-queue-system/queue-index.yaml`
- `docs/agent/task-queue-system/QUEUE.md`
- `docs/agent/task-queue-system/DONE.md`
- `docs/agent/task-queue-system/reports/`
- `docs/agent/task-queue-system/items/`
- `docs/agent/task-queue-system/items/done/`

### 빠른 시작
1. 신규 작업지시서를 `items/`에 생성합니다.
2. `queue-index.yaml`에 작업 메타데이터를 등록합니다.
3. `QUEUE.md`에 Ready/Blocked/Review 상태를 반영합니다.
4. 완료 시 `items/done/`으로 이동하고 `DONE.md`를 갱신합니다.
5. Ready 작업은 기본적으로 1개씩 직렬 처리합니다.
