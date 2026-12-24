import { afterEach, describe, expect, it, vi } from "vitest";
import { calcAcquisitionTax, type AcquisitionTaxInput } from "@/lib/realEstate";
import { calcInitialCost } from "@/lib/initialCost";
import { ACQUISITION_TAX_POLICY_META } from "@/lib/policy/acquisitionTax";
import AcquisitionTaxCalc from "@/components/calculator/AcquisitionTaxCalc";
import InitialCostCalc from "@/components/calculator/InitialCostCalc";
import { uiHarness, visibleCopy } from "./uiHarness.test-support";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

const base: AcquisitionTaxInput = {
  priceMan: 50_000,
  ownership: "first",
  isAdjustedArea: false,
  isOver85: false,
};
const note = (input: Partial<AcquisitionTaxInput>) =>
  calcAcquisitionTax({ ...base, ...input }).notes.join(" ");

function stubWindow() {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    location: { pathname: "/", search: "", hash: "" },
    history: { replaceState: vi.fn() },
  });
}
const text = (view: { html(): string }) => visibleCopy(view.html()).replace(/\s+/g, " ");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("생애최초 감면 뒤 지방교육세 — 계산은 그대로, 확인되지 않은 부분은 함께 알린다", () => {
  it("5억원·200만원 한도: 330만원을 유지하고 지방교육세를 줄이지 않을 때의 350만원을 안내한다", () => {
    const r = calcAcquisitionTax({ ...base, firstHomeReduction: "standard" });
    expect([r.acquisitionTax, r.localEduTax, r.totalTax]).toEqual([3_000_000, 300_000, 3_300_000]);
    expect(r.notes.join(" ")).toContain("세금 합계가 3,500,000원입니다");
  });

  it("7억원·300만원 한도: 11,690,000 − 3,000,000 + 1,169,000 = 9,859,000원을 안내한다", () => {
    expect(note({ priceMan: 70_000, firstHomeReduction: "expanded" })).toContain("9,859,000원");
  });

  it("근거를 확인하지 못했다고만 적고, 법에 규정이 없다고 단정하지 않는다", () => {
    const text = note({ firstHomeReduction: "standard" });
    expect(text).toContain("취득세 감면 비율만큼 줄여 계산했습니다");
    expect(text).toContain("직접적인 공식 근거는 확인하지 못했습니다");
    expect(text).not.toMatch(/법에 (따로 )?없|규정이 없|정하지 않/);
  });

  it("전액 면제·감면 미적용·12억원 초과에서는 안내하지 않는다", () => {
    for (const input of [
      { priceMan: 20_000, firstHomeReduction: "standard" as const },
      {},
      { priceMan: 130_000, firstHomeReduction: "standard" as const },
    ])
      expect(note(input)).not.toContain("지방교육세를 줄이지 않고");
  });

  it("실투자금 계산기도 같은 취득세와 같은 안내를 쓴다", () => {
    const acquisition = { ...base, firstHomeReduction: "standard" as const };
    const outcome = calcInitialCost({
      housePriceWon: 500_000_000,
      acquisition,
      brokerage: { kind: "amount", amountWon: 0, includeVat: false },
      registrationCost: { kind: "excluded" },
      otherCostWon: 0,
      loanWon: 0,
      rentDepositWon: 0,
    });
    if (outcome.status !== "ok") throw new Error(outcome.status);
    const direct = calcAcquisitionTax(acquisition);
    expect(outcome.result.acquisitionTaxWon).toBe(direct.totalTax);
    expect(outcome.result.notes).toEqual(expect.arrayContaining(direct.notes));
  });
});

describe("화면 안내", () => {
  it("취득세 계산기는 수도권 저가주택과 끝수 처리의 한계를 알린다", () => {
    stubWindow();
    const view = uiHarness(AcquisitionTaxCalc);
    const price = view.nodes().find((n) => n.props.name === "price");
    (price!.props.onChange as (v: string) => void)("50000");
    const shown = text(view);
    expect(shown).toContain("10원 미만 끝수를 버리므로 (지방세기본법 제59조)");
    expect(shown).toContain("고급주택 중과와 출산·양육·미분양·인구감소지역 감면도 반영하지 않습니다");
    expect(shown).not.toContain("수도권은 시가표준액 1억원 이하");
    const second = view.nodes().find((n) => n.props.value === "second" && n.props.name === "ownership");
    (second!.props.onChange as () => void)();
    expect(text(view)).toContain("수도권은 시가표준액 1억원 이하 주택이 중과에서 제외되지만");
  });

  it("실투자금 계산기는 수도권을 고르면 같은 한계를 알린다", () => {
    stubWindow();
    const view = uiHarness(InitialCostCalc);
    const toggle = (value: string) =>
      view.nodes().find((n) => (n.props.options as { value: string }[] | undefined)?.some((o) => o.value === value))!;
    (toggle("second").props.onChange as (v: string) => void)("second");
    expect(text(view)).not.toContain("수도권은 시가표준액 1억원 이하");
    (toggle("metro").props.onChange as (v: string) => void)("metro");
    expect(text(view)).toContain("수도권은 시가표준액 1억원 이하 주택이 중과에서 제외되지만");
  });
});

it("개정안 공포가 확인되기 전에는 취득세 정책 검토 기한을 2026-12-31 뒤로 늦추지 않는다", () => {
  const meta = ACQUISITION_TAX_POLICY_META;
  expect(meta.verifiedAt >= "2026-12-25").toBe(true);
  // 공포를 확인해 verifiedAt 을 갱신하면 이 조건은 자연히 풀린다.
  if (meta.verifiedAt <= "2026-12-31") expect(meta.reviewBy! <= "2026-12-31").toBe(true);
});
