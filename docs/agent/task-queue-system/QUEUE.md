# 작업 큐 시스템 대시보드

기준 시간대: `Asia/Seoul`
마지막 갱신: `03-09 19:28`

## 1) 요약
- 전체 작업: 13
- Ready: 0
- In Progress: 0
- Awaiting Review: 0
- Done: 13
- Canceled: 0
- Blocked(의존성): 0

## 2) Ready Queue (실행 가능)

| 순번 | 우선순위 | ID | 작업명 | 예상(분) | 파일 |
| :-- | :-- | :-- | :-- | :-- | :-- |
| - | - | - | - | - | - |

## 3) In Progress (진행 중)

| ID | 작업명 | 시작 시각 | 메모 | 파일 |
| :-- | :-- | :-- | :-- | :-- |
| - | - | - | - | - |

## 4) Awaiting Review (검토 대기)

| ID | 작업명 | 대기 사유 | 다음 액션 | 파일 |
| :-- | :-- | :-- | :-- | :-- |
| - | - | - | - | - |

## 5) Blocked (의존성 대기)

| ID | 작업명 | 선행 작업 ID | 상태 | 파일 |
| :-- | :-- | :-- | :-- | :-- |
| - | - | - | - | - |

## 6) Done (완료)
- 완료 이력 파일: `docs/agent/task-queue-system/DONE.md`
- 현재 완료 건수: 13

## 7) 운영 규칙
1. 기본 실행은 직렬(동시에 1개)입니다.
2. Ready Queue는 `priority -> created_at` 순서로 처리합니다.
3. `review_after=true` 작업은 완료 후 검토를 거칩니다.
4. Safe Batch는 `approval=none`, `risk=low`, `review_after=false` 작업만 허용합니다.
5. `done` 전이 시 `items/done/` 이동과 인덱스/대시보드 동기화를 함께 수행합니다.
