// DSR이 정확히 40%·50%인 경계 — 이내로 판정하고, 조금이라도 넘으면 초과로 판정한다
//
// 62,696,000 ÷ 156,740,000 × 100 은 정확히 40이지만 부동소수로는 40.00000000000001 이다.
// 이 값을 40과 비교하면 '40.0%'와 '0.0%p 초과'가 함께 보이고 추정 가능액이 1만원 줄어든다.
//
// 기대값은 구현 함수를 쓰지 않고 정수로 정한다(금리는 0.01% 단위 정수).
//   신용대출 연간 원리금 = 원금 × (2000 + 금리 + 스트레스) ÷ 10000
//   원금균등 첫해(p = 원금/n) = 12p + 금리 × p × (12n − 66) ÷ 120000
import { afterEach, describe, expect, it, vi } from "vitest";
const params = vi.hoisted(() => ({ current: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => params.current, usePathname: () => "/dsr-calculator", useRouter: () => ({ replace: () => {}, push: () => {} }) }));
import { calcDsr, estimatePrincipalFromDsr, type DsrCheckInput, type DsrCheckResult, type ExistingDebtInput, type NewCreditInput, type NewMortgageInput } from "@/lib/dsr";
import { exactMortgageDebt, ratioToNumber } from "@/lib/dsrExact";
import { resolveDsrEstimateDisplay } from "@/lib/dsrEstimateDisplay";
import DsrCalc from "@/components/calculator/DsrCalc";
import type { MortgageProductTable } from "@/lib/policy/dsr";
import { uiHarness } from "./uiHarness.test-support";
import { announceNextHalf, holdNextHalf } from "./policy/dsrPeriods.test-support";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const 만 = 10_000;
const none: ExistingDebtInput = { otherAnnualDebt: 0, creditBalance: 0, creditLineLimit: 0, creditInstallmentBalance: 0, creditRatePercent: 0, jeonse: { status: "none" } };
const pct = (bp: number) => Number((bp / 100).toFixed(2));
type Opt = { limit?: 40 | 50; term?: NewCreditInput["fixedTerm"]; asOf?: string; existing?: Partial<ExistingDebtInput>; ratePercent?: number };
const credit = (annualIncome: number, rateBp: number, amount: number, o: Opt = {}): DsrCheckInput => ({
  annualIncome, limitPercent: o.limit ?? 40, asOf: o.asOf ?? "2026-12-31", existing: { ...none, ...o.existing },
  newLoan: { kind: "credit", amount, ratePercent: o.ratePercent ?? pct(rateBp), repaymentKind: "lumpSum", fixedTerm: o.term ?? "other" },
});
function ok(input: DsrCheckInput): DsrCheckResult {
  const out = calcDsr(input);
  if (out.status !== "ok") throw new Error(out.reason);
  return out.value;
}
function shown(input: DsrCheckInput): number | string {
  const out = estimatePrincipalFromDsr(input);
  if (out.status !== "ok") return out.pending ? "보류" : out.reason;
  const display = resolveDsrEstimateDisplay(input, out.value);
  return display.kind === "amount" ? display.manwon : display.kind;
}
const VIRTUAL: MortgageProductTable = { effectiveFrom: "2027-01-01", effectiveUntil: "2027-06-30", minimumFixedMonths: 60, bands: [] };

// 연소득(만원), 금리(0.01%), 목표, 정확한 추정 가능액(만원). 스트레스 1.5%p 포함
const EXACT = [[15_674, 1538, 40, 17_000], [14_852, 1563, 40, 16_000], [12_908, 1538, 50, 17_500]] as const;

describe("정확히 기준에 닿은 신용대출", () => {
  it.each(EXACT)("연소득 %d만원·금리 %dbp·목표 %d·정답 %d만원", (income, rate, limit, amount) => {
    const at = (won: number) => ok(credit(income * 만, rate, amount * 만 + won, { limit }));
    expect(at(0)).toMatchObject({ dsrStressed: limit, exceeded: false, exceedByPct: 0, headroomAnnual: 0 });
    for (const under of [-1, -만]) {
      expect(at(under).exceeded).toBe(false);
      expect(at(under).headroomAnnual).toBeGreaterThan(0);
    }
    for (const over of [1, 만]) {
      expect(at(over).exceeded).toBe(true);
      expect(at(over).exceedByPct).toBeGreaterThan(0);
      expect(at(over).headroomAnnual).toBeLessThan(0);
    }
    expect(shown(credit(income * 만, rate, 0, { limit }))).toBe(amount);
  });

  it("소득이나 기존 부채가 1원만 달라도 구분한다", () => {
    const [income, rate, limit, amount] = EXACT[0];
    const exceeded = (won: number, other: number) => ok(credit(income * 만 + won, rate, amount * 만, { limit, existing: { otherAnnualDebt: other } })).exceeded;
    expect([exceeded(-1, 0), exceeded(0, 0), exceeded(1, 0), exceeded(0, 1)]).toEqual([true, false, false, true]);
    expect(shown(credit(income * 만 - 1, rate, 0, { limit }))).toBe(amount - 1);
    expect(shown(credit(income * 만, rate, 0, { limit, existing: { otherAnnualDebt: 1 } }))).toBe(amount - 1);
  });

  it("표시 정밀도보다 작은 실제 초과도 이내로 만들지 않는다", () => {
    const [income, , limit, amount] = EXACT[0];
    // 금리가 0.0000001%p 높으면 연간 원리금이 0.17원 늘어난다
    const over = ok(credit(income * 만, 0, amount * 만, { limit, ratePercent: 15.3800001 }));
    expect(over.exceeded).toBe(true);
    expect(over.exceedByPct).toBeGreaterThan(0);
    expect(over.headroomAnnual).toBeCloseTo(-0.17, 6);
    expect(ok(credit(income * 만, 0, amount * 만, { limit, ratePercent: 15.3799999 })).exceeded).toBe(false);
    // 부동소수 비율이 40으로 뭉개지는 크기(금리 0.0000000000001%p)에서도 부호가 유지된다
    const tiny = ok(credit(income * 만, 0, amount * 만, { limit, ratePercent: 15.3800000000001 }));
    expect([tiny.exceeded, tiny.exceedByPct > 0, tiny.headroomAnnual < 0]).toEqual([true, true, true]);
  });
});

it("금리 0~30%, 0.01%p 간격: 1억원 이하·정확히 1억원·초과에서 경계 판정과 추정액이 정확하다", () => {
  const wrong: string[] = [];
  const stress = { other: 150, fixed3to5: 90, fixed5plus: 0 } as const;
  const mixed = { creditBalance: 20_000_000, creditLineLimit: 10_000_000, creditInstallmentBalance: 30_000_000, creditRatePercent: 6.13 };
  for (const [existing, prior, priorAnnual] of [[{}, 0, 0], [mixed, 60_000_000, 7_839_000]] as const)
    for (const term of ["other", "fixed3to5", "fixed5plus"] as const) for (const limit of [40, 50] as const)
      for (const total of [90_000_000, 100_000_000, 170_000_000]) for (let rate = 0; rate <= 3000; rate += 1) {
        const amount = total - prior;
        const need = priorAnnual + (amount / 만) * (2000 + rate + (total > 100_000_000 ? stress[term] : 0));
        const income = (Math.floor((need * 100) / limit / 만) + 500) * 만;
        const other = (income * limit) / 100 - need;
        const at = (won: number, more = 0) => ok(credit(income, rate, amount + won, { limit, term, existing: { ...existing, otherAnnualDebt: other + more } }));
        const v = at(0);
        const good = !v.exceeded && v.dsrStressed === limit && v.headroomAnnual === 0 && v.exceedByPct === 0 &&
          !at(-1).exceeded && at(1).exceeded && at(0, 1).exceeded &&
          shown(credit(income, rate, 0, { limit, term, existing: { ...existing, otherAnnualDebt: other } })) === amount / 만;
        if (!good) wrong.push(`${term} ${limit}% ${total} ${rate}bp`);
      }
  expect(wrong).toEqual([]);
}, 60_000);

describe("기간별", () => {
  it("2027년 공시 전: 1억원 초과는 보류하고, 일반 DSR이 정확히 40%면 초과로 적지 않는다", () => {
    holdNextHalf();
    // 1억 7,000만원 × 36.88% = 62,696,000원. 스트레스 금리가 없는 일반 DSR이 정확히 40%
    const at = (won: number) => {
      const out = calcDsr(credit(15_674 * 만, 1688, 17_000 * 만 + won, { asOf: "2027-01-01" }));
      return out.status === "unsupported" ? out.pending?.normal : undefined;
    };
    expect(at(0)).toMatchObject({ dsr: 40, exceeded: false });
    expect(at(1)?.exceeded).toBe(true);
    // 1억 6,000만원 × 41.17% = 65,872,000원 = 16,468만원의 40%. 부동소수 비율은 40.00000000000001
    const second = calcDsr(credit(16_468 * 만, 2117, 16_000 * 만, { asOf: "2027-01-01" }));
    expect(second.status === "unsupported" && second.pending?.normal).toMatchObject({ dsr: 40, exceeded: false });
    expect(at(-1)?.exceeded).toBe(false);
    expect(shown(credit(15_674 * 만, 1688, 0, { asOf: "2027-01-01" }))).toBe("보류");
    expect(shown(credit(15_674 * 만, 1688, 0, { asOf: "2027-01-01", term: "fixed5plus" }))).toBe(17_000);
  });

  it("2027년 가상 공시: 더해진 금리로 정확히 닿아도 이내다", () => {
    announceNextHalf(1.7, VIRTUAL);
    // 15.18% + 1.7%p = 16.88%
    const input = credit(15_674 * 만, 1518, 17_000 * 만, { asOf: "2027-03-01" });
    expect(ok(input)).toMatchObject({ dsrStressed: 40, exceeded: false, headroomAnnual: 0 });
    expect(shown(input)).toBe(17_000);
  });
});

describe("주택담보대출", () => {
  const mortgage = (annualIncome: number, otherAnnualDebt: number, loan: Partial<NewMortgageInput>): DsrCheckInput => ({
    annualIncome, limitPercent: 40, asOf: "2026-12-31", existing: { ...none, otherAnnualDebt },
    newLoan: { kind: "mortgage", principal: 0, ratePercent: 0, months: 360, repayment: "equal_principal", region: "metro", rateType: "variable", ...loan },
  });

  it("원금균등: 정확히 40%는 이내, 1원 넘으면 초과", () => {
    const wrong: string[] = [];
    for (const months of [12, 120, 240, 360, 480]) for (const [region, stress] of [["metro", 300], ["local", 75]] as const) for (let rate = 0; rate <= 1500; rate += 5) {
      const p = 1_000_000; // 월 원금
      const need = 12 * p + ((rate + stress) * p * (12 * months - 66)) / 120_000;
      const income = (Math.floor(need / 0.4 / 만) + 500) * 만;
      const other = (income * 40) / 100 - need;
      if (!Number.isInteger(other)) continue;
      const at = (more: number) => ok(mortgage(income, other + more, { principal: p * months, months, region, ratePercent: pct(rate) }));
      const v = at(0);
      if (v.exceeded || v.dsrStressed !== 40 || v.headroomAnnual !== 0 || !at(1).exceeded || at(-1).exceeded) wrong.push(`${months} ${region} ${rate}`);
    }
    expect(wrong).toEqual([]);
  });

  it("원리금균등 1개월 만기도 같다", () => {
    // 3,000만원 × (1 + 0.03%/12) × 12 = 360,009,000원
    const at = (more: number) => ok(mortgage(905_030_000, 2_003_000 + more, { principal: 30_000_000, months: 1, repayment: "equal_payment", rateType: "fixed", ratePercent: 0.03 }));
    expect([at(-1), at(0), at(1)].map((v) => v.exceeded)).toEqual([false, false, true]);
  });

  it("정확 산식은 화면에 쓰는 원리금과 같은 금액이다", () => {
    for (const repayment of ["equal_payment", "equal_principal"] as const) for (const months of [1, 7, 12, 121, 360, 480]) for (const rate of [0, 0.01, 4, 7.37]) {
      const exact = exactMortgageDebt(300_000_000, months, repayment, rate);
      const shownDebt = ok(mortgage(1e10, 0, { principal: 300_000_000, months, repayment, rateType: "fixed", ratePercent: rate })).newAnnualDebtNormal;
      expect(ratioToNumber(exact!) / shownDebt).toBeCloseTo(1, 9);
    }
    expect(exactMortgageDebt(300_000_000, 1201, "equal_payment", 4)).toBeNull();
  });
});

it("기존 부채가 정확히 목표에 닿으면 추정 가능액이 없다", () => {
  // 3,000만원 × (20% + 5.5%) = 7,650,000원 = 1,912만 5천원의 40%
  const at = (income: number) => {
    const out = estimatePrincipalFromDsr(credit(income, 500, 0, { existing: { creditBalance: 30_000_000, creditRatePercent: 5.5 } }));
    return out.status === "ok" ? out.value.availableForNew : NaN;
  };
  expect(at(19_125_000)).toBe(0);
  expect(at(19_125_001)).toBeGreaterThan(0);
  expect(at(19_124_999)).toBe(0);
  // 3,300만원 × 45.43% = 14,991,900원 = 37,479,750원의 40%. 부동소수로는 0.000000002원이 남는다
  const tiny = estimatePrincipalFromDsr(credit(37_479_750, 500, 0, { existing: { creditBalance: 33_000_000, creditRatePercent: 25.43 } }));
  expect(tiny.status === "ok" && tiny.value.availableForNew).toBe(0);
});

describe("화면 안내", () => {
  function text(extra: Record<string, string>) {
    vi.useFakeTimers({ now: new Date("2026-12-31T03:00:00Z"), toFake: ["Date"] });
    vi.stubGlobal("window", { location: { pathname: "/dsr-calculator", search: "", hash: "" }, history: { replaceState: () => {} }, addEventListener: () => {}, removeEventListener: () => {} });
    params.current = new URLSearchParams({ dsrLoan: "1", dsrJeonse: "1", existingDebt: "0", creditBalance: "0", creditLineLimit: "0", creditInstallmentBalance: "0", ...extra });
    return uiHarness(DsrCalc).html().replace(/<!--.*?-->/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  }
  it("정확히 40%면 초과 문구 없이 남은 여력 0원으로 보인다", () => {
    const page = text({ income: "15674", rate: "15.38", amount: "17000" });
    expect(page).toContain("40.0%");
    expect(page).toContain("남은 연간 상환여력은 약 0원");
    expect(page).not.toContain("초과합니다");
  });
  it("0.05%p보다 작은 초과는 '0.0%p 초과'로 적지 않는다", () => {
    const page = text({ income: "15674", rate: "15.38", amount: "17001" });
    expect(page).toContain("0.05%p 미만 으로 근소하게 초과합니다");
    expect(page).not.toContain("0.0%p");
    expect(text({ income: "15674", rate: "15.38", amount: "18000" })).toContain("2.4%p 초과합니다");
  });
});
