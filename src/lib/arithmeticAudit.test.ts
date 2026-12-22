import { describe, expect, it } from "vitest";
import { calcAcquisitionTax, calcJeonseVsWolse, calcPropertyYield } from "./realEstate";
import { calcExchange } from "./exchange";
import { formatKRW } from "./loan";

const firstHome = { ownership: "first" as const, isAdjustedArea: false, isOver85: false, isMetroArea: true };

/**
 * 독립 기준: 지방세법 §11①8나 — 세율 (취득가액 × 2/3억원 − 3) × 1/100 을 소수점 이하 다섯째 자리에서
 * 반올림해 넷째 자리까지 쓰고(7억 3천만원 → 0.0187), 세액은 원 미만 내림. 전부 정수로 계산한다.
 */
function expectedFirstHome(priceMan: number) {
  const price = BigInt(priceMan) * BigInt(10_000);
  // 세율 × 10,000 = round((가격 × 2 ÷ 3억 − 3) × 100) = round(가격 ÷ 1,500,000) − 300 (0.5는 올림)
  const unit = BigInt(1_500_000);
  const rounded = price / unit + ((price % unit) * BigInt(2) >= unit ? BigInt(1) : BigInt(0));
  const rateTimes1e4 = priceMan <= 60_000 ? BigInt(100) : priceMan <= 90_000 ? rounded - BigInt(300) : BigInt(300);
  const acquisition = (price * rateTimes1e4) / BigInt(10_000);
  // 지방세법 §151①1: 과세표준 × (세율 × 50%) × 20%
  const education = (price * rateTimes1e4) / BigInt(100_000);
  return { rate: Number(rateTimes1e4) / 10_000, acquisition: Number(acquisition), education: Number(education) };
}

describe("취득세 — 곱셈 경계에서 원 미만 내림이 1원을 더 빼지 않는다", () => {
  it("6억 488만원 1주택(1.03%): 취득세 6,230,264원 · 지방교육세 623,026원 · 합계 6,853,290원", () => {
    const r = calcAcquisitionTax({ ...firstHome, priceMan: 60_488 });
    expect(r.acquisitionTax).toBe(6_230_264);
    expect(r.localEduTax).toBe(623_026);
    expect(r.totalTax).toBe(6_853_290);
  });

  it("6억 2,325만원 1주택(1.16%): 부동소수 곱의 내림은 1원이 빠지지만 취득세는 7,229,700원", () => {
    expect(Math.floor(623_250_000 * 0.0116)).toBe(7_229_699);
    const r = calcAcquisitionTax({ ...firstHome, priceMan: 62_325 });
    expect([r.acquisitionTax, r.localEduTax, r.totalTax]).toEqual([7_229_700, 722_970, 7_952_670]);
  });

  it("6억 2,100만원 85㎡ 초과: 취득세 7,079,400원 · 농특세 1,242,000원 · 교육세 707,940원", () => {
    const r = calcAcquisitionTax({ ...firstHome, priceMan: 62_100, isOver85: true });
    expect([r.acquisitionTax, r.farmSpecialTax, r.localEduTax]).toEqual([7_079_400, 1_242_000, 707_940]);
  });

  it("6억~9억 1만원 단위 전 구간(30,001개)이 독립 정수 계산과 같다", () => {
    const mismatches: number[] = [];
    for (let priceMan = 60_000; priceMan <= 90_000; priceMan += 1) {
      const r = calcAcquisitionTax({ ...firstHome, priceMan });
      const e = expectedFirstHome(priceMan);
      if (r.taxRate !== e.rate || r.acquisitionTax !== e.acquisition || r.localEduTax !== e.education) mismatches.push(priceMan);
    }
    expect(mismatches).toEqual([]);
  });

  it("세율 반올림이 정확히 절반인 경계 200개(6억 75만원부터 150만원 간격)는 모두 올린다", () => {
    const wrong: number[] = [];
    let count = 0;
    for (let priceMan = 60_075; priceMan < 90_000; priceMan += 150) {
      // k번째 경계의 세율은 1.01% + 0.01%p × k, 1만원 아래는 한 단위 낮다.
      const units = 101 + count;
      if (calcAcquisitionTax({ ...firstHome, priceMan }).taxRate !== units / 10_000) wrong.push(priceMan);
      if (calcAcquisitionTax({ ...firstHome, priceMan: priceMan - 1 }).taxRate !== (units - 1) / 10_000) wrong.push(priceMan - 1);
      count += 1;
    }
    expect(count).toBe(200);
    expect(wrong).toEqual([]);
  });

  it("부동소수 세율을 반올림하면 한 단위 낮아지는 경계도 올린다(6억 75만원·6억 225만원·6억 375만원)", () => {
    for (const [priceMan, rate] of [[60_075, 0.0101], [60_225, 0.0102], [60_375, 0.0103]]) {
      expect(calcAcquisitionTax({ ...firstHome, priceMan }).taxRate).toBe(rate);
    }
  });

  it("생애최초 감면 후 지방교육세: 2억 4만원 → 남은 취득세 400원, 교육세 40원", () => {
    const r = calcAcquisitionTax({ ...firstHome, priceMan: 20_004, firstHomeReduction: "standard" });
    expect(r.acquisitionTax).toBe(400);
    expect(r.localEduTax).toBe(40);
    expect(r.totalTax).toBe(440);
  });

  it("6억 488만원 생애최초(200만원) 감면: 취득세 4,230,264원 · 교육세 423,026원", () => {
    const r = calcAcquisitionTax({ ...firstHome, priceMan: 60_488, firstHomeReduction: "standard" });
    expect([r.acquisitionTax, r.localEduTax, r.totalTax]).toEqual([4_230_264, 423_026, 4_653_290]);
  });

  it("중과·표준 고정세율 결과는 기존과 같다", () => {
    expect(calcAcquisitionTax({ ...firstHome, priceMan: 50_000 }).totalTax).toBe(5_500_000);
    const heavy = calcAcquisitionTax({ ...firstHome, priceMan: 100_000, ownership: "fourth_plus", isAdjustedArea: true });
    expect([heavy.acquisitionTax, heavy.localEduTax]).toEqual([120_000_000, 4_000_000]);
  });
});

describe("전세 vs 월세 — 정확히 정수인 월 차액에서 1원이 빠지지 않는다", () => {
  it("전세 3억 vs 보증금 3억·월 100만원, 4% → 월 1,000,000원 · 연 12,000,000원", () => {
    const r = calcJeonseVsWolse(30_000, 30_000, 100, 4);
    expect(r.monthlyDiff).toBe(1_000_000);
    expect(r.yearlyDiff).toBe(12_000_000);
    expect(r.jeonseIsBetter).toBe(true);
  });

  it("전세 4억 838만 vs 보증금 1,370만·월 460만원, 4.25% → 월 3,202,175원", () => {
    const r = calcJeonseVsWolse(40_838, 1_370, 460, 4.25);
    expect([r.jeonseMonthlyOpportunityCost, r.wolseMonthlyTotalCost, r.monthlyDiff]).toEqual([1_446_345, 4_648_520, 3_202_175]);
  });

  it("차액이 0이면 어느 쪽도 유리하지 않다", () => {
    const even = calcJeonseVsWolse(30_000, 0, 100, 4);
    expect(even.monthlyDiff).toBe(0);
    expect(even.jeonseIsBetter).toBe(false);
    expect(even.isEqual).toBe(true);
  });
});

// 2026-12-02 독립 검토 보완. 기대값은 구현을 호출하지 않고 정수 산술로 만든다:
//   전세 월 기회비용 = 전세보증금 × r ÷ 1200, 월세 월 실질비용 = 월세 + 월세보증금 × r ÷ 1200 (r은 % 단위)
describe("전세 vs 월세 — 손익분기가 없는 조건과 정확한 동률", () => {
  /** 차액(월세 비용 − 전세 비용)을 분모 1200×10^k 의 정수 분자로 정확히 계산한다. k = 금리 소수 자릿수 */
  const exactDiff = (jeonseMan: number, wolseMan: number, monthlyMan: number, rateText: string) => {
    const [int, frac = ""] = rateText.split(".");
    const scale = BigInt(10) ** BigInt(frac.length);
    const rate = BigInt(int + frac); // r × 10^k
    const won = (man: number) => BigInt(man) * BigInt(10_000);
    const denominator = BigInt(1200) * scale;
    const numerator = won(monthlyMan) * denominator + won(wolseMan) * rate - won(jeonseMan) * rate;
    const abs = numerator < BigInt(0) ? -numerator : numerator;
    return { sign: numerator > BigInt(0) ? 1 : numerator < BigInt(0) ? -1 : 0, floorWon: Number(abs / denominator) };
  };
  /** 정확한 월 차액의 절댓값을 기약분수 [분자, 분모](원)로 돌려준다. 연 차액은 여기에 12를 곱한다. */
  const exactAbsFraction = (jeonseMan: number, wolseMan: number, monthlyMan: number, rateText: string) => {
    const [int, frac = ""] = rateText.split(".");
    const scale = BigInt(10) ** BigInt(frac.length);
    const rate = BigInt(int + frac);
    const won = (man: number) => BigInt(man) * BigInt(10_000);
    let d = BigInt(1200) * scale;
    let n = won(monthlyMan) * d + won(wolseMan) * rate - won(jeonseMan) * rate;
    if (n < BigInt(0)) n = -n;
    const gcd = (a: bigint, b: bigint): bigint => (b === BigInt(0) ? a : gcd(b, a % b));
    const g = gcd(n, d);
    return [Number(n / g), Number(d / g)];
  };

  it("보증금이 같으면(각 1억·월세 100만·3%) 손익분기가 없고 전세가 월 1,000,000원 유리하다", () => {
    expect(exactDiff(10_000, 10_000, 100, "3")).toEqual({ sign: 1, floorWon: 1_000_000 });
    const r = calcJeonseVsWolse(10_000, 10_000, 100, 3);
    expect(r.hasBreakEven).toBe(false);
    expect([r.jeonseIsBetter, r.isEqual, r.monthlyDiff, r.yearlyDiff]).toEqual([true, false, 1_000_000, 12_000_000]);
    expect([r.jeonseMonthlyOpportunityCost, r.wolseMonthlyTotalCost]).toEqual([250_000, 1_250_000]);
  });

  it("월세 보증금이 더 크면(전세 1억·월세 보증금 2억·월세 50만·3%) 손익분기가 없고 전세가 월 750,000원 유리하다", () => {
    expect(exactDiff(10_000, 20_000, 50, "3")).toEqual({ sign: 1, floorWon: 750_000 });
    const r = calcJeonseVsWolse(10_000, 20_000, 50, 3);
    expect(r.hasBreakEven).toBe(false);
    expect([r.jeonseIsBetter, r.isEqual, r.monthlyDiff]).toEqual([true, false, 750_000]);
  });

  it("전세 3억 1천만·월세 보증금 1천만·월세 100만·4%는 정확히 동률이다(양쪽 1,033,333.33…원)", () => {
    expect(exactDiff(31_000, 1_000, 100, "4")).toEqual({ sign: 0, floorWon: 0 });
    const r = calcJeonseVsWolse(31_000, 1_000, 100, 4);
    expect([r.isEqual, r.jeonseIsBetter, r.monthlyDiff, r.yearlyDiff]).toEqual([true, false, 0, 0]);
    expect([r.hasBreakEven, r.breakEvenRate]).toEqual([true, 4]);
    expect([r.jeonseMonthlyOpportunityCost, r.wolseMonthlyTotalCost]).toEqual([1_033_333, 1_033_333]);
  });

  it("반올림된 표시 금리(4.14%)나 1원 미만 차액은 동률이 아니다", () => {
    // 전세 3억·월세 보증금 1천만·월세 100만의 손익분기는 120/29 = 4.1379…%이고 화면에는 4.14%로 표시된다.
    expect(exactDiff(30_000, 1_000, 100, "4.14")).toEqual({ sign: -1, floorWon: 500 });
    const shown = calcJeonseVsWolse(30_000, 1_000, 100, 4.14);
    expect([shown.breakEvenRate, shown.isEqual, shown.jeonseIsBetter, shown.monthlyDiff]).toEqual([4.14, false, false, 500]);
    // 차액 −0.25원: 원 미만을 버리면 0원이지만 실제로는 월세 비용이 낮다.
    expect(exactDiff(30_000, 0, 100, "4.000001")).toEqual({ sign: -1, floorWon: 0 });
    const subWon = calcJeonseVsWolse(30_000, 0, 100, 4.000001);
    expect([subWon.monthlyDiff, subWon.isEqual, subWon.jeonseIsBetter]).toEqual([0, false, false]);
  });

  // 2026-12-02 마지막 보완: 정확한 차액은 0이 아닌데 원 미만을 버리면 0원이 되는 구간.
  it("전세 5,561만·월세 보증금 0·월세 19만·4.1%: 월세가 월 5/6원(연 10원) 저렴 → 1원 미만으로 안내한다", () => {
    expect(exactDiff(5_561, 0, 19, "4.1")).toEqual({ sign: -1, floorWon: 0 });
    expect(exactAbsFraction(5_561, 0, 19, "4.1")).toEqual([5, 6]); // 월 5/6원 → 연 10원
    const r = calcJeonseVsWolse(5_561, 0, 19, 4.1);
    expect([r.isBelowOneWon, r.isEqual, r.jeonseIsBetter, r.monthlyDiff]).toEqual([true, false, false, 0]);
    expect([r.jeonseMonthlyOpportunityCost, r.wolseMonthlyTotalCost]).toEqual([190_000, 190_000]);
  });

  it("반대 방향 — 전세 6,439만·월세 보증금 0·월세 22만·4.1%: 전세가 월 5/6원(연 10원) 저렴 → 1원 미만으로 안내한다", () => {
    expect(exactDiff(6_439, 0, 22, "4.1")).toEqual({ sign: 1, floorWon: 0 });
    expect(exactAbsFraction(6_439, 0, 22, "4.1")).toEqual([5, 6]);
    const r = calcJeonseVsWolse(6_439, 0, 22, 4.1);
    expect([r.isBelowOneWon, r.isEqual, r.jeonseIsBetter, r.monthlyDiff]).toEqual([true, false, true, 0]);
    expect([r.jeonseMonthlyOpportunityCost, r.wolseMonthlyTotalCost]).toEqual([219_999, 220_000]);
  });

  it("전세 4,039만·월세 16만·4.7536%는 차액이 약 1.75원이라 1원 미만 구간이 아니다", () => {
    // 40,390,000 × 4.7536 ÷ 1200 = 159,998.2533…원 → 전세가 1.7466…원 저렴(내림 1원)
    expect(exactDiff(4_039, 0, 16, "4.7536")).toEqual({ sign: 1, floorWon: 1 });
    expect(exactAbsFraction(4_039, 0, 16, "4.7536")).toEqual([131, 75]);
    const r = calcJeonseVsWolse(4_039, 0, 16, 4.7536);
    expect([r.isBelowOneWon, r.isEqual, r.jeonseIsBetter, r.monthlyDiff]).toEqual([false, false, true, 1]);
  });

  it("1원 미만 구간은 동률·손익분기 없음·일반 사례와 겹치지 않는다", () => {
    expect(calcJeonseVsWolse(31_000, 1_000, 100, 4).isBelowOneWon).toBe(false); // 정확한 동률
    expect(calcJeonseVsWolse(10_000, 10_000, 100, 3).isBelowOneWon).toBe(false); // 손익분기 없음
    for (const rate of [3, 4.14, 5]) expect(calcJeonseVsWolse(30_000, 1_000, 100, rate).isBelowOneWon).toBe(false);
    expect(calcJeonseVsWolse(30_000, 0, 100, 4.000001).isBelowOneWon).toBe(true); // 차액 −0.25원
  });

  it("기존 3%·5% 사례의 결과는 그대로다", () => {
    expect(exactDiff(30_000, 1_000, 100, "3")).toEqual({ sign: 1, floorWon: 275_000 });
    expect(exactDiff(30_000, 1_000, 100, "5")).toEqual({ sign: -1, floorWon: 208_333 });
    const three = calcJeonseVsWolse(30_000, 1_000, 100, 3);
    const five = calcJeonseVsWolse(30_000, 1_000, 100, 5);
    expect([three.jeonseIsBetter, three.isEqual, three.monthlyDiff, three.hasBreakEven, three.breakEvenRate]).toEqual([true, false, 275_000, true, 4.14]);
    expect([five.jeonseIsBetter, five.isEqual, five.monthlyDiff, five.hasBreakEven, five.breakEvenRate]).toEqual([false, false, 208_333, true, 4.14]);
  });
});

describe("임대 수익률 — 연 순수익 내림", () => {
  it("연 순수익이 정확히 7,344,961원이면 그대로 표시한다", () => {
    const r = calcPropertyYield({ purchasePriceMan: 152_813, depositMan: 3_361, monthlyRentMan: 113, loanAmountMan: 1_561, loanRatePct: 5.99, monthlyCostMan: 44, extraCostMan: 0 });
    expect([r.monthlyInterest, r.monthlyNetIncome, r.annualNetIncome]).toEqual([77_919, 612_080, 7_344_961]);
  });

  it("음수 연 순수익도 기존 내림 방향(−∞) 그대로 정확히 계산한다 (−5,565,472원)", () => {
    const r = calcPropertyYield({ purchasePriceMan: 276_860, depositMan: 1_567, monthlyRentMan: 224, loanAmountMan: 61_876, loanRatePct: 4.72, monthlyCostMan: 27, extraCostMan: 0 });
    expect([r.monthlyInterest, r.monthlyNetIncome, r.annualNetIncome]).toEqual([2_433_789, -463_790, -5_565_472]);
  });
});

describe("환전 — 원화 금액을 두 번 반올림하지 않는다", () => {
  const krw = (input: Parameters<typeof calcExchange>[0]) => {
    const r = calcExchange(input);
    if (r.status !== "ok") throw new Error(r.reason);
    return r.value;
  };
  it("40,635달러 · 기준율 1,380원 · 수수료 1.95% · 우대 30% → 56,841,741.495원은 56,841,741원으로 표시", () => {
    const v = krw({ currencyCode: "USD", direction: "buy", baseRate: 1380, spreadMode: "rate", spreadPercent: 1.95, preferentialPercent: 30, foreignAmount: 40_635 });
    expect(formatKRW(v.krwWithPreference)).toBe("56,841,741원");
  });
  it("5,632엔 · 100엔당 1,380원 · 1.95% · 우대 30% → 78,782.49984원은 78,782원으로 표시", () => {
    const v = krw({ currencyCode: "JPY", direction: "buy", baseRate: 1380, spreadMode: "rate", spreadPercent: 1.95, preferentialPercent: 30, foreignAmount: 5_632 });
    expect(formatKRW(v.krwWithPreference)).toBe("78,782원");
  });
  it("정확히 정수인 금액은 기존과 같다 (1,000달러 · 1,200원 · 1.75% · 우대 50% → 1,210,500원)", () => {
    const v = krw({ currencyCode: "USD", direction: "buy", baseRate: 1200, spreadMode: "rate", spreadPercent: 1.75, preferentialPercent: 50, foreignAmount: 1_000 });
    expect(v.krwWithPreference).toBe(1_210_500);
    expect(v.savedKrw).toBe(10_500);
  });
});
