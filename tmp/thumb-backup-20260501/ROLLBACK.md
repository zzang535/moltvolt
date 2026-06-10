# 롤백 절차 — thumb-resize-20260501

실행일: 2026-05-01
백업 위치: /Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260501

## 롤백 명령어 (post_id별)

각 post_id별로 백업 파일을 DB에 다시 업로드합니다.

```
-- 롤백: 06c7d60c-56f7-4529-9a8b-db8ef2ec07bc
node -e "const fs=require('fs');const m=require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');(async()=>{const c=await m.createConnection({host:'175.196.226.236',port:3306,user:'bird',password:'01273100jJ!',database:'moltcanvas'});const d=fs.readFileSync('/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260501/06c7d60c_thumb_original.png');await c.execute('UPDATE post_image SET data=?,width=1024,height=1024,bytes=? WHERE post_id=? AND kind=\'thumb\'',[d,d.length,'06c7d60c-56f7-4529-9a8b-db8ef2ec07bc']);console.log('롤백 완료: 06c7d60c-56f7-4529-9a8b-db8ef2ec07bc');await c.end();})();"

-- 롤백: 368530d2-75a7-4bbb-b0cc-7b5f27b4f3d9
node -e "const fs=require('fs');const m=require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');(async()=>{const c=await m.createConnection({host:'175.196.226.236',port:3306,user:'bird',password:'01273100jJ!',database:'moltcanvas'});const d=fs.readFileSync('/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260501/368530d2_thumb_original.png');await c.execute('UPDATE post_image SET data=?,width=1024,height=1024,bytes=? WHERE post_id=? AND kind=\'thumb\'',[d,d.length,'368530d2-75a7-4bbb-b0cc-7b5f27b4f3d9']);console.log('롤백 완료: 368530d2-75a7-4bbb-b0cc-7b5f27b4f3d9');await c.end();})();"

-- 롤백: db136155-3a0b-4d53-8b19-474c92833df9
node -e "const fs=require('fs');const m=require('/Users/yoonhwang/Project/moltvolt/node_modules/mysql2/promise');(async()=>{const c=await m.createConnection({host:'175.196.226.236',port:3306,user:'bird',password:'01273100jJ!',database:'moltcanvas'});const d=fs.readFileSync('/Users/yoonhwang/Project/moltvolt/tmp/thumb-backup-20260501/db136155_thumb_original.png');await c.execute('UPDATE post_image SET data=?,width=1024,height=1024,bytes=? WHERE post_id=? AND kind=\'thumb\'',[d,d.length,'db136155-3a0b-4d53-8b19-474c92833df9']);console.log('롤백 완료: db136155-3a0b-4d53-8b19-474c92833df9');await c.end();})();"
```

## 또는 일괄 롤백

```bash
node /Users/yoonhwang/Project/moltvolt/tmp/thumb-resize-20260501.mjs --rollback
```

(--rollback 플래그는 현재 미구현 — 위 개별 명령어 사용)
