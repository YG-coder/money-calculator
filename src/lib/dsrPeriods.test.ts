// 스트레스 DSR 기간별 기준 — 2026년 하반기 보존, 2027년 상반기 전환, 공시 전 보류
//
// 기대값은 구현 함수로 만들지 않는다.
//   · 2026년 하반기 금리: 은행연합회 2026-06-30 공시
//   · 2027년 상반기 규칙: 금융위 2026-12-10 보도자료, 공고 제2026-848호
//   · 금액·비율: 앱과 별개인 Python Decimal 계산
//   · 가상 공시값(1.7 등)은 전환 구조를 시험하기 위한 값이며 실제 금리가 아니다.
import { afterEach, describe, expect, it, vi } from "vitest";
const params = vi.hoisted(() => ({ current: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => params.current, usePathname: () => "/dsr-calculator", useRouter: () => ({ replace: () => {}, push: () => {} }) }));
import {
  calcDsr, dsrPeriodLine, estimatePrincipalFromDsr, getCreditEffectiveStressRate, getEffectiveStressRate, todayKst,
  type ExistingDebtInput, type NewCreditInput, type NewMortgageInput,
} from "@/lib/dsr";
import { resolveDsrEstimateDisplay } from "@/lib/dsrEstimateDisplay";
import {
  DSR_PERIOD_2026_H2, DSR_PERIOD_2027_H1, DSR_POLICY_META, DSR_POLICY_PERIODS, MORTGAGE_RATIO_BANDS,
  getCreditStressRatePct, getDsrPolicyPeriod, getMortgageProductStressRatePct, isStressRateEffective,
  type MortgageProductTable,
} from "@/lib/policy/dsr";
import { msUntilNextKstDay, subscribeKstDate } from "@/hooks/useKstDate";
import DsrCalc from "@/components/calculator/DsrCalc";
import { uiHarness } from "./uiHarness.test-support";
import { announceNextHalf, holdNextHalf } from "./policy/dsrPeriods.test-support";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const none: ExistingDebtInput = { otherAnnualDebt: 0, creditBalance: 0, creditLineLimit: 0, creditInstallmentBalance: 0, creditRatePercent: 0, jeonse: { status: "none" } };
const mortgage: NewMortgageInput = { kind: "mortgage", principal: 300_000_000, ratePercent: 4, months: 360, repayment: "equal_payment", region: "metro", rateType: "variable" };
const credit: NewCreditInput = { kind: "credit", amount: 100_000_000, ratePercent: 5, repaymentKind: "lumpSum", fixedTerm: "other" };
const base = { annualIncome: 80_000_000, existing: none, limitPercent: 40 };
const NEXT_DAYS = ["2027-01-01", "2027-06-30"];

/** 가상 공시 1.7%p: 수도권 하한 3.0, 지방 0.85, 상품별은 소수 둘째 자리 반올림 */
const VIRTUAL: MortgageProductTable = {
  effectiveFrom: "2027-01-01", effectiveUntil: "2027-06-30", minimumFixedMonths: 60,
  bands: [
    { minSharePct: 0, label: "", metro: { hybrid: 2.4, periodic: 1.2 }, local: { hybrid: 0.51, periodic: 0.26 } },
    { minSharePct: 30, label: "", metro: { hybrid: 1.8, periodic: 0.9 }, local: { hybrid: 0.34, periodic: 0.17 } },
    { minSharePct: 50, label: "", metro: { hybrid: 1.2, periodic: 0.6 }, local: { hybrid: 0.17, periodic: 0.09 } },
    { minSharePct: 70, label: "", metro: { hybrid: 0, periodic: 0 }, local: { hybrid: 0, periodic: 0 } },
  ],
};

/** 정수로 바꿔 계산하는 소수 둘째 자리 반올림(0.5는 올림) */
const halfUp2 = (pctMilli: number, ratioPct: number) => Math.floor((pctMilli * ratioPct + 500) / 1000) / 100;

describe("기간 목록의 구조", () => {
  it("기간이 하루도 비거나 겹치지 않고 메타의 시작·종료일과 같다", () => {
    const day = (d: string) => Date.parse(`${d}T00:00:00Z`);
    DSR_POLICY_PERIODS.forEach((p, i) => {
      expect(day(p.rate.effectiveUntil)).toBeGreaterThan(day(p.rate.effectiveFrom));
      if (i > 0) expect(day(p.rate.effectiveFrom) - day(DSR_POLICY_PERIODS[i - 1].rate.effectiveUntil)).toBe(86_400_000);
    });
    expect(DSR_POLICY_META.effectiveFrom).toBe(DSR_POLICY_PERIODS[0].rate.effectiveFrom);
    expect(DSR_POLICY_META.effectiveUntil).toBe(DSR_POLICY_PERIODS.at(-1)!.rate.effectiveUntil);
  });

  it("공시를 반영한 기간은 금리와 상품별 표가 함께 있고, 표는 금리 × 적용비율과 맞는다", () => {
    for (const { rate, productTable, metroMinimumPct, localPhaseRatio } of DSR_POLICY_PERIODS) {
      expect(rate.currentPct === null).toBe(productTable === null);
      if (rate.currentPct === null || productTable === null) continue;
      expect(rate.currentPct).toBeGreaterThanOrEqual(rate.minPct);
      expect(rate.currentPct).toBeLessThanOrEqual(rate.maxPct);
      expect([productTable.effectiveFrom, productTable.effectiveUntil]).toEqual([rate.effectiveFrom, rate.effectiveUntil]);
      const milli = { metro: Math.round(Math.max(rate.currentPct, metroMinimumPct) * 1000), local: Math.round(rate.currentPct * localPhaseRatio * 1000) };
      expect(productTable.bands.length).toBe(MORTGAGE_RATIO_BANDS.length);
      productTable.bands.forEach((band, i) => {
        const ratio = MORTGAGE_RATIO_BANDS[i];
        expect([band.minSharePct, band.label]).toEqual([ratio.minSharePct, ratio.label]);
        for (const region of ["metro", "local"] as const) for (const type of ["hybrid", "periodic"] as const)
          expect(band[region][type], `${rate.applicableHalf} ${band.label} ${region} ${type}`).toBe(halfUp2(milli[region], ratio[region][type]));
      });
    }
  });

  it.each([
    ["2026-06-30", null], ["2026-07-01", "2026-H2"], ["2026-12-31", "2026-H2"], ["2027-01-01", "2027-H1"],
    ["2027-06-30", "2027-H1"], ["2027-07-01", null], ["2027-02-29", null], ["2026-02-30", null], ["2026-13-01", null], ["2026-7-1", null], ["", null], ["2027-01-01T00:00:00", null],
  ])("%s → %s", (asOf, half) => {
    expect(getDsrPolicyPeriod(asOf)?.rate.applicableHalf ?? null).toBe(half);
  });
});

describe("2026년 하반기 결과는 2027년 데이터와 무관하다", () => {
  it.each(["보류", "가상 공시"])("2027년 상반기가 %s 상태여도 같은 값", (state) => {
    if (state === "보류") holdNextHalf(); else announceNextHalf(1.7, VIRTUAL);
    for (const asOf of ["2026-07-01", "2026-12-31"]) {
      const rate = (region: "metro" | "local", rateType: "variable" | "fixed" | "hybrid" | "periodic", fixedMonths?: number) =>
        getMortgageProductStressRatePct({ region, rateType, months: 360, fixedMonths, asOf });
      expect([rate("metro", "variable"), rate("local", "variable"), rate("metro", "fixed")]).toEqual([3, 0.75, 0]);
      expect([60, 108, 180, 252].map((m) => rate("metro", "hybrid", m))).toEqual([2.4, 1.8, 1.2, 0]);
      expect([60, 108, 180, 252].map((m) => rate("local", "periodic", m))).toEqual([0.23, 0.15, 0.08, 0]);
      expect((["other", "fixed3to5", "fixed5plus"] as const).map((fixedTerm) => getCreditStressRatePct({ fixedTerm, creditTotalWon: 100_000_001, asOf }))).toEqual([1.5, 0.9, 0]);
    }
  });

  it("운영에서 확인한 사례: 21.5% · 29.9% · 4억 82만원", () => {
    const out = calcDsr({ ...base, newLoan: mortgage, asOf: "2026-12-31" });
    if (out.status !== "ok") throw new Error(out.reason);
    expect(out.value.dsrNormal).toBeCloseTo(21.483688295945677, 9);
    expect(out.value.dsrStressed).toBeCloseTo(29.938612283063242, 9);
    const input = { ...base, newLoan: mortgage, asOf: "2026-12-31" };
    const est = estimatePrincipalFromDsr(input);
    if (est.status !== "ok") throw new Error(est.reason);
    expect(resolveDsrEstimateDisplay(input, est.value)).toMatchObject({ kind: "amount", manwon: 40_082, text: "4억 82만원" });
  });
});

describe("2027년 상반기 — 스트레스 금리 공시 전", () => {
  it.each(NEXT_DAYS)("%s: 금리가 필요한 주담대는 보류하고 이전 금리를 쓰지 않는다", (asOf) => {
    holdNextHalf();
    expect(isStressRateEffective(asOf)).toBe(false);
    for (const region of ["metro", "local"] as const) {
      for (const [rateType, fixedMonths] of [["variable", undefined], ["hybrid", 59], ["periodic", 59], ["hybrid", 60], ["periodic", 107], ["hybrid", 108], ["periodic", 180], ["hybrid", 251]] as const) {
        const newLoan = { ...mortgage, region, rateType, fixedMonths };
        const rate = getEffectiveStressRate({ region, rateType, months: 360, fixedMonths, asOf });
        expect(rate.status, `${region} ${rateType} ${fixedMonths}`).toBe("unsupported");
        if (rate.status === "unsupported") {
          expect(rate.reason).toContain("2027년 상반기(2027-01-01~2027-06-30)");
          expect(rate.reason).toContain("이전 반기 금리로 대신 계산하지 않습니다");
        }
        expect(calcDsr({ ...base, newLoan, asOf }).status).toBe("unsupported");
        expect(estimatePrincipalFromDsr({ ...base, newLoan, asOf }).status).toBe("unsupported");
      }
    }
  });

  it.each(NEXT_DAYS)("%s: 금리와 상관없는 주담대는 계산한다", (asOf) => {
    holdNextHalf();
    for (const region of ["metro", "local"] as const) {
      for (const [rateType, fixedMonths] of [["fixed", undefined], ["hybrid", 252], ["periodic", 252], ["hybrid", 360]] as const) {
        const input = { ...base, newLoan: { ...mortgage, region, rateType, fixedMonths }, asOf };
        const out = calcDsr(input);
        if (out.status !== "ok") throw new Error(out.reason);
        expect(out.value.effectiveStressRate).toBe(0);
        expect(out.value.dsrStressed).toBeCloseTo(21.483688295945677, 9);
        const est = estimatePrincipalFromDsr(input);
        if (est.status !== "ok") throw new Error(est.reason);
        // 연 3,200만원 ÷ 12, 연 4%, 360개월 → 558,563,304.9원
        expect(resolveDsrEstimateDisplay(input, est.value)).toMatchObject({ manwon: 55_856 });
      }
    }
  });

  it("5년 미만이면 만기 대비 비중이 70% 이상이어도 변동형으로 보아 보류한다", () => {
    holdNextHalf();
    expect(getEffectiveStressRate({ region: "metro", rateType: "hybrid", months: 60, fixedMonths: 59, asOf: "2027-01-01" }).status).toBe("unsupported");
    expect(getEffectiveStressRate({ region: "metro", rateType: "hybrid", months: 60, fixedMonths: 60, asOf: "2027-01-01" })).toEqual({ status: "ok", value: 0 });
  });

  it("신용대출은 총잔액 1억원 경계에서 1원 단위로 갈린다", () => {
    holdNextHalf();
    const rate = (fixedTerm: "other" | "fixed3to5" | "fixed5plus", creditTotalWon: number) => {
      const out = getCreditEffectiveStressRate({ fixedTerm, creditTotalWon, asOf: "2027-01-01" });
      return out.status === "ok" ? out.value : "보류";
    };
    expect([99_999_999, 100_000_000, 100_000_001].map((w) => rate("other", w))).toEqual([0, 0, "보류"]);
    expect([99_999_999, 100_000_000, 100_000_001].map((w) => rate("fixed3to5", w))).toEqual([0, 0, "보류"]);
    expect([99_999_999, 100_000_000, 100_000_001].map((w) => rate("fixed5plus", w))).toEqual([0, 0, 0]);
  });

  it("주담대 때문에 총대출만 1억원을 넘으면 신용대출 스트레스 금리는 붙지 않는다", () => {
    holdNextHalf();
    const out = calcDsr({ ...base, existing: { ...none, otherAnnualDebt: 12_000_000 }, newLoan: credit, asOf: "2027-01-01" });
    if (out.status !== "ok") throw new Error(out.reason);
    expect(out.value.creditGatePassed).toBe(false);
    expect(out.value.dsrStressed).toBeCloseTo(46.25, 9); // (1,200만 + 2,000만 + 500만) ÷ 8,000만
  });

  it("보류해도 일반 DSR과 실제 금리 원리금은 돌려준다", () => {
    holdNextHalf();
    const out = calcDsr({ ...base, existing: { ...none, otherAnnualDebt: 8_000_000 }, newLoan: mortgage, asOf: "2027-01-01" });
    if (out.status !== "unsupported") throw new Error("보류해야 한다");
    expect(out.pending?.periodLabel).toBe("2027년 상반기");
    expect(out.pending?.normal?.dsr).toBeCloseTo(31.483688295945677, 9);
    expect(out.pending?.normal?.newAnnualDebt).toBeCloseTo(17_186_950.636756543, 4);
    expect(out.pending?.normal?.exceeded).toBe(false);
  });

  it("입력 오류나 원리금 미입력은 '공시 전 보류'로 표시하지 않는다", () => {
    holdNextHalf();
    for (const newLoan of [
      { ...mortgage, rateType: "hybrid" as const, fixedMonths: 0 },
      { ...credit, repaymentKind: "installment" as const, installmentAnnualDebt: 0 },
    ]) {
      const out = calcDsr({ ...base, newLoan, asOf: "2027-01-01" });
      expect(out.status).toBe("unsupported");
      expect(out.status === "unsupported" && out.pending).toBeFalsy();
    }
  });

  it("신용 추정액: 1억원 이하에서 끝나면 계산하고, 넘을 수 있으면 보류한다", () => {
    holdNextHalf();
    const run = (annualIncome: number, fixedTerm: NewCreditInput["fixedTerm"] = "other") => {
      const input = { ...base, annualIncome, newLoan: { ...credit, fixedTerm }, asOf: "2027-01-01" };
      const est = estimatePrincipalFromDsr(input);
      return est.status === "ok" ? resolveDsrEstimateDisplay(input, est.value) : est;
    };
    expect(run(50_000_000)).toMatchObject({ manwon: 8_000 }); // 2,000만 ÷ 0.25
    expect(run(62_500_000)).toMatchObject({ manwon: 10_000 }); // 정확히 1억원
    expect(run(62_502_500)).toMatchObject({ status: "unsupported", pending: { availableForNew: 25_001_000 } });
    expect(run(80_000_000, "fixed5plus")).toMatchObject({ manwon: 12_800 });
  });

  it("상품별 표 없이 금리만 채우면 계속 보류한다", () => {
    announceNextHalf(1.7, null);
    expect(calcDsr({ ...base, newLoan: mortgage, asOf: "2027-01-01" }).status).toBe("unsupported");
    expect(getCreditStressRatePct({ fixedTerm: "other", creditTotalWon: 200_000_000, asOf: "2027-01-01" })).toBeNull();
  });
});

describe("2027년 상반기 — 가상 공시값을 넣으면 데이터만으로 계산된다", () => {
  it.each(NEXT_DAYS)("%s: 가상 공시 1.7 가정", (asOf) => {
    announceNextHalf(1.7, VIRTUAL);
    const rate = (region: "metro" | "local", rateType: "variable" | "hybrid" | "periodic", fixedMonths?: number) =>
      getMortgageProductStressRatePct({ region, rateType, months: 360, fixedMonths, asOf });
    expect([rate("metro", "variable"), rate("local", "variable"), rate("local", "periodic", 60), rate("local", "periodic", 180)]).toEqual([3, 0.85, 0.26, 0.09]);
    expect((["other", "fixed3to5", "fixed5plus"] as const).map((fixedTerm) => getCreditStressRatePct({ fixedTerm, creditTotalWon: 100_000_001, asOf }))).toEqual([1.7, 1.02, 0]);
    expect(calcDsr({ ...base, newLoan: mortgage, asOf }).status).toBe("ok");
    expect(dsrPeriodLine(asOf)).toBe("적용 기준: 2027년 상반기 (2027-01-01~2027-06-30)");
  });

  it("2027-07-01 부터는 다시 막는다", () => {
    announceNextHalf(1.7, VIRTUAL);
    for (const newLoan of [mortgage, { ...mortgage, rateType: "fixed" as const }, credit]) {
      const out = calcDsr({ ...base, newLoan, asOf: "2027-07-01" });
      expect(out.status).toBe("unsupported");
      expect(out.status === "unsupported" && out.pending).toBeFalsy();
    }
  });
});

describe("1주택자 전세대출 이자 반영은 확인한 유효기간까지만", () => {
  it.each([["2026-12-31", "ok"], ["2027-02-28", "ok"], ["2027-03-01", "unsupported"]])("%s → %s", (asOf, status) => {
    const existing = { ...none, jeonse: { status: "oneHouseMetro" as const, annualInterest: 3_000_000 } };
    expect(calcDsr({ ...base, existing, newLoan: { ...mortgage, rateType: "fixed" }, asOf }).status).toBe(status);
    // 다른 전세 조건은 영향을 받지 않는다
    expect(calcDsr({ ...base, newLoan: { ...mortgage, rateType: "fixed" }, asOf }).status).toBe("ok");
  });
});

describe("한국시간 날짜 구독", () => {
  it.each([
    ["2026-12-31T14:59:59.999Z", "2026-12-31", 1],
    ["2026-12-31T15:00:00.000Z", "2027-01-01", 86_400_000],
    ["2026-12-31T15:00:01.000Z", "2027-01-01", 86_399_000],
    ["2027-06-30T14:59:59.000Z", "2027-06-30", 1_000],
    ["2027-06-30T15:00:00.000Z", "2027-07-01", 86_400_000],
  ])("%s → %s, 자정까지 %dms", (iso, date, ms) => {
    vi.useFakeTimers({ now: new Date(iso) });
    expect(todayKst()).toBe(date);
    expect(msUntilNextKstDay(Date.now())).toBe(ms);
  });

  function fakePage() {
    const listeners = new Map<string, Set<() => void>>();
    const target = {
      addEventListener: (n: string, f: () => void) => { listeners.set(n, (listeners.get(n) ?? new Set()).add(f)); },
      removeEventListener: (n: string, f: () => void) => { listeners.get(n)?.delete(f); },
    };
    const doc = { ...target, visibilityState: "visible" };
    vi.stubGlobal("window", target); vi.stubGlobal("document", doc);
    return { doc, fire: (n: string) => listeners.get(n)?.forEach((f) => f()), count: () => [...listeners.values()].reduce((a, s) => a + s.size, 0) };
  }

  it("자정이 되는 순간 알린다", () => {
    vi.useFakeTimers({ now: new Date("2026-12-31T14:59:50Z") });
    fakePage();
    const seen: string[] = [];
    const stop = subscribeKstDate(() => seen.push(todayKst()));
    vi.advanceTimersByTime(9_999);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual(["2027-01-01"]);
    stop();
  });

  it.each(["focus", "pageshow", "visibilitychange"])("타이머가 멈췄어도 %s 에서 다시 확인하고, 해제하면 남지 않는다", (event) => {
    vi.useFakeTimers({ now: new Date("2026-12-31T10:00:00Z") });
    const page = fakePage();
    const seen: string[] = [];
    const stop = subscribeKstDate(() => seen.push(todayKst()));
    vi.setSystemTime(new Date("2027-01-01T01:00:00Z")); // 절전: 타이머 없이 시간만 흐름
    page.fire(event);
    expect(seen).toEqual(["2027-01-01"]);
    stop();
    expect(page.count()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("열어 둔 화면이 새해를 넘길 때", () => {
  const browser = { location: { pathname: "/dsr-calculator", search: "", hash: "" }, history: { replaceState: () => {} }, addEventListener: () => {}, removeEventListener: () => {} };
  const query = (extra: Record<string, string>) => new URLSearchParams({ dsrJeonse: "1", income: "8000", existingDebt: "0", creditBalance: "0", creditLineLimit: "0", creditInstallmentBalance: "0", rate: "4", months: "360", amount: "30000", ...extra });
  function open(extra: Record<string, string>) {
    vi.useFakeTimers({ now: new Date("2026-12-31T14:59:59Z"), toFake: ["Date"] });
    vi.stubGlobal("window", browser);
    params.current = query(extra);
    const view = uiHarness(DsrCalc);
    const text = () => { view.html(); return view.html().replace(/<!--.*?-->/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); };
    return { text, field: (id: string) => String(view.nodes().find((n) => n.props.name === id)?.props.value) };
  }

  it("입력을 건드리지 않아도 이전 결과가 사라지고 보류로 바뀐다", () => {
    holdNextHalf();
    const page = open({});
    expect(page.text()).toContain("29.9%");
    expect(page.text()).toContain("적용 기준: 2026년 하반기");
    vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
    const after = page.text();
    expect(after).not.toContain("29.9%");
    expect(after).toContain("계산 보류");
    expect(after).toContain("21.5%");
    expect(after).toContain("2027년 상반기 기준으로 다시 확인했습니다");
    expect([page.field("income"), page.field("amount"), page.field("months")]).toEqual(["8,000", "30,000", "360"]);
  });

  it("추정 가능액도 남지 않고, 순수고정형은 그대로 계산된다", () => {
    holdNextHalf();
    const estimate = open({ dsrMode: "1" });
    expect(estimate.text()).toContain("4억 82만원");
    const fixed = open({ dsrRate: "1" });
    expect(fixed.text()).toContain("스트레스 금리 미적용");
    vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
    params.current = query({ dsrMode: "1" });
    expect(estimate.text()).not.toContain("4억 82만원");
    expect(estimate.text()).toContain("연간 상환여력");
    params.current = query({ dsrRate: "1" });
    expect(fixed.text()).toContain("스트레스 금리 미적용");
    expect(fixed.text()).not.toContain("계산 보류");
  });

  it("기존 부채만으로 목표에 닿으면 보류가 아니라 추정액 없음으로 보인다", () => {
    holdNextHalf();
    const page = open({ dsrMode: "1", existingDebt: "3200" });
    vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
    expect(page.text()).toContain("추정 가능액이 없습니다");
    expect(page.text()).not.toContain("반영 전이라 보류했습니다");
  });

  it("2027-07-01 에는 등록된 기준이 없다고 알린다", () => {
    const page = open({ dsrRate: "1" });
    vi.setSystemTime(new Date("2027-06-30T15:00:00Z"));
    expect(page.text()).toContain("이 조건은 계산하지 않습니다");
    expect(page.text()).toContain("아직 등록되지 않았습니다");
    expect(page.text()).not.toContain("21.5%");
  });
});

it("2027년 상반기에 2026년 하반기 금리를 옮겨 적지 않았다", () => {
  // 공시를 확인하기 전에는 null 이어야 한다. 채울 때는 검증일과 출처를 함께 갱신한다.
  if (DSR_PERIOD_2027_H1.rate.currentPct === null) {
    expect(DSR_PERIOD_2027_H1.productTable).toBeNull();
  } else {
    expect(DSR_POLICY_META.verifiedAt > "2026-12-24", "공시 반영 시 verifiedAt 갱신").toBe(true);
    expect(DSR_PERIOD_2027_H1.productTable).not.toBe(DSR_PERIOD_2026_H2.productTable);
  }
});
