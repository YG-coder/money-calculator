import { add, div, divInt, mul, ratio as exactRatio, sub, type Ratio } from "./exactDecimal";

const ZERO_N = BigInt(0);
const ONE_R: Ratio = { n: BigInt(1), d: BigInt(1) };
const mulInt = (a: Ratio, k: number): Ratio => ({ n: a.n * BigInt(k), d: a.d });
/** 두 유리수 비교: a<b → -1, a=b → 0, a>b → 1 (분모는 양수) */
function compareRatio(a: Ratio, b: Ratio): number {
  const x = a.n * b.d - b.n * a.d;
  return x > ZERO_N ? 1 : x < ZERO_N ? -1 : 0;
}

// ─────────────────────────────────────────────
// 포맷 함수
// ─────────────────────────────────────────────

export function formatKRW(v: number) {
  return Math.round(v).toLocaleString("ko-KR") + "원";
}

export function formatUnit(v: number) {
  const abs = Math.abs(v);

  if (abs >= 1_0000_0000) {
    const value = (v / 1_0000_0000).toFixed(1);
    return value.endsWith(".0") ? `${Number(value)}억` : `${value}억`;
  }

  if (abs >= 1_0000) {
    return (v / 1_0000).toFixed(0) + "만";
  }

  return formatKRW(v);
}

// ─────────────────────────────────────────────
// 공통
// ─────────────────────────────────────────────

export function monthlyRate(rate: number) {
  return rate / 100 / 12;
}

// ─────────────────────────────────────────────
// 1. 대출 이자 계산 (만기일시상환)
// ─────────────────────────────────────────────
export function calcLoanInterest(
  principal: number,
  rate: number,
  months: number,
) {
  const r = monthlyRate(rate);

  const monthlyInterest = principal * r;
  const totalInterest = monthlyInterest * months;
  const totalPayment = principal + totalInterest;

  return {
    monthlyInterest,
    totalInterest,
    totalPayment,
    rateSaving: 0,
    savingMessage: "※ 만기일시상환 기준 계산입니다.",
  };
}

// ─────────────────────────────────────────────
// 1-b. 마이너스통장(한도대출) 이자 계산
//   · 이자는 한도가 아니라 실제 사용금액 기준
//   · 일할(단리): 연이율/365. 연=월×12=일×365로 일관.
//   · 은행별 계산 기준·실제 사용일수에 따라 차이가 있을 수 있음(단리 기준)
// ─────────────────────────────────────────────

export interface OverdraftInput {
  usedAmount: number; // 실제 사용금액(원)
  rate: number; // 연이율(%)
  limit?: number; // 한도(원) — 사용률 표시용, 선택
  days?: number; // 사용일수 — 기간 이자 표시용, 선택
}

export interface OverdraftResult {
  dailyInterest: number; // 일 이자
  monthlyInterest: number; // 월 예상 이자
  yearlyInterest: number; // 연 예상 이자
  periodInterest: number | null; // 기간 이자 (days 입력 시)
  utilization: number | null; // 사용률 % (limit 입력 시)
}

export function calcOverdraft(input: OverdraftInput): OverdraftResult {
  const { usedAmount, rate, limit, days } = input;

  if (usedAmount <= 0 || rate <= 0) {
    return {
      dailyInterest: 0,
      monthlyInterest: 0,
      yearlyInterest: 0,
      periodInterest: null,
      utilization: null,
    };
  }

  const yearlyInterest = usedAmount * (rate / 100);
  const dailyInterest = yearlyInterest / 365;
  const monthlyInterest = yearlyInterest / 12;

  return {
    dailyInterest,
    monthlyInterest,
    yearlyInterest,
    periodInterest: days && days > 0 ? dailyInterest * days : null,
    utilization: limit && limit > 0 ? (usedAmount / limit) * 100 : null,
  };
}

// ─────────────────────────────────────────────
// 2. 원리금 계산
// ─────────────────────────────────────────────

export type RepaymentType = "equal_payment" | "equal_principal";

type AmortizationRow = {
  month: number;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
};

export function equalPaymentMonthly(principal: number, r: number, n: number) {
  if (n <= 0) return 0;
  if (r === 0) return principal / n;

  return (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

function calcEqualPrincipalTotalInterest(
  principal: number,
  r: number,
  months: number,
) {
  const principalPay = principal / months;
  let balance = principal;
  let totalInterest = 0;

  for (let i = 0; i < months; i++) {
    const interest = balance * r;
    totalInterest += interest;
    balance -= principalPay;
  }

  return totalInterest;
}

export function calcAmortization(
  principal: number,
  rate: number,
  months: number,
  type: RepaymentType,
) {
  const r = monthlyRate(rate);

  let monthlyPayment = 0;
  let totalInterest = 0;
  const schedule: AmortizationRow[] = [];

  if (type === "equal_payment") {
    monthlyPayment = equalPaymentMonthly(principal, r, months);

    let balance = principal;

    for (let i = 1; i <= months; i++) {
      const interest = balance * r;
      const principalPay = monthlyPayment - interest;
      balance -= principalPay;

      totalInterest += interest;

      schedule.push({
        month: i,
        payment: monthlyPayment,
        principal: principalPay,
        interest,
        balance: Math.max(0, balance),
      });
    }
  } else {
    const principalPay = principal / months;
    let balance = principal;

    for (let i = 1; i <= months; i++) {
      const interest = balance * r;
      const payment = principalPay + interest;
      balance -= principalPay;

      totalInterest += interest;

      schedule.push({
        month: i,
        payment,
        principal: principalPay,
        interest,
        balance: Math.max(0, balance),
      });
    }

    monthlyPayment = schedule[0]?.payment ?? 0;
  }

  const totalPayment = principal + totalInterest;

  const r2 = monthlyRate(Math.max(0, rate - 1));

  let reducedTotalInterest = 0;

  if (type === "equal_payment") {
    const mp2 = equalPaymentMonthly(principal, r2, months);
    reducedTotalInterest = mp2 * months - principal;
  } else {
    reducedTotalInterest = calcEqualPrincipalTotalInterest(
      principal,
      r2,
      months,
    );
  }

  const rateSaving = totalInterest - reducedTotalInterest;

  return {
    monthlyPayment,
    totalInterest,
    totalPayment,
    schedule,
    rateSaving,
    savingMessage:
      "금리가 1%p 낮아지면 약 " + formatUnit(rateSaving) + " 절약됩니다.",
  };
}

// ─────────────────────────────────────────────
// 2-b. 원리금균등 역산 (월 상환액 → 대출원금)
//   equalPaymentMonthly 의 역함수. DSR 기준 추정 가능액 계산에 사용.
//   PV = payment × ((1+r)^n − 1) / ( r(1+r)^n )
// ─────────────────────────────────────────────

export function principalFromPayment(payment: number, r: number, n: number) {
  if (payment <= 0 || n <= 0) return 0;
  if (r === 0) return payment * n;

  return (payment * (Math.pow(1 + r, n) - 1)) / (r * Math.pow(1 + r, n));
}

// ─────────────────────────────────────────────
// 3. 전세 대출 계산
// ─────────────────────────────────────────────

export function calcJeonseLoan(
  deposit: number,
  rate: number,
  months: number,
  income: number,
  ltv: number,
) {
  const loanAmount = deposit * (ltv / 100);
  const r = monthlyRate(rate);

  const monthlyInterest = loanAmount * r;
  const totalInterest = monthlyInterest * months;
  const selfFunding = deposit - loanAmount;

  let interestRatio = 0;
  if (income > 0) {
    interestRatio = (monthlyInterest / income) * 100;
  }

  return {
    loanAmount,
    monthlyInterest,
    totalInterest,
    selfFunding,
    interestRatio,
    savingMessage:
      "※ 전세대출은 만기일시상환 기준이며 실제 상품과 차이가 있을 수 있습니다.",
  };
}

// ─────────────────────────────────────────────
// 4. 중도상환 계산
// ─────────────────────────────────────────────

/**
 * 중도상환 계산기의 잔여 기간 지원 범위(개월). 이 도구의 입력 범위이며 법정 대출기간이 아니다.
 * 원리금상환 계산기의 대출 기간 상한(amortizationExact.ts `MAX_AMORTIZATION_MONTHS` = 1,200개월·100년)을
 * 같은 의미(원리금균등 상환 개월 수 n의 도구 입력 범위, 월별 반복 계산의 상한)로 따른다.
 * 두 값이 같은지는 prepayment.test.ts 가 검사한다(이 파일이 amortizationExact 를 불러오지 않게 값으로 둔다).
 * 화면 입력 검증(PrepaymentCalc)과 계산 함수가 이 상수와 isSupportedPrepaymentMonths 를 함께 쓴다.
 */
export const MIN_PREPAYMENT_MONTHS = 1;
export const MAX_PREPAYMENT_MONTHS = 1200;
export const PREPAYMENT_MONTHS_RANGE_ERROR = `잔여 기간은 ${MIN_PREPAYMENT_MONTHS}~${MAX_PREPAYMENT_MONTHS.toLocaleString("ko-KR")}개월(${MAX_PREPAYMENT_MONTHS / 12}년) 사이의 정수로 입력해주세요`;

/** 잔여 기간이 지원 범위의 정수인지. NaN·Infinity·소수·0 이하·상한 초과는 false(내림·상한 대체 없음). */
export function isSupportedPrepaymentMonths(months: number): boolean {
  return Number.isInteger(months) && months >= MIN_PREPAYMENT_MONTHS && months <= MAX_PREPAYMENT_MONTHS;
}

/** 계산 함수 진입 검사 — 지원 범위 밖이면 월별 반복·거듭제곱 전에 RangeError(exactDecimal 의 유한값 검사와 같은 방식). */
function assertPrepaymentMonths(months: number): void {
  if (!isSupportedPrepaymentMonths(months)) {
    throw new RangeError(
      `잔여 기간은 ${MIN_PREPAYMENT_MONTHS}~${MAX_PREPAYMENT_MONTHS}개월 사이의 정수여야 합니다(입력값: ${String(months)}).`,
    );
  }
}

/**
 * 중도상환 손익분기 — 누적 이자 절감액이 수수료를 회수·초과하는 첫 달.
 *
 * 원리금균등·중도상환 후에도 잔여기간 동일 가정에서 두 상환 일정(상환 전 원금, 상환 후 원금)의
 * 월 이자 차이는 "월이율 × 두 일정의 월초 잔액 차이"이고, 잔액 차이는 중도상환액 A를 같은 금리·기간으로
 * 갚는 가상 대출의 월초 잔액과 같다. 그래서 k개월 누적 이자 절감액은
 *   S_k = A × [k·r·q^n − (q^k − 1)] / (q^n − 1)   (r = 월이율, q = 1 + r, n = 잔여 개월)
 * 이다. 월 상환액 차이에는 원금 상환분이 섞여 있으므로 쓰지 않는다.
 * 매달 절감액이 줄어들기 때문에 "수수료 ÷ 월평균 절감액"은 회수 시점을 늦게 잡는다.
 * 화면 반올림과 무관하도록 입력 십진값을 정확한 유리수로 바꿔 비교한다.
 *
 * - feeRecoveryMonth: S_k ≥ 수수료가 되는 첫 달(수수료가 0 이하이면 0). 잔여기간 안에 없으면 null.
 * - profitMonth: S_k > 수수료가 되는 첫 달(순이익이 처음 생기는 달). 잔여기간 안에 없으면 null.
 *   정확히 같은 달에는 feeRecoveryMonth < profitMonth 가 된다(그 달은 손익 0).
 * - remainingMonths 가 지원 범위(1~MAX_PREPAYMENT_MONTHS 정수)가 아니면 계산 전에 RangeError.
 */
export function prepaymentBreakEven(
  prepaymentAmount: number,
  rate: number,
  remainingMonths: number,
  feeRate: number,
): { feeRecoveryMonth: number | null; profitMonth: number | null } {
  assertPrepaymentMonths(remainingMonths);
  const n = remainingMonths;
  const A = exactRatio(prepaymentAmount);
  const fee = divInt(mul(A, exactRatio(feeRate)), 100);

  const r = divInt(exactRatio(rate), 1200);
  if (r.n <= ZERO_N || A.n <= ZERO_N) {
    // 이자 절감이 없다: 수수료가 없을 때만 회수(0개월), 순이익은 생기지 않는다.
    return { feeRecoveryMonth: fee.n <= ZERO_N ? 0 : null, profitMonth: null };
  }

  const q = add(ONE_R, r);
  let qn: Ratio = ONE_R;
  for (let i = 0; i < n; i++) qn = mul(qn, q);
  const denom = sub(qn, ONE_R); // > 0

  let feeRecoveryMonth: number | null = fee.n <= ZERO_N ? 0 : null;
  let profitMonth: number | null = null;
  let qk: Ratio = ONE_R;
  for (let k = 1; k <= n; k++) {
    qk = mul(qk, q);
    // S_k = A × (k·r·q^n − (q^k − 1)) / (q^n − 1)
    const sk = div(mul(A, sub(mul(mulInt(r, k), qn), sub(qk, ONE_R))), denom);
    const c = compareRatio(sk, fee);
    if (feeRecoveryMonth === null && c >= 0) feeRecoveryMonth = k;
    if (c > 0) {
      profitMonth = k;
      break;
    }
  }
  return { feeRecoveryMonth, profitMonth };
}

/** remainingMonths 가 지원 범위(1~MAX_PREPAYMENT_MONTHS 정수)가 아니면 어떤 계산도 하기 전에 RangeError. */
export function calcPrepayment(
  remainingPrincipal: number,
  prepaymentAmount: number,
  rate: number,
  remainingMonths: number,
  feeRate: number,
) {
  assertPrepaymentMonths(remainingMonths);
  const r = monthlyRate(rate);

  const mpBefore = equalPaymentMonthly(remainingPrincipal, r, remainingMonths);

  const mpAfter = equalPaymentMonthly(
    remainingPrincipal - prepaymentAmount,
    r,
    remainingMonths,
  );

  const totalBefore = mpBefore * remainingMonths;
  const totalAfter = mpAfter * remainingMonths;

  const interestSaving = totalBefore - totalAfter - prepaymentAmount;
  const prepaymentFee = prepaymentAmount * (feeRate / 100);
  const netProfit = interestSaving - prepaymentFee;

  const { feeRecoveryMonth, profitMonth } = prepaymentBreakEven(
    prepaymentAmount,
    rate,
    remainingMonths,
    feeRate,
  );

  // 순이익 판정은 화면 반올림·부동소수와 무관한 정확 비교(profitMonth)로 한다.
  const isProfit = profitMonth !== null;
  const isEven = !isProfit && feeRecoveryMonth !== null;

  return {
    interestSaving,
    prepaymentFee,
    // 정확 비교로 손익 0(절감 이자 = 수수료)이면 부동소수 오차(-0.00000006 등)가 "-0원"으로 보이지 않게 0으로 둔다.
    netProfit: isEven ? 0 : netProfit,
    /** 누적 이자 절감액이 수수료 이상이 되는 첫 달(수수료 0 이하는 0). 없으면 null */
    feeRecoveryMonth,
    /** 누적 이자 절감액이 수수료를 넘는 첫 달(순이익 시작). 없으면 null */
    profitMonth,
    /** @deprecated 호환용 — profitMonth 와 같고 없으면 0 */
    breakEvenMonths: profitMonth ?? 0,
    isProfit,
    rateSaving: 0,
    savingMessage: isProfit
      ? "중도상환 시 약 " + formatUnit(netProfit) + " 절약됩니다."
      : isEven
        ? "절약 이자와 중도상환 수수료가 같아 손익이 없습니다."
        : "수수료로 인해 약 " + formatUnit(Math.abs(netProfit)) + " 손해입니다.",
  };
}

// ─────────────────────────────────────────────
// 6. 대환대출(갈아타기) 절감 계산
//   기존 대출을 전액 상환하고, 남은 원금을 새 금리·새 기간의 새 대출로 대환.
//   · 원리금균등 기준
//   · 중도상환수수료 = 남은 원금 전체 × 수수료율 (전액 상환)
//   · 판정(유리/불리)은 하지 않는다. 두 관점(월 상환액·총이자)을 모두 제공.
//   · 손익분기 = 월 상환액 절감으로 전환비용을 회수하는 개월수
//     (기간이 달라지면 월 절감에 기간 조정 효과가 섞이므로 총이자 절감액을 함께 볼 것)
// ─────────────────────────────────────────────

export interface RefinanceInput {
  remainingPrincipal: number; // 남은 원금(원)
  oldRate: number; // 기존 금리(%)
  oldMonths: number; // 남은 기간(개월)
  newRate: number; // 새 금리(%)
  newMonths: number; // 새 기간(개월)
  prepaymentFeeRate: number; // 중도상환수수료율(%)
  otherCost?: number; // 기타 비용(원, 선택)
}

export interface RefinanceResult {
  oldMonthly: number; // 기존 월 상환액
  newMonthly: number; // 새 월 상환액
  monthlyDiff: number; // 월 상환액 절감(양수=감소)
  oldTotalInterest: number; // 기존 총이자
  newTotalInterest: number; // 새 총이자
  interestSaving: number; // 이자 절감액(기존−새, 음수 가능)
  prepaymentFee: number; // 중도상환수수료
  otherCost: number; // 기타 비용
  totalCost: number; // 전환비용(수수료+기타)
  netSaving: number; // 순절감액(이자 절감−전환비용, 음수 가능)
  breakEvenMonths: number | null; // 손익분기(월 절감 기준). 월 절감≤0이면 null
  termExtended: boolean; // 새 기간이 기존보다 긴지
}

export function calcRefinance(input: RefinanceInput): RefinanceResult {
  const {
    remainingPrincipal,
    oldRate,
    oldMonths,
    newRate,
    newMonths,
    prepaymentFeeRate,
    otherCost = 0,
  } = input;

  const oldMonthly = equalPaymentMonthly(
    remainingPrincipal,
    monthlyRate(oldRate),
    oldMonths,
  );
  const newMonthly = equalPaymentMonthly(
    remainingPrincipal,
    monthlyRate(newRate),
    newMonths,
  );

  const oldTotalInterest = oldMonthly * oldMonths - remainingPrincipal;
  const newTotalInterest = newMonthly * newMonths - remainingPrincipal;
  const interestSaving = oldTotalInterest - newTotalInterest;

  const prepaymentFee = remainingPrincipal * (prepaymentFeeRate / 100);
  const totalCost = prepaymentFee + otherCost;
  const netSaving = interestSaving - totalCost;

  const monthlyDiff = oldMonthly - newMonthly;
  const breakEvenMonths =
    monthlyDiff > 0 ? Math.ceil(totalCost / monthlyDiff) : null;

  return {
    oldMonthly,
    newMonthly,
    monthlyDiff,
    oldTotalInterest,
    newTotalInterest,
    interestSaving,
    prepaymentFee,
    otherCost,
    totalCost,
    netSaving,
    breakEvenMonths,
    termExtended: newMonths > oldMonths,
  };
}

// ─────────────────────────────────────────────
// 7. 금리변동 시나리오 (시뮬레이터 엔진)
//   변동금리 대출 하나에 대해 여러 금리 변화(%p)를 적용해 월 상환액·총이자·
//   현재 대비 증감을 계산한다. calcAmortization 재사용.
//   · deltas는 부호 무관 (인상 +, 인하 −, 현재 0). 고정 vs 변동 등에 재사용 가능.
//   · 예측이 아니라 "만약 금리가 ○%p 변하면"의 시나리오 도구.
// ─────────────────────────────────────────────

export interface RateScenarioRow {
  delta: number; // %p (0 = 현재)
  rate: number; // 적용 금리(%)
  monthlyPayment: number; // 월 상환액 (원금균등은 첫 달 기준)
  totalInterest: number; // 총이자
  monthlyDiff: number; // 현재 대비 월 상환액 증감
  interestDiff: number; // 현재 대비 총이자 증감
  isBase: boolean; // 현재(기준) 여부
}

export function calcRateScenarios(
  principal: number,
  baseRate: number,
  months: number,
  type: RepaymentType,
  deltas: number[],
): RateScenarioRow[] {
  const base = calcAmortization(principal, baseRate, months, type);

  return deltas.map((delta) => {
    const rate = Math.max(0, baseRate + delta);
    const a = calcAmortization(principal, rate, months, type);

    return {
      delta,
      rate,
      monthlyPayment: a.monthlyPayment,
      totalInterest: a.totalInterest,
      monthlyDiff: a.monthlyPayment - base.monthlyPayment,
      interestDiff: a.totalInterest - base.totalInterest,
      isBase: delta === 0,
    };
  });
}

// ─────────────────────────────────────────────
// 8. 고정금리 vs 변동금리 비교
//   같은 원금·기간·상환방식에서 고정금리와 변동금리(현재 수준 유지 가정)의
//   총부담을 비교한다. 판정(유리/불리)은 하지 않는다.
//   · 미래 변동금리 경로는 알 수 없으므로 "예측"이 아니라 "시나리오".
//   · break-even 델타 = 고정금리 − 현재 변동금리.
//     같은 조건이면 변동금리 총이자가 고정과 같아지는 지점은 변동금리 평균이
//     고정금리와 같아질 때이므로, 이 값은 수치해법 없이 정확히 떨어진다.
//   · calcAmortization 재사용.
// ─────────────────────────────────────────────

export interface FixedVariableScenario {
  delta: number; // %p
  variableRate: number; // 적용 변동금리(%)
  variableTotalInterest: number; // 변동 총이자
  vsFixed: number; // 변동 총이자 − 고정 총이자 (음수=변동이 적음)
}

export interface FixedVsVariableResult {
  fixedRate: number;
  variableRate: number;
  fixedMonthly: number;
  fixedTotalInterest: number;
  variableMonthlyNow: number; // 현재 변동금리 유지 가정
  variableTotalInterestNow: number; // 현재 변동금리 유지 가정
  breakEvenDelta: number; // 고정 − 현재 변동 (변동이 이만큼 평균 오르면 교차)
  scenarios: FixedVariableScenario[];
}

export function calcFixedVsVariable(
  principal: number,
  months: number,
  type: RepaymentType,
  fixedRate: number,
  variableRate: number,
  deltas: number[],
): FixedVsVariableResult {
  const fixed = calcAmortization(principal, fixedRate, months, type);
  const varNow = calcAmortization(principal, variableRate, months, type);

  const scenarios = deltas.map((delta) => {
    const rate = Math.max(0, variableRate + delta);
    const a = calcAmortization(principal, rate, months, type);
    return {
      delta,
      variableRate: rate,
      variableTotalInterest: a.totalInterest,
      vsFixed: a.totalInterest - fixed.totalInterest,
    };
  });

  return {
    fixedRate,
    variableRate,
    fixedMonthly: fixed.monthlyPayment,
    fixedTotalInterest: fixed.totalInterest,
    variableMonthlyNow: varNow.monthlyPayment,
    variableTotalInterestNow: varNow.totalInterest,
    breakEvenDelta: fixedRate - variableRate,
    scenarios,
  };
}
