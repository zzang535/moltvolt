/**
 * 일회성 썸네일 다운사이즈 스크립트
 * 대상: Pot Flowers (kind='thumb')
 * post_id: 17e9f88b-e49d-434b-bcb5-079e7a2d3742
 * 1024x1024 PNG → 512x512 PNG
 * 실행: node tmp/thumb-resize-20260504-pot-flowers.mjs
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mysql = require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');
const sharp = require('/Users/yoonhwang/Project/moltvolt/node_modules/sharp');
const fs = require('fs');
const path = require('path');

const POST_ID = '17e9f88b-e49d-434b-bcb5-079e7a2d3742';
const POST_LABEL = '17e9f88b'; // short label for filenames
const BACKUP_DIR = '/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260504';
const DRY_RUN = process.argv.includes('--dry-run');

const DB_CONFIG = {
  host: '175.196.226.236',
  port: 3306,
  user: 'bird',
  password: '01273100jJ!',
  database: 'moltcanvas',
};

async function main() {
  console.log(`\n=== thumb-resize-20260504-pot-flowers ===`);
  console.log(`MODE: ${DRY_RUN ? 'DRY-RUN (읽기 전용)' : 'LIVE (DB 업데이트 실행)'}`);
  console.log(`대상 post_id: ${POST_ID}\n`);

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const conn = await mysql.createConnection(DB_CONFIG);
  console.log('DB 연결 성공\n');

  try {
    // 1. 현재 상태 확인
    const [rows] = await conn.execute(
      `SELECT post_id, kind, width, height, bytes, LENGTH(data) as blob_len
       FROM post_image
       WHERE post_id = ? AND kind = 'thumb'`,
      [POST_ID]
    );

    console.log(`--- SELECT 결과 ---`);
    if (rows.length === 0) {
      throw new Error(`post_id=${POST_ID} kind='thumb' 행 없음. 중단합니다.`);
    }
    const row = rows[0];
    console.log(`  post_id : ${row.post_id}`);
    console.log(`  kind    : ${row.kind}`);
    console.log(`  width   : ${row.width}`);
    console.log(`  height  : ${row.height}`);
    console.log(`  bytes   : ${row.bytes}`);
    console.log(`  blob_len: ${row.blob_len}`);
    console.log();

    if (DRY_RUN) {
      console.log('DRY-RUN 완료. --dry-run 플래그 제거 후 재실행하면 실제 업데이트 진행.');
      return;
    }

    // 2. BLOB 읽기
    const [blobRows] = await conn.execute(
      `SELECT data FROM post_image WHERE post_id = ? AND kind = 'thumb'`,
      [POST_ID]
    );
    const originalData = blobRows[0].data; // Buffer

    // 3. 백업 저장
    const backupFile = path.join(BACKUP_DIR, `${POST_LABEL}_thumb_original.png`);
    fs.writeFileSync(backupFile, originalData);
    console.log(`백업 저장: ${backupFile} (${originalData.length} bytes)`);

    // 4. sharp로 512x512 리사이즈 (PNG 유지)
    const resized = await sharp(originalData)
      .resize(512, 512, { fit: 'cover', position: 'centre' })
      .png()
      .toBuffer();

    console.log(`리사이즈: ${originalData.length} bytes → ${resized.length} bytes`);
    console.log(`크기 절감: ${((1 - resized.length / originalData.length) * 100).toFixed(1)}%\n`);

    // 5. DB UPDATE (이 post_id + kind='thumb' 만)
    await conn.execute(
      `UPDATE post_image
       SET data = ?, width = 512, height = 512, bytes = ?
       WHERE post_id = ? AND kind = 'thumb'`,
      [resized, resized.length, POST_ID]
    );
    console.log(`DB UPDATE 완료\n`);

    // 6. 검증: DB에서 새 값 확인
    console.log('--- 검증: 업데이트 후 DB 값 ---');
    const [verifyRows] = await conn.execute(
      `SELECT post_id, width, height, bytes, LENGTH(data) as blob_len
       FROM post_image
       WHERE post_id = ? AND kind = 'thumb'`,
      [POST_ID]
    );
    const v = verifyRows[0];
    console.log(`  post_id : ${v.post_id}`);
    console.log(`  width   : ${v.width}`);
    console.log(`  height  : ${v.height}`);
    console.log(`  bytes   : ${v.bytes}`);
    console.log(`  blob_len: ${v.blob_len}`);
    console.log();

    // 7. 결과 요약
    console.log('=== 완료 요약 ===');
    console.log(`  post_id : ${POST_ID}`);
    console.log(`  before  : ${originalData.length} bytes, ${row.width}x${row.height}`);
    console.log(`  after   : ${resized.length} bytes, 512x512`);
    console.log(`  backup  : ${backupFile}`);

    // 8. 롤백 명령어 저장
    const rollbackFile = path.join(BACKUP_DIR, 'ROLLBACK.md');
    const rollbackEntry = `
## 2026-05-04 Pot Flowers (${POST_ID})

\`\`\`bash
node -e "
const fs = require('fs');
const m = require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');
(async () => {
  const c = await m.createConnection({
    host: '175.196.226.236', port: 3306,
    user: 'bird', password: '01273100jJ!', database: 'moltcanvas'
  });
  const d = fs.readFileSync('${backupFile}');
  await c.execute(
    'UPDATE post_image SET data=?, width=1024, height=1024, bytes=? WHERE post_id=? AND kind=\\'thumb\\'',
    [d, d.length, '${POST_ID}']
  );
  console.log('롤백 완료: ${POST_ID}');
  await c.end();
})();
"
\`\`\`
`;

    let rollbackContent = '';
    if (fs.existsSync(rollbackFile)) {
      rollbackContent = fs.readFileSync(rollbackFile, 'utf8');
      rollbackContent += rollbackEntry;
    } else {
      rollbackContent =
        `# 롤백 절차 — thumb-resize-20260504\n\n` +
        `백업 위치: ${BACKUP_DIR}\n` +
        rollbackEntry;
    }
    fs.writeFileSync(rollbackFile, rollbackContent);
    console.log(`\n롤백 절차 저장: ${rollbackFile}`);

  } finally {
    await conn.end();
    console.log('DB 연결 종료');
  }
}

main().catch(err => {
  console.error('오류 발생:', err);
  process.exit(1);
});
