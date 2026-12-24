// src/lib/dsrExact.ts
// ─────────────────────────────────────────────
// DSR 기준(40%·50%)과 1억원 경계의 정확 판정 — 유리수 연산
//
// 왜 따로 두는가
//   화면에 보이는 원리금·비율은 부동소수로 계산해도 충분하지만, "기준 이내인가"는 다르다.
//   62,696,000 ÷ 156,740,000 × 100 은 정확히 40인데 부동소수로는 40.00000000000001 이 되어
//   초과로 읽힌다. 그래서 판정만 원래 입력값(십진 표기 그대로)에서 다시 계산한다.
//
// 규칙
//   · 이미 계산한 부동소수 원리금·비율을 유리수로 바꾸지 않는다. 입력값에서 시작한다.
//   · 허용오차와 반올림을 두지 않는다. 같으면 기준 이내, 조금이라도 넘으면 초과다.
//   · 정확히 계산할 수 없으면 null 을 돌려주고, 호출부는 기존 부동소수 판정을 쓴다.
// ─────────────────────────────────────────────

import { add, divInt, mul, ratio, sub, type Ratio } from "@/lib/exactDecimal";
import { CREDIT_ASSESSMENT_TERM_YEARS } from "@/lib/policy/dsr";

export type { Ratio };

const ZERO = BigInt(0);
/** 원리금균등은 (1+월이율)^개월수를 정확히 펼친다. 100년을 넘는 만기는 펼치지 않는다. */
const MAX_EXACT_MONTHS = 1200;

const allFinite = (values: readonly number[]) => values.every(Number.isFinite);
const sumRates = (ratePercents: readonly number[]) =>
  ratePercents.map(ratio).reduce(add, ratio(0));

export const ratioSign = (a: Ratio): -1 | 0 | 1 => (a.n > ZERO ? 1 : a.n < ZERO ? -1 : 0);

/** 표시용 Number. 분자·분모가 Number 범위를 넘어도 값을 잃지 않도록 정수로 나눈 뒤 바꾼다. */
export function ratioToNumber(a: Ratio): number {
  const SHIFT = 256;
  return Number((a.n << BigInt(SHIFT)) / a.d) / 2 ** SHIFT;
}

/** 신용대출(일시상환·마이너스통장) 연간 원리금 = 원금 × (1/5 + 금리/100) */
export function exactCreditDebt(principal: number, ...ratePercents: number[]): Ratio | null {
  if (!allFinite([principal, ...ratePercents])) return null;
  const unit = add(divInt(ratio(1), CREDIT_ASSESSMENT_TERM_YEARS), divInt(sumRates(ratePercents), 100));
  return mul(ratio(principal), unit);
}

/** 주택담보대출 연간 원리금. calcNewLoanAnnualDebtService 와 같은 산식이다. */
export function exactMortgageDebt(
  principal: number,
  months: number,
  repayment: "equal_payment" | "equal_principal",
  ...ratePercents: number[]
): Ratio | null {
  if (!allFinite([principal, ...ratePercents]) || !Number.isSafeInteger(months)) return null;
  if (principal <= 0 || months <= 0) return ratio(0);

  const p = ratio(principal);
  const r = divInt(sumRates(ratePercents), 1200);
  if (r.n < ZERO) return null;

  if (repayment === "equal_principal") {
    // 첫해: 원금 k회분 + Σ(원금 − 원금/n × i) × r, i = 0..k−1
    const k = Math.min(12, months);
    const paid = divInt(mul(p, ratio(k)), months);
    const balances = sub(mul(p, ratio(k)), divInt(mul(p, ratio((k * (k - 1)) / 2)), months));
    return add(paid, mul(balances, r));
  }

  if (r.n === ZERO) return divInt(mul(p, ratio(12)), months);
  if (months > MAX_EXACT_MONTHS) return null;
  // 12 × 원금 × r(1+r)^n ÷ ((1+r)^n − 1), r = a/b
  const n = BigInt(months);
  const grown = (r.n + r.d) ** n;
  return mul(mul(p, ratio(12)), { n: r.n * grown, d: r.d * (grown - r.d ** n) });
}

/** 기존 부채를 뺀 상환여력 = 연소득 × 목표/100 − 직접 입력한 원리금들 − 기존 신용대출 원리금 */
export function exactCapacity(input: {
  annualIncome: number;
  limitPercent: number;
  /** 그대로 더하는 연간 금액(기타 원리금·전세 이자) */
  annualDebts: readonly number[];
  /** 산정만기 5년을 적용하는 기존 신용대출 원금(일시상환 잔액·마이너스통장 한도) */
  creditPrincipals: readonly number[];
  creditRatePercent: number;
}): Ratio | null {
  const { annualIncome, limitPercent, annualDebts, creditPrincipals, creditRatePercent } = input;
  if (!allFinite([annualIncome, limitPercent, ...annualDebts])) return null;

  let rest = divInt(mul(ratio(annualIncome), ratio(limitPercent)), 100);
  for (const debt of annualDebts) rest = sub(rest, ratio(debt));
  for (const principal of creditPrincipals) {
    if (principal === 0) continue; // 잔액이 없으면 평균 금리를 쓰지 않는다
    const debt = exactCreditDebt(principal, creditRatePercent);
    if (!debt) return null;
    rest = sub(rest, debt);
  }
  return rest;
}
