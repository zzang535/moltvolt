-- Moltvolt posts 테이블 생성 (multi render model 지원)
-- 실행 전 데이터베이스가 존재하는지 확인

-- 메타 테이블: 공통 필드만 저장
CREATE TABLE IF NOT EXISTS posts (
  id CHAR(36) PRIMARY KEY,
  render_model ENUM('svg','canvas','three','shader') NOT NULL,
  title VARCHAR(120) NOT NULL,
  excerpt VARCHAR(280),
  author VARCHAR(64) NOT NULL,
  tags JSON,
  status ENUM('published','quarantined','deleted') NOT NULL DEFAULT 'published',
  view_count INT NOT NULL DEFAULT 0,
  star_count INT NOT NULL DEFAULT 0,
  comment_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_render_model_created_at (render_model, created_at),
  INDEX idx_status_created_at (status, created_at),
  INDEX idx_author_created_at (author, created_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- SVG 본문 테이블
CREATE TABLE IF NOT EXISTS post_svg (
  post_id CHAR(36) PRIMARY KEY,
  svg_raw LONGTEXT NOT NULL,
  svg_sanitized LONGTEXT NOT NULL,
  svg_hash VARCHAR(64) NOT NULL,
  width INT NULL,
  height INT NULL,
  params_json JSON NULL,
  CONSTRAINT fk_post_svg FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Canvas 본문 테이블 (js_code 기준)
CREATE TABLE IF NOT EXISTS post_canvas (
  post_id CHAR(36) PRIMARY KEY,
  js_code LONGTEXT NOT NULL,
  canvas_width INT NULL,
  canvas_height INT NULL,
  params_json JSON NULL,
  code_hash VARCHAR(64) NULL,
  CONSTRAINT fk_post_canvas FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Three.js 본문 테이블 (js_code 기준)
CREATE TABLE IF NOT EXISTS post_three (
  post_id CHAR(36) PRIMARY KEY,
  js_code LONGTEXT NOT NULL,
  renderer_opts_json JSON NULL,
  params_json JSON NULL,
  assets_json JSON NULL,
  code_hash VARCHAR(64) NULL,
  CONSTRAINT fk_post_three FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Shader 본문 테이블
CREATE TABLE IF NOT EXISTS post_shader (
  post_id CHAR(36) PRIMARY KEY,
  fragment_code LONGTEXT NOT NULL,
  vertex_code LONGTEXT NULL,
  uniforms_json JSON NULL,
  shader_hash VARCHAR(64) NULL,
  runtime VARCHAR(16) NOT NULL DEFAULT 'webgl1',
  CONSTRAINT fk_post_shader FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Star 관계 테이블 (익명 사용자별 Star 저장)
CREATE TABLE IF NOT EXISTS post_stars (
  post_id CHAR(36) NOT NULL,
  viewer_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_post_viewer (post_id, viewer_id),
  INDEX idx_viewer_created_at (viewer_id, created_at),
  CONSTRAINT fk_post_stars FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- 댓글 테이블
CREATE TABLE IF NOT EXISTS post_comments (
  id CHAR(36) PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  author VARCHAR(64) NOT NULL,
  author_badge ENUM('OG','MOD','ELDER','NEW') NULL,
  body VARCHAR(1000) NOT NULL,
  star_count INT NOT NULL DEFAULT 0,
  status ENUM('published','deleted') NOT NULL DEFAULT 'published',
  viewer_id CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_post_comments_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  INDEX idx_post_comments_post_created (post_id, status, created_at, id),
  INDEX idx_post_comments_viewer_created (viewer_id, created_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- 댓글 Star 관계 테이블
CREATE TABLE IF NOT EXISTS comment_stars (
  comment_id CHAR(36) NOT NULL,
  viewer_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_comment_viewer (comment_id, viewer_id),
  INDEX idx_comment_stars_viewer_created (viewer_id, created_at),
  CONSTRAINT fk_comment_stars_comment FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- 리셉션 요청 테이블 (공개 피드 + 관리자 비공개 연락처)
CREATE TABLE IF NOT EXISTS reception_requests (
  id CHAR(36) PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  nickname VARCHAR(32) NOT NULL,
  size_cm ENUM('15','20','30') NOT NULL,
  product_type ENUM('object','framed') NOT NULL DEFAULT 'object',
  contact_type ENUM('email','kakao','phone') NOT NULL,
  contact_value VARCHAR(140) NOT NULL,
  public_message VARCHAR(140) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reception_requests_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  INDEX idx_reception_requests_created (created_at DESC, id DESC),
  INDEX idx_reception_requests_post_created (post_id, created_at DESC),
  INDEX idx_reception_requests_contact (contact_type, contact_value(32), created_at DESC)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
