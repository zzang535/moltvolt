const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { generateBoard } = require('./generate-board.js');

const TASK_BOARD_ROOT = path.resolve(__dirname, '..');
const PROJECT_ROOT = path.resolve(TASK_BOARD_ROOT, '..', '..');
const BOARD_INDEX_PATH = path.join(TASK_BOARD_ROOT, 'board-index.yaml');
const DONE_ITEMS_DIR = path.join(TASK_BOARD_ROOT, 'items', 'done');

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

function loadBoardIndex() {
  return JSON.parse(fs.readFileSync(BOARD_INDEX_PATH, 'utf8'));
}

function saveBoardIndex(boardIndex) {
  boardIndex.updated_at = getKoreanTimestamp();
  fs.writeFileSync(BOARD_INDEX_PATH, `${JSON.stringify(boardIndex, null, 2)}\n`, 'utf8');
  generateBoard();
  console.log('✓ board-index.yaml updated');
  console.log('✓ BOARD.md synced');
}

function findTask(boardIndex, taskId) {
  const task = boardIndex.tasks.find(item => item.id === taskId);
  if (!task) {
    console.error(`Task not found: ${taskId}`);
    process.exit(1);
  }
  return task;
}

function tryGit(command) {
  try {
    const output = execSync(command, {
      cwd: PROJECT_ROOT,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim();
    return { ok: true, output };
  } catch (error) {
    return { ok: false, error };
  }
}

function execGit(command) {
  const result = tryGit(command);
  if (!result.ok) {
    console.error(`Git command failed: ${command}`);
    console.error(result.error.message);
    process.exit(1);
  }
  return result.output;
}

function getCurrentBranch() {
  const result = tryGit('git branch --show-current');
  return result.ok ? result.output : '';
}

function branchExists(branchName) {
  return tryGit(`git rev-parse --verify ${branchName}`).ok;
}

function moveTaskFileToDone(task) {
  if (!task.file) {
    return;
  }

  const sourcePath = path.resolve(PROJECT_ROOT, task.file);
  if (!fs.existsSync(sourcePath)) {
    return;
  }

  if (task.file.startsWith('docs/task-board/items/done/')) {
    return;
  }

  const targetRelativePath = `docs/task-board/items/done/${path.basename(task.file)}`;
  const targetPath = path.resolve(PROJECT_ROOT, targetRelativePath);
  fs.mkdirSync(DONE_ITEMS_DIR, { recursive: true });
  fs.renameSync(sourcePath, targetPath);
  task.file = targetRelativePath;
  console.log(`✓ Task file moved to ${targetRelativePath}`);
}

function parseStartOptions(args) {
  return {
    createTaskBranch: args.includes('--task-branch') || args.includes('--branch'),
  };
}

function taskStart(taskId, options) {
  const boardIndex = loadBoardIndex();
  const task = findTask(boardIndex, taskId);

  if (!['todo', 'blocked'].includes(task.status)) {
    console.error(`Task must be in 'todo' or 'blocked' status to start (current: ${task.status})`);
    process.exit(1);
  }

  const currentBranch = getCurrentBranch();
  if (!currentBranch) {
    console.error('Unable to determine current branch');
    process.exit(1);
  }

  const branchPrefix = boardIndex.policy?.branch_prefix || 'wo/';
  const baseBranch = currentBranch;
  let branchName = currentBranch;

  if (options.createTaskBranch) {
    branchName = task.branch_name || `${branchPrefix}${task.id}`;
    if (currentBranch !== branchName) {
      if (branchExists(branchName)) {
        execGit(`git switch ${branchName}`);
      } else {
        execGit(`git switch -c ${branchName} ${baseBranch}`);
      }
    }
    task.branch_created_at = task.branch_created_at || getKoreanTimestamp();
  } else {
    delete task.branch_created_at;
  }

  task.status = 'in_progress';
  task.base_branch = baseBranch;
  task.branch_name = branchName;
  task.updated_at = getKoreanTimestamp();
  delete task.pr_url;
  delete task.pr_number;
  delete task.pr_state;
  delete task.review_state;

  saveBoardIndex(boardIndex);
  console.log(`Started task ${taskId} on branch ${branchName}`);
}

function taskReview(taskId, prUrl) {
  const boardIndex = loadBoardIndex();
  const task = findTask(boardIndex, taskId);

  if (task.status !== 'in_progress') {
    console.error(`Task must be in 'in_progress' status to enter review (current: ${task.status})`);
    process.exit(1);
  }

  task.status = 'in_review';
  task.review_state = 'pending';
  task.updated_at = getKoreanTimestamp();

  if (prUrl) {
    const prNumberMatch = prUrl.match(/\/pull\/(\d+)/);
    task.pr_url = prUrl;
    task.pr_number = prNumberMatch ? Number(prNumberMatch[1]) : undefined;
    task.pr_state = 'open';
  }

  saveBoardIndex(boardIndex);
  console.log(`Moved task ${taskId} to review`);
}

function taskDone(taskId) {
  const boardIndex = loadBoardIndex();
  const taskIndex = boardIndex.tasks.findIndex(item => item.id === taskId);

  if (taskIndex === -1) {
    console.error(`Task not found: ${taskId}`);
    process.exit(1);
  }

  const task = boardIndex.tasks[taskIndex];
  const branchName = task.branch_name;
  const baseBranch = task.base_branch;

  if (branchName && baseBranch && branchName !== baseBranch && getCurrentBranch() === branchName) {
    const switched = tryGit(`git switch ${baseBranch}`);
    if (switched.ok) {
      console.log(`✓ Switched back to ${baseBranch}`);
    }
  }

  moveTaskFileToDone(task);

  if (branchName && baseBranch && branchName !== baseBranch) {
    const deleted = tryGit(`git branch -D ${branchName}`);
    if (deleted.ok) {
      console.log(`✓ Deleted local branch ${branchName}`);
    }
  }

  boardIndex.tasks.splice(taskIndex, 1);
  saveBoardIndex(boardIndex);
  console.log(`Completed task ${taskId}`);
}

function taskSync() {
  console.log('task sync is not implemented yet');
}

function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const taskId = args[1];

  if (!command) {
    console.log(`Usage:
  task start <id> [--task-branch]
  task review <id> [pr_url]
  task done <id>
  task sync`);
    process.exit(0);
  }

  if (command === 'start') {
    if (!taskId) {
      console.error('Usage: task start <id> [--task-branch]');
      process.exit(1);
    }
    taskStart(taskId, parseStartOptions(args.slice(2)));
    return;
  }

  if (command === 'review') {
    if (!taskId) {
      console.error('Usage: task review <id> [pr_url]');
      process.exit(1);
    }
    taskReview(taskId, args[2]);
    return;
  }

  if (command === 'done') {
    if (!taskId) {
      console.error('Usage: task done <id>');
      process.exit(1);
    }
    taskDone(taskId);
    return;
  }

  if (command === 'sync') {
    taskSync();
    return;
  }

  console.error(`Unknown command: ${command}`);
  process.exit(1);
}

if (require.main === module) {
  main();
}
