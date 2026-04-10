-- Migration: Ownership Claim MVP
-- 2026-04-10

-- 1. posts 테이블에 edition_total 컬럼 추가
ALTER TABLE posts ADD COLUMN edition_total SMALLINT UNSIGNED NULL
  COMMENT '한번 설정 후 변경 금지 — owner_key 발급 후 수정 시 에디션 표시 불일치';

-- 2. owner_keys 테이블 신규 생성
CREATE TABLE owner_keys (
  id          CHAR(36) NOT NULL PRIMARY KEY,
  post_id     CHAR(36) NOT NULL,
  owner_key   VARCHAR(32) NOT NULL UNIQUE,
  nickname    VARCHAR(32) NULL,
  edition_no  SMALLINT UNSIGNED NOT NULL,
  letter      TEXT NULL,
  claimed_at  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_owner_keys_post ON owner_keys (post_id, edition_no);
