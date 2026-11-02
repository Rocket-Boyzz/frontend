const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

/**
 * 파일 크기 표시. 1MB 이상은 소수 한 자리 MB(2.1MB, 5MB), 미만은 올림한 KB(512KB, 최소 1KB).
 * 판매자 대표 이미지(SCR-019)와 운영자 검토의 이미지 정보(SCR-026)가 함께 쓴다.
 */
export function formatByteSize(bytes: number): string {
  if (bytes >= BYTES_PER_MB) return `${Math.round((bytes / BYTES_PER_MB) * 10) / 10}MB`;
  return `${Math.max(1, Math.ceil(bytes / BYTES_PER_KB))}KB`;
}
