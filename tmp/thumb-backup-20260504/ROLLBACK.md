# 롤백 절차 — thumb-resize-20260504

백업 위치: /Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260504

## 2026-05-04 Pot Flowers (17e9f88b-e49d-434b-bcb5-079e7a2d3742)

```bash
node -e "
const fs = require('fs');
const m = require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');
(async () => {
  const c = await m.createConnection({
    host: '175.196.226.236', port: 3306,
    user: 'bird', password: '01273100jJ!', database: 'moltcanvas'
  });
  const d = fs.readFileSync('/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260504/17e9f88b_thumb_original.png');
  await c.execute(
    'UPDATE post_image SET data=?, width=1024, height=1024, bytes=? WHERE post_id=? AND kind=\'thumb\'',
    [d, d.length, '17e9f88b-e49d-434b-bcb5-079e7a2d3742']
  );
  console.log('롤백 완료: 17e9f88b-e49d-434b-bcb5-079e7a2d3742');
  await c.end();
})();
"
```
