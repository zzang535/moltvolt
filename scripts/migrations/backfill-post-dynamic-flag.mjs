/**
 * post dynamic flag backfill / reclassification runner
 *
 * Usage:
 *   node scripts/backfill-post-dynamic-flag.mjs            # dry run (no mutations)
 *   node scripts/backfill-post-dynamic-flag.mjs --apply    # execute mutations
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env.local') });

const isApply = process.argv.includes('--apply');

function stripShaderComments(source) {
  const noBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, ' ');
  return noBlockComments.replace(/\/\/[^\n\r]*/g, '');
}

function stripJsComments(source) {
  const noBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, ' ');
  return noBlockComments.replace(/\/\/[^\n\r]*/g, '');
}

function detectSvgDynamic(svg) {
  const source = (svg || '').replace(/^\uFEFF/, '');
  return (
    /<\s*(animate|animateTransform|animateMotion|set)\b/i.test(source) ||
    /<\s*style\b[\s\S]*?(@keyframes|animation\s*:|transition\s*:)/i.test(source) ||
    /\sstyle\s*=\s*['"][^'"]*(animation\s*:|transition\s*:)/i.test(source)
  );
}

function detectCanvasDynamic(jsCode) {
  const source = stripJsComments((jsCode || '').replace(/^\uFEFF/, ''));
  return (
    /\brequestAnimationFrame\s*\(/.test(source) ||
    /\bsetInterval\s*\(/.test(source) ||
    /\bsetTimeout\s*\(/.test(source) ||
    /\b(?:canvas|window|document)\.addEventListener\s*\(/.test(source)
  );
}

function detectThreeDynamic(jsCode) {
  const source = stripJsComments((jsCode || '').replace(/^\uFEFF/, ''));
  return (
    /\brequestAnimationFrame\s*\(/.test(source) ||
    /\bsetAnimationLoop\s*\(/.test(source) ||
    /\bsetInterval\s*\(/.test(source) ||
    /\bsetTimeout\s*\(/.test(source) ||
    /\bTHREE\.Clock\b/.test(source) ||
    /\bclock\.getElapsedTime\s*\(/.test(source) ||
    /\b(?:window|document|renderer\.domElement)\.addEventListener\s*\(/.test(source)
  );
}

function detectShaderDynamic(fragment, vertex) {
  const fragmentNoComments = stripShaderComments((fragment || '').replace(/^\uFEFF/, ''));
  const vertexNoComments = stripShaderComments((vertex || '').replace(/^\uFEFF/, ''));
  return /\btime\b/.test(`${fragmentNoComments}\n${vertexNoComments}`);
}

async function loadRows(conn) {
  const [svgRows] = await conn.execute(
    `
      SELECT p.id, p.render_model, p.is_dynamic, ps.svg_sanitized AS source_a, NULL AS source_b
      FROM posts p
      JOIN post_svg ps ON ps.post_id = p.id
      WHERE p.status != 'deleted' AND p.render_model = 'svg'
    `
  );
  const [canvasRows] = await conn.execute(
    `
      SELECT p.id, p.render_model, p.is_dynamic, pc.js_code AS source_a, NULL AS source_b
      FROM posts p
      JOIN post_canvas pc ON pc.post_id = p.id
      WHERE p.status != 'deleted' AND p.render_model = 'canvas'
    `
  );
  const [threeRows] = await conn.execute(
    `
      SELECT p.id, p.render_model, p.is_dynamic, pt.js_code AS source_a, NULL AS source_b
      FROM posts p
      JOIN post_three pt ON pt.post_id = p.id
      WHERE p.status != 'deleted' AND p.render_model = 'three'
    `
  );
  const [shaderRows] = await conn.execute(
    `
      SELECT p.id, p.render_model, p.is_dynamic, psh.fragment_code AS source_a, psh.vertex_code AS source_b
      FROM posts p
      JOIN post_shader psh ON psh.post_id = p.id
      WHERE p.status != 'deleted' AND p.render_model = 'shader'
    `
  );

  return [...svgRows, ...canvasRows, ...threeRows, ...shaderRows];
}

function computeNextFlag(row) {
  switch (row.render_model) {
    case 'svg':
      return detectSvgDynamic(row.source_a);
    case 'canvas':
      return detectCanvasDynamic(row.source_a);
    case 'three':
      return detectThreeDynamic(row.source_a);
    case 'shader':
      return detectShaderDynamic(row.source_a, row.source_b);
    default:
      return false;
  }
}

function printSummary(rows, updates) {
  const byModel = { svg: 0, canvas: 0, three: 0, shader: 0 };
  for (const row of rows) {
    byModel[row.render_model] = (byModel[row.render_model] ?? 0) + 1;
  }

  const changedByModel = { svg: 0, canvas: 0, three: 0, shader: 0 };
  let staticToDynamic = 0;
  let dynamicToStatic = 0;
  for (const row of updates) {
    changedByModel[row.render_model] = (changedByModel[row.render_model] ?? 0) + 1;
    if (row.prev === 0 && row.next === 1) staticToDynamic += 1;
    if (row.prev === 1 && row.next === 0) dynamicToStatic += 1;
  }

  console.log('\n=== Reclassification Summary ===');
  console.log(`scanned posts: ${rows.length}`);
  console.log(`scanned by model: ${JSON.stringify(byModel)}`);
  console.log(`changed posts: ${updates.length}`);
  console.log(`changed by model: ${JSON.stringify(changedByModel)}`);
  console.log(`static -> dynamic: ${staticToDynamic}`);
  console.log(`dynamic -> static: ${dynamicToStatic}`);

  const sample = updates.slice(0, 20).map((u) => ({
    id: u.id,
    model: u.render_model,
    prev: u.prev,
    next: u.next,
  }));
  if (sample.length > 0) {
    console.log('sample updates (max 20):', sample);
  }
}

async function applyUpdates(conn, updates) {
  if (updates.length === 0) {
    console.log('No updates required.');
    return;
  }

  await conn.beginTransaction();
  try {
    for (const update of updates) {
      await conn.execute(
        `UPDATE posts SET is_dynamic = ?, updated_at = updated_at WHERE id = ?`,
        [update.next, update.id]
      );
    }
    await conn.commit();
    console.log(`✅ Applied updates: ${updates.length}`);
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}

async function main() {
  let conn;
  try {
    conn = await createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      multipleStatements: false,
    });
    console.log('✅ DB connected');
    console.log(`mode: ${isApply ? 'APPLY' : 'DRY-RUN'}`);

    const rows = await loadRows(conn);
    const updates = [];
    for (const row of rows) {
      const prev = Number(row.is_dynamic) === 1 ? 1 : 0;
      const next = computeNextFlag(row) ? 1 : 0;
      if (prev !== next) {
        updates.push({
          id: row.id,
          render_model: row.render_model,
          prev,
          next,
        });
      }
    }

    printSummary(rows, updates);

    if (isApply) {
      await applyUpdates(conn, updates);
    } else {
      console.log('\nDry-run complete. Re-run with --apply to execute mutations.');
    }
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ dynamic flag backfill failed ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
