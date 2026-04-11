/**
 * 시간 처리 유틸리티
 *
 * 정책:
 * - DB 저장  : UTC ("YYYY-MM-DD HH:mm:ss")
 * - API 응답 : UTC ISO 8601 Z 포맷 — new Date().toISOString() 그대로
 * - 프론트   : LocalTime 컴포넌트가 브라우저 타임존으로 변환
 */

/**
 * 현재 시각을 UTC 기준 SQL 포맷 문자열로 반환. DB INSERT 시 사용.
 * @returns "YYYY-MM-DD HH:mm:ss" (UTC)
 */
export function getNowUtcSql(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
  ].join('-') + ' ' + [
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join(':');
}

/**
 * SELECT 쿼리에서 UTC TIMESTAMP 컬럼을 UTC ISO 8601 Z 포맷으로 조회하는 SQL fragment.
 * @param column - 컬럼명 (예: "created_at", "p.created_at")
 * @returns SQL fragment: DATE_FORMAT(column, '%Y-%m-%dT%H:%i:%s.000Z')
 */
export function formatUtcIsoSql(column: string): string {
  return `DATE_FORMAT(${column}, '%Y-%m-%dT%H:%i:%s.000Z')`;
}
