-- Migration: owner_key 단축 (32자 → 4자)
-- 2026-04-11
-- 배경: QR 코드 셀 수(QR_N) 축소로 감열 프린터(50×30mm) 인식 가능하게

-- NOTE: 실행 전 기존 32자 키를 4자로 UPDATE한 뒤 실행해야 함
-- (데이터가 남아있으면 DATA TRUNCATED 오류 발생)

-- 1. 기존 현교 키 재발급 예시 (이미 실행 완료)
-- UPDATE owner_keys SET owner_key = 'bdo4' WHERE owner_key = 'c36f14c6a60be985b65c757142e499dd';

-- 2. owner_key 컬럼 타입 변경
ALTER TABLE owner_keys MODIFY COLUMN owner_key VARCHAR(4) NOT NULL;

-- 완료 후 UNIQUE 인덱스는 그대로 유지됨
