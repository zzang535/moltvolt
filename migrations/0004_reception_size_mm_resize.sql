-- Migration: reception_requests.size_mm 값 리사이즈 (215→220, 300→325)
-- 2026-05-02
-- 배경: 시각 인지 보정 결과 M/L 사이즈를 실제로 키우기로 결정. 액자 자체는 동일하나 오브제(인쇄 영역)가 커짐.
--
-- 정책 참조:
-- - agents/bird/policy/PIECE.md (프레임 규격)
-- - agents/bird/policy/WEB-SERVICE.md (사이즈 표기)
-- - .claude/skills/artwork/render-for-objet.md (프린트 px)
-- - 가격은 동일 유지 (S 39000 / M 59000 / L 89000)

UPDATE reception_requests SET size_mm = '220' WHERE size_mm = '215';
UPDATE reception_requests SET size_mm = '325' WHERE size_mm = '300';
