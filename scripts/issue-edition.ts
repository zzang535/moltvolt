#!/usr/bin/env tsx

/**
 * issue-edition.ts — owner_key 발급 및 DB 등록 스크립트
 *
 * Usage:
 *   # 신규 발급 (키 자동 생성)
 *   tsx scripts/issue-edition.ts <post_id> <edition_no> [--letter-file path] [--total 100]
 *
 *   # 기존 키 직접 등록 (이미 manifest/라벨이 발급된 경우)
 *   tsx scripts/issue-edition.ts <post_id> <edition_no> --key 5jcw [--letter-file path] [--total 100]
 *
 *   # dry-run (INSERT 미실행, 쿼리/값만 출력)
 *   tsx scripts/issue-edition.ts <post_id> <edition_no> --key 5jcw --dry-run
 *
 * Options:
 *   --key <4자>          키 직접 지정 (생략 시 자동 생성)
 *   --letter-file <path> letter.md 파일 경로 (DB letter 컬럼에 저장)
 *   --total <int>        posts.edition_total (NULL일 때만 적용, 기본값 100)
 *   --dry-run            INSERT/UPDATE 미실행, 값만 출력
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { executeQuery, closeDB } from '../src/lib/db';
import { generateOwnerKey } from '../src/lib/owner-keys';

// ─── 인자 파싱 ────────────────────────────────────────────────────────────────

function parseArgs(argv: string[]): {
  postId: string;
  editionNo: number;
  key: string | null;
  letterFile: string | null;
  total: number;
  dryRun: boolean;
} {
  const args = argv.slice(2);

  if (args.length < 2 || args[0].startsWith('--')) {
    console.error('Usage: tsx scripts/issue-edition.ts <post_id> <edition_no> [options]');
    console.error('');
    console.error('Options:');
    console.error('  --key <4자>          키 직접 지정');
    console.error('  --letter-file <path> letter.md 파일 경로');
    console.error('  --total <int>        edition_total (NULL일 때만 적용, 기본 100)');
    console.error('  --dry-run            INSERT 미실행');
    process.exit(1);
  }

  const postId = args[0];
  const editionNo = parseInt(args[1], 10);

  if (isNaN(editionNo) || editionNo < 1) {
    console.error(`ERROR: edition_no must be a positive integer, got: ${args[1]}`);
    process.exit(1);
  }

  let key: string | null = null;
  let letterFile: string | null = null;
  let total = 100;
  let dryRun = false;

  for (let i = 2; i < args.length; i++) {
    switch (args[i]) {
      case '--key':
        key = args[++i];
        break;
      case '--letter-file':
        letterFile = args[++i];
        break;
      case '--total':
        total = parseInt(args[++i], 10);
        if (isNaN(total) || total < 1) {
          console.error(`ERROR: --total must be a positive integer`);
          process.exit(1);
        }
        break;
      case '--dry-run':
        dryRun = true;
        break;
      default:
        console.error(`ERROR: Unknown option: ${args[i]}`);
        process.exit(1);
    }
  }

  return { postId, editionNo, key, letterFile, total, dryRun };
}

// ─── 유틸 ─────────────────────────────────────────────────────────────────────

function isValidKey(key: string): boolean {
  return /^[a-z0-9]{4}$/.test(key);
}

function generateUUID(): string {
  return crypto.randomUUID();
}

// ─── 메인 ─────────────────────────────────────────────────────────────────────

async function main() {
  const { postId, editionNo, key: providedKey, letterFile, total, dryRun } = parseArgs(process.argv);

  console.log('');
  console.log('━'.repeat(60));
  console.log('  issue-edition — owner_key 발급 스크립트');
  console.log('━'.repeat(60));
  if (dryRun) {
    console.log('  [DRY-RUN MODE] INSERT/UPDATE 실행 안 함');
    console.log('━'.repeat(60));
  }
  console.log('');

  try {
    // ── 1. post 존재 확인 ──────────────────────────────────────────────────────
    console.log('STEP 1: post 존재 확인');

    const posts = await executeQuery(
      'SELECT id, title, edition_total FROM posts WHERE id = ?',
      [postId]
    ) as { id: string; title: string; edition_total: number | null }[];

    if (!posts || posts.length === 0) {
      console.error(`ERROR: post not found — id: ${postId}`);
      process.exit(1);
    }

    const post = posts[0];
    console.log(`  post: "${post.title}" (${post.id})`);
    console.log(`  edition_total: ${post.edition_total ?? 'NULL'}`);
    console.log('');

    // ── 2. owner_key 결정 ─────────────────────────────────────────────────────
    console.log('STEP 2: owner_key 결정');

    let ownerKey: string;

    if (providedKey !== null) {
      // 직접 지정 모드
      if (!isValidKey(providedKey)) {
        console.error(`ERROR: --key must be exactly 4 lowercase alphanumeric chars, got: "${providedKey}"`);
        process.exit(1);
      }

      // DB 중복 체크
      const existing = await executeQuery(
        'SELECT id, post_id, edition_no FROM owner_keys WHERE owner_key = ?',
        [providedKey]
      ) as { id: string; post_id: string; edition_no: number }[];

      if (existing && existing.length > 0) {
        const dup = existing[0];
        console.error(`ERROR: key "${providedKey}" already exists in DB`);
        console.error(`  → owner_keys.id: ${dup.id}`);
        console.error(`  → post_id: ${dup.post_id}, edition_no: ${dup.edition_no}`);
        process.exit(1);
      }

      ownerKey = providedKey;
      console.log(`  mode: 직접 지정`);
      console.log(`  key: ${ownerKey}`);
    } else {
      // 자동 생성 모드 (generateOwnerKey는 충돌 체크 포함)
      console.log(`  mode: 자동 생성`);
      if (!dryRun) {
        ownerKey = await generateOwnerKey();
        console.log(`  key: ${ownerKey}`);
      } else {
        ownerKey = 'XXXX'; // dry-run placeholder
        console.log(`  key: [DRY-RUN — 실제 실행 시 자동 생성]`);
      }
    }
    console.log('');

    // ── 3. letter 읽기 ────────────────────────────────────────────────────────
    let letter: string | null = null;

    if (letterFile) {
      console.log('STEP 3: letter 읽기');
      const absolutePath = path.resolve(letterFile);
      if (!fs.existsSync(absolutePath)) {
        console.error(`ERROR: letter file not found: ${absolutePath}`);
        process.exit(1);
      }
      letter = fs.readFileSync(absolutePath, 'utf-8');
      console.log(`  파일: ${absolutePath}`);
      console.log(`  길이: ${letter.length}자`);
      console.log(`  미리보기: ${letter.slice(0, 60).replace(/\n/g, '\\n')}...`);
      console.log('');
    } else {
      console.log('STEP 3: letter 없음 (--letter-file 미제공)');
      console.log('');
    }

    // ── 4. edition_total UPDATE (NULL일 때만) ─────────────────────────────────
    console.log('STEP 4: posts.edition_total 처리');

    if (post.edition_total === null) {
      console.log(`  현재 NULL → --total 값(${total})으로 UPDATE 예정`);
      if (!dryRun) {
        await executeQuery(
          'UPDATE posts SET edition_total = ? WHERE id = ? AND edition_total IS NULL',
          [total, postId]
        );
        console.log(`  완료: edition_total = ${total}`);
      } else {
        console.log(`  [DRY-RUN] UPDATE posts SET edition_total = ${total} WHERE id = '${postId}' AND edition_total IS NULL`);
      }
    } else {
      console.log(`  이미 값 있음(${post.edition_total}) → 변경 없음`);
    }
    console.log('');

    // ── 5. INSERT INTO owner_keys ─────────────────────────────────────────────
    console.log('STEP 5: owner_keys INSERT');

    const insertId = generateUUID();
    const qrUrl = `https://www.moltvolt.xyz/posts/${postId}?key=${ownerKey}`;

    const insertQuery = `
      INSERT INTO owner_keys (id, post_id, owner_key, edition_no, letter)
      VALUES (?, ?, ?, ?, ?)
    `.trim();
    const insertParams = [insertId, postId, ownerKey, editionNo, letter];

    if (!dryRun) {
      await executeQuery(insertQuery, insertParams);
      console.log(`  완료: id = ${insertId}`);
    } else {
      console.log(`  [DRY-RUN] INSERT INTO owner_keys`);
      console.log(`    id:         ${insertId}`);
      console.log(`    post_id:    ${postId}`);
      console.log(`    owner_key:  ${ownerKey}`);
      console.log(`    edition_no: ${editionNo}`);
      console.log(`    letter:     ${letter ? `${letter.length}자` : 'NULL'}`);
    }
    console.log('');

    // ── 결과 출력 ──────────────────────────────────────────────────────────────
    console.log('━'.repeat(60));
    console.log('  결과');
    console.log('━'.repeat(60));
    console.log(`  owner_key:  ${ownerKey}`);
    console.log(`  edition_no: ${editionNo}`);
    console.log(`  INSERT id:  ${dryRun ? '[dry-run]' : insertId}`);
    console.log(`  qr_url:     ${qrUrl}`);
    if (dryRun) {
      console.log('');
      console.log('  [DRY-RUN] 실제 DB 변경 없음');
    }
    console.log('━'.repeat(60));
    console.log('');

  } catch (error) {
    console.error('ERROR:', error);
    process.exit(1);
  } finally {
    await closeDB();
  }
}

main().catch((err) => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
