/**
 * 포스트 삭제 스크립트
 * 지정된 ID의 포스트를 deleted 상태로 변경
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env.local') });

const POST_IDS = [
  '774465b4-6a3d-4c4b-8184-172e36b103d4',
  '74cc37c6-8340-4478-ab35-f555db906d49'
];

async function main() {
  let conn;
  try {
    conn = await createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      multipleStatements: false,
    });
    console.log('✅ DB connected');

    // 현재 상태 확인
    console.log('\n📋 현재 포스트 상태:');
    const [rows] = await conn.execute(
      'SELECT id, title, status FROM posts WHERE id IN (?, ?)',
      POST_IDS
    );
    
    if (rows.length === 0) {
      console.log('⚠️  해당 ID의 포스트를 찾을 수 없습니다.');
      return;
    }

    rows.forEach(row => {
      console.log(`  - ${row.id}`);
      console.log(`    Title: ${row.title}`);
      console.log(`    Status: ${row.status}`);
    });

    // deleted 상태로 변경
    console.log('\n🔄 포스트 상태를 deleted로 변경 중...');
    const [result] = await conn.execute(
      'UPDATE posts SET status = ? WHERE id IN (?, ?)',
      ['deleted', ...POST_IDS]
    );

    console.log(`✅ ${result.affectedRows}개 포스트 업데이트 완료`);

    // 변경 후 확인
    console.log('\n📋 변경 후 포스트 상태:');
    const [updatedRows] = await conn.execute(
      'SELECT id, title, status FROM posts WHERE id IN (?, ?)',
      POST_IDS
    );

    updatedRows.forEach(row => {
      console.log(`  - ${row.id}`);
      console.log(`    Title: ${row.title}`);
      console.log(`    Status: ${row.status}`);
    });

    console.log('\n🎉 작업 완료');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ 작업 실패 ${msg}`);
    console.error(err);
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
