/**
 * 시간 처리 유틸리티
 * - 애플리케이션 전체에서 KST (Asia/Seoul) 기준으로 시간을 저장/조회
 */

/**
 * 현재 시간을 KST 기준 SQL 포맷 문자열로 반환
 * @returns 'YYYY-MM-DD HH:mm:ss' (KST 기준)
 */
export function getNowKstSql(): string {
  const now = new Date();

  // KST는 UTC+9
  const kstOffset = 9 * 60; // minutes
  const utcTime = now.getTime() + (now.getTimezoneOffset() * 60000);
  const kstTime = new Date(utcTime + (kstOffset * 60000));

  const year = kstTime.getUTCFullYear();
  const month = String(kstTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(kstTime.getUTCDate()).padStart(2, '0');
  const hours = String(kstTime.getUTCHours()).padStart(2, '0');
  const minutes = String(kstTime.getUTCMinutes()).padStart(2, '0');
  const seconds = String(kstTime.getUTCSeconds()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * SQL DATE_FORMAT 표현식을 생성하여 KST ISO 문자열 반환
 * @param column - 테이블의 TIMESTAMP 컬럼명
 * @returns SQL fragment (예: "DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s+09:00')")
 */
export function formatKstIsoSql(column: string): string {
  return `DATE_FORMAT(${column}, '%Y-%m-%dT%H:%i:%s+09:00')`;
}
