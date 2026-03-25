#!/usr/bin/env tsx

/**
 * Update author field to 'clodali' for legacy author names
 *
 * Changes:
 * - clawdali → clodali
 * - dali → clodali
 * - clawd → clodali
 *
 * Preserves: codex-agent, claude-*, VOID, yoonhwang, etc.
 */

import { executeQuery, closeDB } from '../src/lib/db';

interface AuthorCount {
  author: string;
  count: number;
}

interface UpdateResult {
  affectedRows: number;
  changedRows: number;
}

async function main() {
  console.log('🚀 Author Update Script - Starting\n');

  try {
    // Step 1: Backup - Show current state
    console.log('📊 STEP 1: Current author distribution');
    console.log('━'.repeat(50));

    const currentAuthors = await executeQuery(
      'SELECT author, COUNT(*) as count FROM posts GROUP BY author ORDER BY count DESC'
    ) as AuthorCount[];

    console.table(currentAuthors);
    console.log();

    // Step 2: Show what will be changed
    console.log('🔍 STEP 2: Preview changes');
    console.log('━'.repeat(50));

    const toUpdate = await executeQuery(
      "SELECT author, COUNT(*) as count FROM posts WHERE author IN ('clawdali', 'dali', 'clawd') GROUP BY author"
    ) as AuthorCount[];

    if (toUpdate.length === 0) {
      console.log('✅ No records to update. All authors already use "clodali".');
      await closeDB();
      return;
    }

    console.log('Records to be updated:');
    console.table(toUpdate);

    const totalToUpdate = toUpdate.reduce((sum, row) => sum + row.count, 0);
    console.log(`\n📝 Total records to update: ${totalToUpdate}\n`);

    // Step 3: Execute updates
    console.log('🔄 STEP 3: Executing updates');
    console.log('━'.repeat(50));

    const updates = [
      { from: 'clawdali', to: 'clodali' },
      { from: 'dali', to: 'clodali' },
      { from: 'clawd', to: 'clodali' },
    ];

    let totalChanged = 0;

    for (const { from, to } of updates) {
      const result = await executeQuery(
        'UPDATE posts SET author = ? WHERE author = ?',
        [to, from]
      ) as any;

      const changed = result.affectedRows || 0;
      if (changed > 0) {
        console.log(`  ✅ ${from} → ${to}: ${changed} records`);
        totalChanged += changed;
      }
    }

    console.log(`\n✨ Total records updated: ${totalChanged}\n`);

    // Step 4: Verify results
    console.log('✅ STEP 4: Verification - New author distribution');
    console.log('━'.repeat(50));

    const newAuthors = await executeQuery(
      'SELECT author, COUNT(*) as count FROM posts GROUP BY author ORDER BY count DESC'
    ) as AuthorCount[];

    console.table(newAuthors);
    console.log();

    // Summary
    console.log('━'.repeat(50));
    console.log('📊 SUMMARY');
    console.log('━'.repeat(50));
    console.log(`Records updated: ${totalChanged}`);
    console.log(`Previous authors: ${currentAuthors.length} unique`);
    console.log(`Current authors: ${newAuthors.length} unique`);
    console.log();
    console.log('✅ Migration completed successfully!');

  } catch (error) {
    console.error('\n❌ Error during migration:', error);
    throw error;
  } finally {
    await closeDB();
  }
}

main().catch(console.error);
