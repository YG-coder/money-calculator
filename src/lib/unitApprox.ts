import { formatUnit } from "@/lib/loan";

/**
 * 억·만 단위로 줄여 쓴 결과 카드에 '약'을 붙여, 반올림한 표시임을 알린다.
 * 공용 formatUnit 은 그대로 두고(다른 계산기 표시 유지) 이 함수를 쓰는 결과 카드에서만 적용한다.
 * 금액·반올림 방식은 formatUnit 과 같고, 앞에 붙는 '약'만 다르다.
 */

/** 원 단위 금액을 아는 경우: 축약 표시가 실제 금액과 다를 때만 '약'을 붙인다. */
export function formatUnitApprox(won: number): string {
  return withApprox(formatUnit(won), won);
}

/**
 * 이미 축약된 문자열만 있는 경우(예: 정확 계산 엔진이 돌려준 표시 문자열).
 * 실제 금액을 모르면(won 생략) 억·만 축약 표시에는 항상 '약'을 붙인다.
 */
export function withApprox(text: string, won?: number): string {
  const unit = text.endsWith("억") ? 1_0000_0000 : text.endsWith("만") ? 1_0000 : 0;
  if (unit === 0) return text;
  if (won !== undefined && Math.round(Number(text.slice(0, -1)) * unit) === Math.round(won)) return text;
  return `약 ${text}`;
}
