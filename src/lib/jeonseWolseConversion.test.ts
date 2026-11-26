import { describe, it, expect, afterEach } from "vitest";
import {
  CONVERSION_RATE_INFO,
  getLegalConversionCapPct,
  calcJeonseWolseConversion,
} from "@/lib/realEstate";

const ORIGINAL_BASE_RATE = CONVERSION_RATE_INFO.baseRatePct;

afterEach(() => {
  CONVERSION_RATE_INFO.baseRatePct = ORIGINAL_BASE_RATE;
});

describe("전월세 전환 법정 상한", () => {
  it("연 10%와 (기준금리 + 대통령령 이율) 중 낮은 값", () => {
    expect(getLegalConversionCapPct()).toBe(
      Math.min(
        CONVERSION_RATE_INFO.fixedCapPct,
        CONVERSION_RATE_INFO.baseRatePct + CONVERSION_RATE_INFO.legalAddPct,
      ),
    );
  });

  it("현재 상수(기준금리 3.25%, 2026-11-26 금통위 인상)에서 상한은 5.25%", () => {
    expect(CONVERSION_RATE_INFO.baseRatePct).toBe(3.25);
    expect(getLegalConversionCapPct()).toBe(5.25);
  });

  it("기준금리가 오르면 상한도 함께 오른다 — 엔진과 헬퍼가 같은 값을 쓴다", () => {
    CONVERSION_RATE_INFO.baseRatePct = 3.5; // 금통위 0.25%p 추가 인상 가정
    expect(getLegalConversionCapPct()).toBeCloseTo(5.5, 10);

    const r = calcJeonseWolseConversion({
      jeonseDepositMan: 30_000,
      wolseDepositMan: 20_000,
      wolseMonthlyMan: 50,
    });
    expect(r.legalCapPct).toBeCloseTo(5.5, 10);
  });

  // 대표 사례 — 보증금 1억 2,000만원 전액을 월세로 전환.
  // 기대값은 엔진과 별도로 손으로 계산했다: 1억 2,000만 × 상한율 ÷ 12.
  it("보증금 1억 2,000만원 전액 전환의 상한 월세: 3.00%일 때 50만원, 3.25%일 때 52만 5,000원", () => {
    const input = {
      jeonseDepositMan: 12_000,
      wolseDepositMan: 0,
      wolseMonthlyMan: 50,
    };

    CONVERSION_RATE_INFO.baseRatePct = 3.0; // 종전 (2026-08-27 ~ 2026-11-25)
    expect(calcJeonseWolseConversion(input).legalCapMonthlyMan * 10_000).toBe(
      500_000,
    );

    CONVERSION_RATE_INFO.baseRatePct = ORIGINAL_BASE_RATE; // 현재 3.25%
    const now = calcJeonseWolseConversion(input);
    expect(now.legalCapPct).toBe(5.25);
    expect(Math.round(now.legalCapMonthlyMan * 10_000)).toBe(525_000);
    // 사용자가 입력한 월세 50만원의 전환율(5.00%)은 상한과 별개의 값이다
    expect(now.appliedRatePct).toBe(5);
    expect(now.exceedsCap).toBe(false);
  });

  it("전환율이 상한 5.25%와 정확히 같으면 초과가 아니고, 조금 넘으면 초과다", () => {
    // 1억 6,000만 × 5.25% ÷ 12 = 70만원 → 전환율이 상한과 정확히 같다
    const equal = calcJeonseWolseConversion({
      jeonseDepositMan: 16_000,
      wolseDepositMan: 0,
      wolseMonthlyMan: 70,
    });
    expect(equal.appliedRatePct).toBe(5.25);
    expect(equal.exceedsCap).toBe(false);

    // 1억 2,000만에서 월세 53만원 = 5.30% > 5.25%
    const over = calcJeonseWolseConversion({
      jeonseDepositMan: 12_000,
      wolseDepositMan: 0,
      wolseMonthlyMan: 53,
    });
    expect(over.appliedRatePct).toBeCloseTo(5.3, 10);
    expect(over.exceedsCap).toBe(true);

    // 1억 2,000만에서 월세 52만원 = 5.20% < 5.25%
    const under = calcJeonseWolseConversion({
      jeonseDepositMan: 12_000,
      wolseDepositMan: 0,
      wolseMonthlyMan: 52,
    });
    expect(under.exceedsCap).toBe(false);
  });

  it("기준금리가 8%를 넘으면 연 10% 고정 상한이 걸린다", () => {
    CONVERSION_RATE_INFO.baseRatePct = 9.0; // 9 + 2 = 11 > 10
    expect(getLegalConversionCapPct()).toBe(10);
  });

  it("전환율은 (월세 × 12) ÷ 전환 대상 금액", () => {
    const r = calcJeonseWolseConversion({
      jeonseDepositMan: 30_000,
      wolseDepositMan: 20_000,
      wolseMonthlyMan: 50,
    });
    expect(r.convertedAmountMan).toBe(10_000);
    expect(r.appliedRatePct).toBeCloseTo(6.0, 10);
    expect(r.exceedsCap).toBe(true);
  });

  it("전환 대상 금액이 0 이하면 계산하지 않는다", () => {
    const r = calcJeonseWolseConversion({
      jeonseDepositMan: 20_000,
      wolseDepositMan: 20_000,
      wolseMonthlyMan: 50,
    });
    expect(r.convertedAmountMan).toBe(0);
    expect(r.appliedRatePct).toBe(0);
    expect(r.exceedsCap).toBe(false);
  });
});
