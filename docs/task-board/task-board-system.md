# 작업 보드 시스템 v2

## 1. 목적

이 시스템은 우선순위 큐가 아니라, 현재 진행 중인 작업을 브랜치와 리뷰 상태 중심으로 추적하는 task board다.

핵심 문제는 다음 4가지다.

1. 어떤 작업이 어느 브랜치에서 진행 중인지 바로 보이지 않는 문제
2. 리뷰 준비가 끝났는지, 아직 진행 중인지 구분되지 않는 문제
3. 완료가 "로컬 수정 끝"인지 "실제 반영 완료"인지 섞이는 문제
4. 작업지시서 본문과 보드 현황이 따로 노는 문제

## 2. 핵심 원칙

1. 이 시스템은 자동 스케줄러가 아니라 수동 운영 task board다.
2. 상태는 실제 Git/리뷰 진행 상태를 따라간다.
3. 작업지시서 본문, `board-index.yaml`, `BOARD.md`는 항상 한 세트로 동기화한다.
4. 별도 지시가 없으면 현재 체크아웃 브랜치에서 그대로 작업한다.
5. 사용자가 명시적으로 요구한 경우에만 전용 태스크 브랜치를 만든다.
6. 완료 처리 시에는 활성 인덱스에서 task를 제거하고 작업 파일을 `items/done/`으로 이동한다.

## 3. 파일 구조

1. `docs/task-board/board-index.yaml`
   - 작업 보드 메타데이터 인덱스
2. `docs/task-board/BOARD.md`
   - 사람이 보는 작업 보드 대시보드
3. `docs/task-board/items/MMDD-HHMM-*.md`
   - 활성 작업지시서
4. `docs/task-board/items/done/MMDD-HHMM-*.md`
   - 완료 작업 아카이브
5. `docs/task-board/scripts/generate-board.js`
   - `BOARD.md` 생성 스크립트
6. `docs/task-board/scripts/task.js`
   - 상태 전이 스크립트

## 4. 상태 전이 규칙

1. `todo -> in_progress`
   - 현재 브랜치를 `base_branch`와 `branch_name`으로 기록
   - 전용 태스크 브랜치를 쓸 경우 `branch_name`만 별도 기록
2. `in_progress -> in_review`
   - 구현 완료 및 리뷰 준비 완료
   - 필요하면 `pr_url`, `pr_state`, `review_state`를 함께 기록
3. `in_progress|in_review -> blocked`
   - 외부 의사결정, 의존성, 환경 이슈로 진행 불가
4. `in_review -> done`
   - 결과 반영 완료
   - 활성 인덱스에서 제거
   - 작업 파일을 `items/done/`으로 이동

## 5. 필수 메타데이터

- `id`
- `title`
- `status`
- `priority`
- `assignee`
- `file`
- `created_at`
- `updated_at`

## 6. 권장 메타데이터

- `base_branch`
- `branch_name`
- `branch_created_at`
- `pr_number`
- `pr_url`
- `pr_state`
- `review_state`
- `last_commit`
- `delivery_type`
- `note`

## 7. 운영 루틴

1. 작업지시서 생성
2. `board-index.yaml` 등록
3. `npm run board` 실행
4. 작업 시작 시 `npm run task -- start <id>`
5. 리뷰 준비 시 `npm run task -- review <id> [pr_url]`
6. 완료 시 `npm run task -- done <id>`

## 8. 현재 저장소 적용 범위

- 신규 작업 등록과 현행 운영은 `docs/task-board/**` 기준으로 한다.
