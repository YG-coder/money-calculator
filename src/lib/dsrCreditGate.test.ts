// 신용대출 추정 가능액 — 총잔액이 정확히 1억원이 되는 경계
//
// 역산한 부동소수 원금(100,000,000.00000001원)을 1억원과 비교하면, 스트레스 금리가 필요 없는
// 정확한 1억원 사례가 '1억원 초과'로 잘못 분류된다. 2027년 상반기 공시 전에는 계산이 보류된다.
//
// 기대값은 구현 함수를 쓰지 않고 정수로 정한다(금리는 0.01% 단위 정수).
//   원금 P의 연간 원리금 = P × (2000 + 금리) ÷ 10000
//   경계 소득 = 1억원의 연간 원리금 × 100 ÷ 목표 DSR
import { afterEach, describe, expect, it, vi } from "vitest";
const params = vi.hoisted(() => ({ current: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => params.current, usePathname: () => "/dsr-calculator", useRouter: () => ({ replace: () => {}, push: () => {} }) }));
import {
  calcDsr, estimatePrincipalFromDsr, CREDIT_ESTIMATE_GATE_CAP_NOTE, CREDIT_ESTIMATE_NO_STRESS_NOTE,
  type DsrEstimateInput, type ExistingDebtInput, type NewCreditInput,
} from "@/lib/dsr";
import { resolveDsrEstimateDisplay } from "@/lib/dsrEstimateDisplay";
import DsrCalc from "@/components/calculator/DsrCalc";
import type { MortgageProductTable } from "@/lib/policy/dsr";
import { uiHarness } from "./uiHarness.test-support";
import { announceNextHalf, holdNextHalf } from "./policy/dsrPeriods.test-support";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const GATE = 100_000_000;
const none: ExistingDebtInput = { otherAnnualDebt: 0, creditBalance: 0, creditLineLimit: 0, creditInstallmentBalance: 0, creditRatePercent: 0, jeonse: { status: "none" } };
type Term = NewCreditInput["fixedTerm"];
const make = (annualIncome: number, rateBp: number, over: { limit?: 40 | 50; term?: Term; asOf?: string; existing?: Partial<ExistingDebtInput> } = {}): DsrEstimateInput => ({
  annualIncome, limitPercent: over.limit ?? 40, asOf: over.asOf ?? "2027-01-01",
  existing: { ...none, ...over.existing },
  newLoan: { kind: "credit", amount: 0, ratePercent: Number((rateBp / 100).toFixed(2)), repaymentKind: "lumpSum", fixedTerm: over.term ?? "other" },
});
/** 화면에 보이는 만원 금액. 공시 전 보류면 '보류' */
function shown(input: DsrEstimateInput): number | "보류" | string {
  const out = estimatePrincipalFromDsr(input);
  if (out.status !== "ok") return out.pending ? "보류" : out.reason;
  const display = resolveDsrEstimateDisplay(input, out.value);
  return display.kind === "amount" ? display.manwon : display.kind;
}
/** 가상 공시(1.7%p). 신용대출에는 상품별 표를 쓰지 않으므로 구간은 비워 둔다. */
const VIRTUAL: MortgageProductTable = { effectiveFrom: "2027-01-01", effectiveUntil: "2027-06-30", minimumFixedMonths: 60, bands: [] };

// 연소득(만원)·금리(0.01%). 세 사례 모두 1억원의 연간 원리금이 연소득의 정확히 40%다.
const EXACT = [[6250, 500], [6255, 502], [6305, 522]] as const;

describe("정확히 1억원이면 스트레스 금리와 상관없이 계산한다", () => {
  for (const [income, rate] of EXACT) {
    it.each([
      ["2026-12-31", "2026년 하반기"], ["2027-01-01", "공시 전"], ["2027-06-30", "공시 전"], ["2027-03-01", "가상 공시"],
    ])(`연소득 ${income}만원·${rate}bp → 1억원 (%s, %s)`, (asOf, phase) => {
      if (phase === "가상 공시") announceNextHalf(1.7, VIRTUAL); else holdNextHalf();
      for (const term of ["other", "fixed3to5", "fixed5plus"] as const) {
        const input = make(income * 10_000, rate, { asOf, term });
        const out = estimatePrincipalFromDsr(input);
        if (out.status !== "ok") throw new Error(`${term}: ${out.reason}`);
        expect(out.value.estimatedPrincipal).toBeLessThanOrEqual(GATE);
        expect(out.value.effectiveStressRate).toBe(0);
        expect(out.value.cappedAtCreditGate).toBe(false);
        const display = resolveDsrEstimateDisplay(input, out.value);
        expect(display).toMatchObject({ kind: "amount", manwon: 10_000, text: "1억원" });
        expect(display.kind === "amount" && display.notes).toContain(CREDIT_ESTIMATE_NO_STRESS_NOTE);
        // 같은 조건의 DSR 확인 모드도 40.0%, 기준 이내
        const check = calcDsr({ ...input, newLoan: { ...input.newLoan, amount: GATE } as NewCreditInput });
        if (check.status !== "ok") throw new Error(check.reason);
        expect(check.value.dsrStressed.toFixed(1)).toBe("40.0");
        expect(check.value.exceeded).toBe(false);
      }
    });
  }
});

describe("경계 바로 아래와 바로 위", () => {
  it.each([[6254, 502, 9_998], [6255, 502, 10_000], [6256, 502, "보류"], [6304, 522, 9_998], [6305, 522, 10_000], [6306, 522, "보류"]])(
    "공시 전, 연소득 %d만원·금리 %dbp → %s", (income, rate, expected) => {
      holdNextHalf();
      expect(shown(make(income * 10_000, rate))).toBe(expected);
    });

  it("소득 1원 차이로 갈린다", () => {
    holdNextHalf();
    for (const [income, rate] of EXACT) {
      expect([-1, 0, 1].map((won) => shown(make(income * 10_000 + won, rate)))).toEqual([9_999, 10_000, "보류"]);
    }
  });

  it("1원보다 작은 차이도 반올림으로 덮지 않는다", () => {
    holdNextHalf();
    // 상환여력 25,020,000원. 1억원의 연간 원리금은 5.0199999%면 25,019,999.9원, 5.0200001%면 25,020,000.1원
    const at = (ratePercent: number) => {
      const input = make(62_550_000, 502);
      return shown({ ...input, newLoan: { ...input.newLoan, ratePercent } as NewCreditInput });
    };
    expect([at(5.0199999), at(5.02), at(5.0200001)]).toEqual(["보류", 10_000, 9_999]);
  });

  it("2026년 하반기에 1억원을 넘을 수 있는 소득은 기존대로 1억원에서 멈춘다", () => {
    const input = make(62_550_001, 502, { asOf: "2026-12-31" });
    const out = estimatePrincipalFromDsr(input);
    if (out.status !== "ok") throw new Error(out.reason);
    expect(out.value.cappedAtCreditGate).toBe(true);
    expect(out.value.notes).toContain(CREDIT_ESTIMATE_GATE_CAP_NOTE);
    expect(shown(input)).toBe(10_000);
  });
});

describe("기존 신용대출을 합산한 1억원 경계", () => {
  // [이름, 기존 신용, 기존 신용의 연간 원리금(원)] — 원리금 = (일시상환 + 마통한도) × (2000 + 평균금리) ÷ 10000
  const CASES: [string, Partial<ExistingDebtInput>, number, number][] = [
    ["일시상환 3,000만원·5.5%", { creditBalance: 30_000_000, creditRatePercent: 5.5 }, 7_650_000, 70_000_000],
    ["마이너스통장 한도 5,000만원·4.37%", { creditLineLimit: 50_000_000, creditRatePercent: 4.37 }, 12_185_000, 50_000_000],
    ["적격 분할상환 4,000만원", { creditInstallmentBalance: 40_000_000 }, 0, 60_000_000],
    ["세 종류 함께 6,000만원·6.13%", { creditBalance: 20_000_000, creditLineLimit: 10_000_000, creditInstallmentBalance: 30_000_000, creditRatePercent: 6.13 }, 7_839_000, 40_000_000],
  ];
  it.each(CASES)("%s", (_name, credit, creditAnnual, room) => {
    holdNextHalf();
    for (const limit of [40, 50] as const) for (const rate of [500, 502, 522, 737]) {
      const need = creditAnnual + (room / 10_000) * (2000 + rate);
      const income = (Math.floor((need * 100) / limit / 10_000) + 500) * 10_000;
      const other = (income * limit) / 100 - need; // 나머지를 기타 원리금으로 채워 정확히 목표에 맞춘다
      expect(Number.isInteger(other) && other > 0).toBe(true);
      const run = (won: number, term: Term = "other") => shown(make(income, rate, { limit, term, existing: { ...credit, otherAnnualDebt: other + won } }));
      expect([run(1), run(0), run(-1)], `${limit}% ${rate}`).toEqual([room / 10_000 - 1, room / 10_000, "보류"]);
      expect(run(-1, "fixed3to5")).toBe("보류");
      expect(run(-1, "fixed5plus")).toBe(room / 10_000);
    }
  });
});

it("금리 0.00~30.00%, 0.01%p 간격: 정확히 1억원은 계산하고 1원이라도 넘으면 보류한다", () => {
  holdNextHalf();
  const wrong: string[] = [];
  for (const limit of [40, 50] as const) for (let rate = 0; rate <= 3000; rate++) {
    const income = (10_000 * (2000 + rate) * 100) / limit;
    if (!Number.isInteger(income)) throw new Error("경계 소득은 원 단위 정수여야 한다");
    const got = [-1, 0, 1].map((won) => shown(make(income + won, rate, { limit })));
    if (got[0] !== 9_999 || got[1] !== 10_000 || got[2] !== "보류") wrong.push(`${limit}% ${rate}: ${got}`);
  }
  expect(wrong).toEqual([]);
});

it("셀 수 없이 큰 입력에도 오류 없이 금액을 보이지 않는다", () => {
  holdNextHalf();
  for (const asOf of ["2026-12-31", "2027-01-01"]) {
    expect(["보류", "unverified"]).toContain(shown(make(Infinity, 500, { asOf })));
    expect(["보류", "unverified"]).toContain(shown({ ...make(62_550_000, 500, { asOf }), newLoan: { kind: "credit", amount: 0, ratePercent: Infinity, repaymentKind: "lumpSum", fixedTerm: "other" } }));
  }
});

it.each(EXACT)("켜 둔 화면: 연소득 %d만원·금리 %dbp는 새해가 되어도 1억원 그대로다", (income, rate) => {
  holdNextHalf();
  vi.useFakeTimers({ now: new Date("2026-12-31T14:59:59Z"), toFake: ["Date"] });
  vi.stubGlobal("window", { location: { pathname: "/dsr-calculator", search: "", hash: "" }, history: { replaceState: () => {} }, addEventListener: () => {}, removeEventListener: () => {} });
  params.current = new URLSearchParams({ dsrMode: "1", dsrLoan: "1", dsrJeonse: "1", income: String(income), existingDebt: "0", creditBalance: "0", creditLineLimit: "0", creditInstallmentBalance: "0", rate: String(rate / 100) });
  const view = uiHarness(DsrCalc);
  const card = () => { view.html(); return view.nodes().find((n) => typeof n.type === "function" && String(n.props.label).startsWith("DSR 기준 추정 가능"))?.props.value; };
  expect(card()).toBe("1억원");
  vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
  expect(card()).toBe("1억원");
});
