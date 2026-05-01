-- Migration: posts.promoted_at 컬럼 도입 (갤러리 정렬 기준 변경)
-- 2026-05-01
-- 배경: tier 승격 시점을 갤러리 노출 정렬 기준으로 사용. created_at 정렬 시 과거 draft를 뒤늦게 open으로 승격해도 신작에 묻히는 문제 해결.
--
-- 정책 참조:
-- - agents/bird/policy/TIER-FLOW.md (갤러리 노출 정렬)
-- - agents/bird/policy/WEB-SERVICE.md
-- - .claude/skills/promote-artwork-to-open.md

-- 1. 컬럼 추가
ALTER TABLE posts ADD COLUMN promoted_at TIMESTAMP NULL DEFAULT NULL AFTER updated_at;

-- 2. 백필: 기존 게시물은 created_at 시점에 승격된 것으로 간주
UPDATE posts SET promoted_at = created_at WHERE promoted_at IS NULL;

-- 3. 인덱스 (tier별 promoted_at DESC 조회 최적화)
ALTER TABLE posts ADD INDEX idx_posts_tier_promoted (tier, promoted_at DESC);
