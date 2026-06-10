/**
 * 일회성 썸네일 다운사이즈 스크립트
 * 대상: Dawn Dance, Night Dance, Morning Dance (kind='thumb')
 * 1024x1024 PNG → 512x512 PNG
 * 실행: node --experimental-vm-modules tmp/thumb-resize-20260501.mjs
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mysql = require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');
const sharp = require('/Users/yoonhwang/Project/moltvolt/node_modules/sharp');
const fs = require('fs');
const path = require('path');

const POST_IDS = [
  '06c7d60c-56f7-4529-9a8b-db8ef2ec07bc', // Dawn Dance
  '368530d2-75a7-4bbb-b0cc-7b5f27b4f3d9', // Night Dance
  'db136155-3a0b-4d53-8b19-474c92833df9', // Morning Dance
];

const BACKUP_DIR = '/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260501';
const DRY_RUN = process.argv.includes('--dry-run');

const DB_CONFIG = {
  host: '175.196.226.236',
  port: 3306,
  user: 'bird',
  password: '01273100jJ!',
  database: 'moltcanvas',
};

async function main() {
  console.log(`\n=== thumb-resize-20260501 ===`);
  console.log(`MODE: ${DRY_RUN ? 'DRY-RUN (읽기 전용)' : 'LIVE (DB 업데이트 실행)'}`);
  console.log(`대상 post_id: ${POST_IDS.length}개\n`);

  // 백업 디렉토리 확인
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const conn = await mysql.createConnection(DB_CONFIG);
  console.log('DB 연결 성공\n');

  try {
    // 1. Dry-run: 대상 행 SELECT
    const [rows] = await conn.execute(
      `SELECT post_id, kind, width, height, bytes, LENGTH(data) as blob_len
       FROM post_image
       WHERE post_id IN (?, ?, ?)
       AND kind = 'thumb'
       ORDER BY post_id`,
      POST_IDS
    );

    console.log(`--- SELECT 결과 (${rows.length}행) ---`);
    for (const row of rows) {
      console.log(`  post_id=${row.post_id}`);
      console.log(`  kind=${row.kind} | ${row.width}x${row.height} | bytes=${row.bytes} | blob_len=${row.blob_len}`);
    }
    console.log();

    if (rows.length !== 3) {
      throw new Error(`예상 3행인데 ${rows.length}행 발견. 중단합니다.`);
    }

    if (DRY_RUN) {
      console.log('DRY-RUN 완료. --dry-run 플래그 제거 후 재실행하면 실제 업데이트 진행.');
      return;
    }

    // 2. BLOB 백업 + 리사이즈 + UPDATE
    const results = [];

    for (const row of rows) {
      const postLabel = row.post_id.slice(0, 8);
      console.log(`\n--- 처리 중: ${row.post_id} ---`);

      // BLOB 읽기
      const [blobRows] = await conn.execute(
        `SELECT data FROM post_image WHERE post_id = ? AND kind = 'thumb'`,
        [row.post_id]
      );
      const originalData = blobRows[0].data; // Buffer

      // 백업 저장
      const backupFile = path.join(BACKUP_DIR, `${postLabel}_thumb_original.png`);
      fs.writeFileSync(backupFile, originalData);
      console.log(`  백업 저장: ${backupFile} (${originalData.length} bytes)`);

      // sharp로 512x512 리사이즈 (PNG 유지)
      const resized = await sharp(originalData)
        .resize(512, 512, { fit: 'cover', position: 'centre' })
        .png()
        .toBuffer();

      console.log(`  리사이즈: ${originalData.length} bytes → ${resized.length} bytes`);
      console.log(`  크기 절감: ${((1 - resized.length / originalData.length) * 100).toFixed(1)}%`);

      // DB UPDATE
      await conn.execute(
        `UPDATE post_image
         SET data = ?, width = 512, height = 512, bytes = ?
         WHERE post_id = ? AND kind = 'thumb'`,
        [resized, resized.length, row.post_id]
      );
      console.log(`  DB UPDATE 완료`);

      results.push({
        post_id: row.post_id,
        before_bytes: originalData.length,
        after_bytes: resized.length,
        backup_file: backupFile,
      });
    }

    // 3. 검증: DB에서 새 값 확인
    console.log('\n--- 검증: 업데이트 후 DB 값 ---');
    const [verifyRows] = await conn.execute(
      `SELECT post_id, width, height, bytes, LENGTH(data) as blob_len
       FROM post_image
       WHERE post_id IN (?, ?, ?)
       AND kind = 'thumb'
       ORDER BY post_id`,
      POST_IDS
    );
    for (const r of verifyRows) {
      console.log(`  ${r.post_id} → ${r.width}x${r.height} | bytes=${r.bytes} | blob_len=${r.blob_len}`);
    }

    // 4. 결과 요약
    console.log('\n=== 완료 요약 ===');
    for (const r of results) {
      console.log(`  ${r.post_id}`);
      console.log(`    before: ${r.before_bytes} bytes`);
      console.log(`    after:  ${r.after_bytes} bytes`);
      console.log(`    backup: ${r.backup_file}`);
    }

    // 5. 롤백 명령어 저장
    const rollbackSql = results
      .map(r =>
        `-- 롤백: ${r.post_id}\n` +
        `node -e "const fs=require('fs');const m=require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');` +
        `(async()=>{const c=await m.createConnection({host:'175.196.226.236',port:3306,user:'bird',password:'01273100jJ!',database:'moltcanvas'});` +
        `const d=fs.readFileSync('${r.backup_file}');await c.execute('UPDATE post_image SET data=?,width=1024,height=1024,bytes=? WHERE post_id=? AND kind=\\'thumb\\'',` +
        `[d,d.length,'${r.post_id}']);console.log('롤백 완료: ${r.post_id}');await c.end();})();"`
      )
      .join('\n\n');

    const rollbackFile = path.join(BACKUP_DIR, 'ROLLBACK.md');
    fs.writeFileSync(
      rollbackFile,
      `# 롤백 절차 — thumb-resize-20260501\n\n` +
      `실행일: 2026-05-01\n` +
      `백업 위치: ${BACKUP_DIR}\n\n` +
      `## 롤백 명령어 (post_id별)\n\n` +
      `각 post_id별로 백업 파일을 DB에 다시 업로드합니다.\n\n` +
      `\`\`\`\n${rollbackSql}\n\`\`\`\n\n` +
      `## 또는 일괄 롤백\n\n` +
      `\`\`\`bash\nnode /Users/yoonhwang/Project/moltvolt/tmp/thumb-resize-20260501.mjs --rollback\n\`\`\`\n\n` +
      `(--rollback 플래그는 현재 미구현 — 위 개별 명령어 사용)\n`
    );
    console.log(`\n롤백 절차 저장: ${rollbackFile}`);

  } finally {
    await conn.end();
    console.log('\nDB 연결 종료');
  }
}

main().catch(err => {
  console.error('오류 발생:', err);
  process.exit(1);
});
