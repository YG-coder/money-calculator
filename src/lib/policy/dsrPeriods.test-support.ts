// 2027년 상반기 기간의 공시 상태를 시험 안에서만 바꾼다. 끝나면 원래 값으로 되돌린다.
// 여기서 쓰는 금리는 가상의 시험값이며 정책 파일에는 넣지 않는다.
import { afterEach } from "vitest";
import { DSR_PERIOD_2027_H1, type MortgageProductTable } from "@/lib/policy/dsr";

type Mutable = { rate: { currentPct: number | null }; productTable: MortgageProductTable | null };
const period = DSR_PERIOD_2027_H1 as unknown as Mutable;
const original = { currentPct: period.rate.currentPct, productTable: period.productTable };

export function restoreNextHalf() {
  period.rate.currentPct = original.currentPct;
  period.productTable = original.productTable;
}
afterEach(restoreNextHalf);

/** 공시 전 상태 */
export function holdNextHalf() {
  period.rate.currentPct = null;
  period.productTable = null;
}

/** 가상 공시 상태. 한쪽만 넣어 보려면 productTable 에 null 을 준다. */
export function announceNextHalf(currentPct: number, productTable: MortgageProductTable | null) {
  period.rate.currentPct = currentPct;
  period.productTable = productTable;
}
