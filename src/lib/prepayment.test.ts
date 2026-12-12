import { describe, expect, it } from "vitest";
import {
  calcPrepayment,
  isSupportedPrepaymentMonths,
  MAX_PREPAYMENT_MONTHS,
  MIN_PREPAYMENT_MONTHS,
  PREPAYMENT_MONTHS_RANGE_ERROR,
  prepaymentBreakEven,
} from "./loan";
import { MAX_AMORTIZATION_MONTHS } from "./amortizationExact";

/**
 * 중도상환 손익분기 회귀 테스트 (2026-12-12)
 * 기대값은 서비스 함수가 아니라 두 상환 일정의 월초 잔액 × 월이율 차이를 누적한 독립 상환표
 * (Decision/2026-12-12-Decision-머니-중도상환-손익분기-수정/독립상환표)에서 옮겼다.
 * 대표 사례: 남은 원금 2억, 중도상환 5천만, 연 4.5%, 잔여 30개월, 수수료 1.2%(600,000원)
 *   누적 이자 절감 1개월 187,500 · 2개월 369,083 · 3개월 544,728 · 4개월 714,411 → 4개월째 첫 순이익.
 *   수정 전 식(수수료 ÷ 월평균 절감 98,627)은 7개월로 늦게 잡았다.
 */
describe("중도상환 손익분기(누적 이자 절감 기준)", () => {
  it("대표 사례: 4개월째부터 순이익, 총 절감·순이익은 그대로", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 4.5, 30, 1.2);
    expect(r.breakEvenMonths).toBe(4); // 수정 전 7
    expect(r.feeRecoveryMonth).toBe(4);
    expect(r.profitMonth).toBe(4);
    expect(r.prepaymentFee).toBeCloseTo(600_000, 6);
    expect(Math.round(r.interestSaving)).toBe(2_958_816);
    expect(Math.round(r.netProfit)).toBe(2_358_816);
    expect(r.isProfit).toBe(true);
  });

  it("수수료 0원: 회수할 수수료 없음(0), 1개월째부터 순이익", () => {
    expect(prepaymentBreakEven(50_000_000, 4.5, 30, 0)).toEqual({ feeRecoveryMonth: 0, profitMonth: 1 });
  });

  it("정확히 같은 달: 1개월째 누적 절감 200,000 = 수수료 200,000 → 1개월째 회수, 2개월째부터 순이익", () => {
    expect(prepaymentBreakEven(50_000_000, 4.8, 30, 0.4)).toEqual({ feeRecoveryMonth: 1, profitMonth: 2 });
  });

  it("마지막 달에 회수: 29개월 누적 2,952,221.08 < 수수료 2,955,000 ≤ 30개월 누적 2,958,816.20", () => {
    expect(prepaymentBreakEven(50_000_000, 4.5, 30, 5.91)).toEqual({ feeRecoveryMonth: 30, profitMonth: 30 });
  });

  it("마지막 달에 정확히 같음(잔여 1개월): 누적 절감 200,000 = 수수료 → 회수하지만 순이익 없음, 손익 0원", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 4.8, 1, 0.4);
    expect(r.feeRecoveryMonth).toBe(1);
    expect(r.profitMonth).toBeNull();
    expect(r.isProfit).toBe(false);
    expect(r.netProfit).toBe(0);
    expect(r.savingMessage).toBe("절약 이자와 중도상환 수수료가 같아 손익이 없습니다.");
  });

  it("만기까지 회수 못함: 수수료 3,000,000 > 총 절감 2,958,816.20", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 4.5, 30, 6);
    expect(r.feeRecoveryMonth).toBeNull();
    expect(r.profitMonth).toBeNull();
    expect(r.isProfit).toBe(false);
    expect(Math.round(r.netProfit)).toBe(-41_184);
    expect(r.savingMessage).toBe("수수료로 인해 약 4만 손해입니다.");
  });
});

/**
 * 잔여 기간 지원 범위 (2026-12-12)
 * 1~1,200개월 정수. 원리금상환 계산기의 대출 기간 상한(MAX_AMORTIZATION_MONTHS)과 같은 값이며 법정 대출기간이 아니다.
 * 범위 밖 값은 내림·상한 대체 없이 RangeError — 월별 반복·거듭제곱 전에 거부한다.
 * 1개월·1,200개월 기대값은 서비스 함수 없이 만든 독립 상환표
 * (Decision/2026-12-12-Decision-머니-중도상환-잔여기간-상한/독립상환표)에서 옮겼다.
 */
describe("중도상환 잔여 기간 지원 범위", () => {
  it("상한은 원리금상환 계산기 대출 기간 상한과 같은 1,200개월, 하한 1개월", () => {
    expect(MIN_PREPAYMENT_MONTHS).toBe(1);
    expect(MAX_PREPAYMENT_MONTHS).toBe(1200);
    expect(MAX_PREPAYMENT_MONTHS).toBe(MAX_AMORTIZATION_MONTHS);
    // 화면 안내 문구는 상수에서 만든다(상수와 문구가 따로 놀지 않게).
    expect(PREPAYMENT_MONTHS_RANGE_ERROR).toBe("잔여 기간은 1~1,200개월(100년) 사이의 정수로 입력해주세요");
  });

  const valid = [1, 2, 30, 1199, 1200];
  const invalid = [
    0, -1, -1200, 1.5, 0.5, 1199.5, 1200.0001, 1201, 10_000, 10 ** 12,
    Number.MAX_SAFE_INTEGER, Number.MAX_VALUE, NaN, Infinity, -Infinity,
  ];

  it("지원 판정: 1~1,200 정수만 true", () => {
    for (const m of valid) expect(isSupportedPrepaymentMonths(m)).toBe(true);
    for (const m of invalid) expect(isSupportedPrepaymentMonths(m)).toBe(false);
  });

  it("범위 밖·소수·NaN·Infinity는 두 함수 모두 계산 전에 RangeError (내림·상한 대체 없음)", () => {
    const t0 = performance.now();
    for (const m of invalid) {
      expect(() => calcPrepayment(200_000_000, 50_000_000, 4.5, m, 1.2)).toThrow(RangeError);
      expect(() => prepaymentBreakEven(50_000_000, 4.5, m, 1.2)).toThrow(RangeError);
    }
    // 1조·MAX_SAFE_INTEGER·Infinity 도 반복 없이 즉시 거부된다.
    expect(performance.now() - t0).toBeLessThan(200);
  });

  it("1개월(최솟값): 절감 187,500 < 수수료 600,000 → 회수 못함, 순손실 412,500", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 4.5, 1, 1.2);
    expect(Math.round(r.interestSaving)).toBe(187_500);
    expect(r.feeRecoveryMonth).toBeNull();
    expect(r.profitMonth).toBeNull();
    expect(Math.round(r.netProfit)).toBe(-412_500);
  });

  it("1,200개월(최댓값) 낮은 수수료 0.1%: 1개월째 회수·순이익, 총 절감 177,549,208.66", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 4.5, 1200, 0.1);
    expect(r.feeRecoveryMonth).toBe(1);
    expect(r.profitMonth).toBe(1);
    expect(Math.round(r.interestSaving)).toBe(177_549_209);
    expect(Math.round(r.netProfit)).toBe(177_499_209);
  });

  it("1,200개월(최댓값) 연 0.1%·수수료 6%: 1,200개월까지 회수 못함, 순손실 456,258.71", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 0.1, 1200, 6);
    expect(r.feeRecoveryMonth).toBeNull();
    expect(r.profitMonth).toBeNull();
    expect(r.isProfit).toBe(false);
    expect(Math.round(r.interestSaving)).toBe(2_543_741);
    expect(Math.round(r.netProfit)).toBe(-456_259);
  });

  it("1,200개월(최댓값) 마지막 달 회수: S_1199 2,543,737.64 < 수수료 2,543,740 ≤ S_1200 2,543,741.29", () => {
    const r = calcPrepayment(200_000_000, 50_000_000, 0.1, 1200, 5.08748);
    expect(r.feeRecoveryMonth).toBe(1200);
    expect(r.profitMonth).toBe(1200);
    expect(r.isProfit).toBe(true);
  });
});
