const fs = require('fs');
const path = require('path');

const BOARD_INDEX_PATH = path.join(__dirname, '..', 'board-index.yaml');
const BOARD_MD_PATH = path.join(__dirname, '..', 'BOARD.md');
const BOARD_DIR_PATH = path.dirname(BOARD_MD_PATH);
const REPO_ROOT_PATH = path.join(__dirname, '..', '..', '..');

function loadBoardIndex() {
  return JSON.parse(fs.readFileSync(BOARD_INDEX_PATH, 'utf8'));
}

function getKoreanTimestamp() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date());
  const lookup = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
  return `${lookup.month}-${lookup.day} ${lookup.hour}:${lookup.minute}`;
}

function toBoardRelativeLink(repoRelativePath) {
  const absoluteTargetPath = path.join(REPO_ROOT_PATH, repoRelativePath);
  return path.relative(BOARD_DIR_PATH, absoluteTargetPath).replace(/\\/g, '/');
}

function renderTodoRows(tasks) {
  if (tasks.length === 0) {
    return '| - | - | - | - | - | - | - | - | - | - |';
  }

  return tasks.map((task, index) => {
    const prCell = task.pr_url ? `[#${task.pr_number || '?'}](${task.pr_url})` : '-';
    return `| ${index + 1} | ${task.priority || '-'} | ${task.id} | ${task.title} | ${task.assignee || '-'} | ${task.branch_name || '-'} | ${prCell} | ${task.review_state || '-'} | ${task.last_commit || '-'} | [링크](${toBoardRelativeLink(task.file)}) |`;
  }).join('\n');
}

function renderInProgressRows(tasks) {
  if (tasks.length === 0) {
    return '| - | - | - | - | - | - | - |';
  }

  return tasks.map(task => `| ${task.id} | ${task.title} | ${task.assignee || '-'} | ${task.branch_name || '-'} | ${task.base_branch || '-'} | ${task.last_commit || '-'} | [링크](${toBoardRelativeLink(task.file)}) |`).join('\n');
}

function renderInReviewRows(tasks) {
  if (tasks.length === 0) {
    return '| - | - | - | - | - | - | - | - |';
  }

  return tasks.map(task => {
    const prCell = task.pr_url ? `[#${task.pr_number || '?'}](${task.pr_url})` : '-';
    return `| ${task.id} | ${task.title} | ${task.assignee || '-'} | ${task.branch_name || '-'} | ${prCell} | ${task.review_state || '-'} | ${task.last_commit || '-'} | [링크](${toBoardRelativeLink(task.file)}) |`;
  }).join('\n');
}

function renderBlockedRows(tasks) {
  if (tasks.length === 0) {
    return '| - | - | - | - | - | - |';
  }

  return tasks.map(task => `| ${task.id} | ${task.title} | ${task.assignee || '-'} | ${task.blocked_reason || '-'} | ${task.blocked_next_action || '-'} | [링크](${toBoardRelativeLink(task.file)}) |`).join('\n');
}

function generateBoard() {
  const data = loadBoardIndex();
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const priorityOrder = data.policy?.priority_order || ['p0', 'p1', 'p2', 'p3'];
  const activeStatuses = ['todo', 'in_progress', 'in_review', 'blocked'];
  const tasksByStatus = {
    todo: [],
    in_progress: [],
    in_review: [],
    blocked: [],
  };

  tasks.forEach(task => {
    if (activeStatuses.includes(task.status)) {
      tasksByStatus[task.status].push(task);
    }
  });

  Object.keys(tasksByStatus).forEach(status => {
    tasksByStatus[status].sort((a, b) => {
      const priorityGap = priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority);
      if (priorityGap !== 0) {
        return priorityGap;
      }
      return a.id.localeCompare(b.id);
    });
  });

  const activeCount = activeStatuses.reduce((sum, status) => sum + tasksByStatus[status].length, 0);
  const now = data.updated_at || getKoreanTimestamp();
  const timezone = data.timezone || 'Asia/Seoul';

  const markdown = `# 작업 보드 대시보드

기준 시간대: \`${timezone}\`
마지막 갱신: \`${now}\`

## 1) 요약

- 활성 작업: ${activeCount}
- Todo: ${tasksByStatus.todo.length}
- In Progress: ${tasksByStatus.in_progress.length}
- In Review: ${tasksByStatus.in_review.length}
- Blocked: ${tasksByStatus.blocked.length}

> board-index.yaml에는 활성 작업만 유지합니다.

## 2) Todo

| 순번 | 우선순위 | ID | 작업명 | 담당자 | 브랜치 | PR | 리뷰 상태 | 최근 커밋 | 파일 |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
${renderTodoRows(tasksByStatus.todo)}

## 3) In Progress

| ID | 작업명 | 담당자 | 브랜치 | base | 최근 커밋 | 파일 |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
${renderInProgressRows(tasksByStatus.in_progress)}

## 4) In Review

| ID | 작업명 | 담당자 | 브랜치 | PR | 리뷰 상태 | 최근 커밋 | 파일 |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
${renderInReviewRows(tasksByStatus.in_review)}

## 5) Blocked

| ID | 작업명 | 담당자 | 막힌 이유 | 다음 액션 | 파일 |
| :-- | :-- | :-- | :-- | :-- | :-- |
${renderBlockedRows(tasksByStatus.blocked)}

## 6) 운영 규칙

1. \`task start\`는 기본적으로 현재 체크아웃 브랜치를 그대로 유지한 채 \`in_progress\`로 전이합니다.
2. 전용 태스크 브랜치는 사용자가 명시적으로 지시한 경우에만 생성합니다.
3. \`in_review\`는 리뷰 준비 완료를 뜻하며 PR 생성을 필수로 요구하지 않습니다.
4. \`task done\`은 완료된 작업지시서를 즉시 \`docs/task-board/items/done/\`으로 이동합니다.

## 7) 에이전트별 작업 현황

**moltvolt 운영 에이전트:**
- **clodali** — 생성형 미술 작품 창작
- **buzz** — 마케팅 캠페인 및 배포
- **woz** — 플랫폼 개발 및 유지보수
- **bird** — PM, 조율, 문서화
`;

  fs.writeFileSync(BOARD_MD_PATH, markdown, 'utf8');
  return markdown;
}

module.exports = { generateBoard };

if (require.main === module) {
  generateBoard();
  console.log('BOARD.md generated');
}
