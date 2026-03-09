# 작업 큐 시스템 v1

## 1. 목적
병렬 작업으로 인한 맥락 충돌을 줄이기 위해 작업지시서를 파일 기반 우선순위 큐로 관리하고 직렬 실행합니다.

## 2. 핵심 원칙
1. 기본 실행은 직렬(single worker)입니다.
2. 큐는 우선순위 큐입니다.
3. 의존성과 검토 게이트를 명시합니다.
4. 안전 작업만 배치로 연속 실행할 수 있습니다.
5. 상태는 저장소 파일로 관리합니다.
6. 큐 신규 등록/우선순위 조정/`done` 전이는 PM 세션이 수행합니다.
7. 작업 세션은 할당된 작업 완료 시 상태 전이와 대시보드 동기화를 수행합니다.

## 3. 파일 구조
1. `docs/agent/task-queue-system/queue-index.yaml`: 기계 처리용 인덱스
2. `docs/agent/task-queue-system/QUEUE.md`: 사람이 보는 운영 대시보드
3. `docs/agent/task-queue-system/DONE.md`: 완료 이력 대시보드
4. `docs/agent/task-queue-system/reports/MMDD-HHMM-*.md`: 리포트 산출물
5. `docs/agent/task-queue-system/items/MMDD-HHMM-*.md`: 활성 작업지시서
6. `docs/agent/task-queue-system/items/done/MMDD-HHMM-*.md`: 완료 작업지시서

## 4. 작업 메타데이터 스키마
`queue-index.yaml`의 각 작업 항목은 다음 필드를 가집니다.
1. `id`
2. `file`
3. `title`
4. `priority` (`p0|p1|p2|p3`)
5. `status` (`ready|in_progress|awaiting_review|done|canceled`)
6. `approval` (`none|required`)
7. `risk` (`low|medium|high`)
8. `depends_on` (선행 작업 ID 목록)
9. `review_after` (작업 후 검토 필요 여부)
10. `estimate_min`
11. `created_at`, `updated_at` (`MM-DD HH:mm`, Asia/Seoul)

## 5. 상태 전이 규칙
1. `ready -> in_progress`: 작업 시작
2. `in_progress -> awaiting_review`: `review_after=true`
3. `in_progress -> done`: `review_after=false`
4. `awaiting_review -> done|ready`: 검토 결과에 따라 전이

`done` 전이 시 파일을 `items/done/`으로 이동하고 `queue-index.yaml`, `QUEUE.md`, `DONE.md`를 동기화합니다.

## 6. 스케줄링 규칙
기본 선택 순서:
1. 후보: `status=ready`
2. 정렬 1순위: `priority` (p0 > p1 > p2 > p3)
3. 정렬 2순위: `created_at` 오름차순

`safe batch` 조건:
1. `approval=none`
2. `risk=low`
3. `review_after=false`
4. 의존성 충족

## 7. 의존성과 검토 게이트
1. 후행 작업은 `depends_on`으로 선행 작업을 명시합니다.
2. 사람 검토가 필요하면 `review_after=true`를 사용합니다.

## 8. 권장 운영 루틴
1. PM 세션에서 작업 등록/우선순위 확정
2. 작업 세션 시작 시 `QUEUE.md` 확인
3. Ready 1건 직렬 처리
4. 완료 시 `DONE.md` 누적 반영
5. 세션 종료 시 `awaiting_review`/`blocked` 요약

## 9. 완료 정의 (DoD)
1. 작업지시서 범위 충족
2. 결과물 반영 완료
3. 검토 게이트가 있으면 승인 완료
4. 인덱스/대시보드 동기화 완료

## 10. 도입 범위
v1은 문서+인덱스 기반 운영입니다. 자동화 스크립트는 필요 시 v2로 확장합니다.

## 11. 마이그레이션 원칙
1. 기존 `docs/*.md` 문서는 레거시 참조로 유지합니다.
2. 신규 작업지시서는 `docs/agent/task-queue-system/items/`에 작성합니다.
3. 활성 상태는 파일 이동 없이 `status`로 관리합니다.
4. `done` 전이 시에만 `items/done/`으로 이동합니다.
