# 작업 보드 시스템 가이드

## 파일명 규칙

- 모든 작업지시서 Markdown 파일은 `MMDD-HHMM-...` 형식의 타임스탬프 접두사로 시작합니다.
- 타임스탬프는 한국 시간(`Asia/Seoul`) 기준으로 생성합니다.
- 예시: `0331-2012-reception-modal-product-policy.md`

## 기본 사용 규칙

- 활성 작업(`todo|in_progress|in_review|blocked`)은 모두 `docs/task-board/items/` 디렉터리에 저장합니다.
- 완료 작업은 `board-index.yaml`에서 제거하고, 작업지시서 파일은 즉시 `docs/task-board/items/done/`으로 이동합니다.
- `docs/task-board` 루트에는 시스템 문서와 대시보드만 유지합니다.
- 기본 작업 방식은 현재 체크아웃 브랜치에서 그대로 진행하는 것입니다.
- 사용자가 명시적으로 지시한 경우에만 전용 태스크 브랜치를 만듭니다.

## 이 저장소의 구현 메모

- `board-index.yaml`은 추가 의존성 없이 다루기 위해 JSON 호환 YAML 형식으로 관리합니다.
- 보드 재생성은 `npm run board`로 수행합니다.
- 상태 전이는 `npm run task -- <command>`로 처리합니다.

## 핵심 파일

- `docs/task-board/task-board-system.md`: 운영 모델 상세
- `docs/task-board/board-index.yaml`: 기계 처리용 작업 보드 인덱스
- `docs/task-board/BOARD.md`: 사람이 보는 작업 보드 대시보드
- `docs/task-board/items/`: 활성 작업지시서
- `docs/task-board/items/done/`: 완료 작업 아카이브
- `docs/task-board/scripts/`: 보드 자동화 스크립트

## 빠른 시작

```bash
# 1. 작업 보드 갱신
npm run board

# 2. 작업 시작
npm run task -- start 0331-2012

# 3. 리뷰 준비
npm run task -- review 0331-2012

# 4. 완료 처리
npm run task -- done 0331-2012
```

## 상태

- `todo`
- `in_progress`
- `in_review`
- `blocked`

## 담당자 기준

- `assignee: woz` → 플랫폼 개발
- `assignee: buzz` → 마케팅 및 배포
- `assignee: clodali` → 작품 창작
- `assignee: bird` → PM, 조율, 문서화
