// 취득세·실투자금 계산기의 입력 상한(100조원)과 오류 뒤 복구 — 계산 함수와 화면을 직접 돌려 확인한다.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uiHarness } from "./uiHarness.test-support";
import { calcAcquisitionTax } from "./realEstate";
import { calcInitialCost, type InitialCostInput } from "./initialCost";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, usePathname: () => "/" }));

import AcquisitionTaxCalc from "@/components/calculator/AcquisitionTaxCalc";
import InitialCostCalc from "@/components/calculator/InitialCostCalc";
import AcquisitionPage from "@/app/real-estate/acquisition-tax-calculator/page";
import InitialCostPage from "@/app/real-estate/initial-cost-calculator/page";
import { HOUSING_PAGE_LAYOUT } from "@/components/calculator/zoomLayout";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { location: { pathname: "/", search: "", hash: "" }, history: { replaceState: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  for (const key of [...params.keys()]) params.delete(key);
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

const MAX_WON = 100_000_000_000_000;
const heavy = { ownership: "fourth_plus" as const, isAdjustedArea: false, isOver85: true };
const cost = (over: Partial<InitialCostInput> = {}): InitialCostInput => ({
  housePriceWon: 730_000_000,
  acquisition: { ownership: "first", isAdjustedArea: false, isOver85: false },
  brokerage: { kind: "auto", includeVat: true },
  registrationCost: { kind: "excluded" },
  otherCostWon: 0,
  loanWon: 0,
  rentDepositWon: 0,
  ...over,
});

describe("계산 함수", () => {
  it.each([10_000_000_001, 900_719_925_474, Number("90071992547409930000"), 1e100, -1, 0.00005, NaN, Infinity, -Infinity])(
    "취득가액 %s만원은 거부한다",
    (priceMan) => {
      expect(() => calcAcquisitionTax({ priceMan, ...heavy })).toThrow(RangeError);
      expect(calcInitialCost(cost({ housePriceWon: priceMan * 10_000 })).status).toBe("invalid");
    },
  );

  it("시가표준액도 같은 범위로 거부한다", () => {
    const base = { priceMan: 73_000, ownership: "second" as const, isAdjustedArea: true, isOver85: false, isMetroArea: false };
    for (const officialPriceWon of [MAX_WON + 1, -1, NaN]) expect(() => calcAcquisitionTax({ ...base, officialPriceWon })).toThrow(RangeError);
    for (const officialPriceMan of [10_000_000_001, -1, NaN]) expect(() => calcAcquisitionTax({ ...base, officialPriceMan })).toThrow(RangeError);
  });

  it("실투자금의 모든 금액을 하나씩 거부하고 이유를 알려 준다", () => {
    const cases: [string, (won: number) => Partial<InitialCostInput>][] = [
      ["매매가는", (won) => ({ housePriceWon: won })],
      ["주택 시가표준액은", (won) => ({ acquisition: { ownership: "second", isAdjustedArea: true, isOver85: false, isMetroArea: false, officialPriceWon: won } })],
      ["중개보수는", (won) => ({ brokerage: { kind: "amount", amountWon: won, includeVat: true } })],
      ["등기·법무 비용은", (won) => ({ registrationCost: { kind: "amount", amountWon: won } })],
      ["기타 비용은", (won) => ({ otherCostWon: won })],
      ["대출금은", (won) => ({ loanWon: won })],
      ["승계 임대보증금은", (won) => ({ rentDepositWon: won })],
    ];
    for (const [name, over] of cases) {
      expect(calcInitialCost(cost(over(MAX_WON + 1)))).toEqual({ status: "invalid", reason: `${name} 100조원 이하로 입력해주세요` });
      for (const won of [-1, 0.5, NaN, Infinity]) expect(calcInitialCost(cost(over(won)))).toEqual({ status: "invalid", reason: `${name} 0원 이상의 정수여야 합니다` });
      expect(calcInitialCost(cost(over(MAX_WON))).status, name).toBe("ok");
    }
  });

  it("모든 금액이 동시에 최댓값이어도 정수 연산과 1원까지 같고 안전한 정수 범위 안이다", () => {
    const r = calcInitialCost(
      cost({
        housePriceWon: MAX_WON,
        acquisition: heavy,
        brokerage: { kind: "amount", amountWon: MAX_WON, includeVat: true },
        registrationCost: { kind: "amount", amountWon: MAX_WON },
        otherCostWon: MAX_WON,
        loanWon: MAX_WON,
        rentDepositWon: MAX_WON,
      }),
    );
    if (r.status !== "ok") throw new Error(r.status);
    const M = BigInt(MAX_WON);
    const tax = (M * BigInt(134)) / BigInt(1000);
    const extra = tax + M + M / BigInt(10) + M + M;
    expect(BigInt(r.result.acquisitionTaxWon)).toBe(tax);
    expect(BigInt(r.result.totalExtraCostWon)).toBe(extra);
    expect(BigInt(r.result.totalRequiredWon)).toBe(M + extra);
    expect(BigInt(r.result.equityWon)).toBe(extra - M);
    expect(r.result.totalRequiredWon * 20).toBeLessThan(Number.MAX_SAFE_INTEGER);
  });

  it("매매가 0원은 기존처럼 입력이 필요하다고 답한다", () => {
    expect(calcInitialCost(cost({ housePriceWon: 0 }))).toEqual({ status: "needsInput", missing: ["housePrice"] });
  });
});

type View = ReturnType<typeof uiHarness>;
const html = (view: View) => renderToStaticMarkup(view.nodes()[0] as never).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const field = (view: View, key: string) => view.nodes().find((n) => n.props.name === key)!;
const type = (view: View, key: string, value: string) => (field(view, key).props.onChange as (v: string) => void)(value);
const choose = (view: View, value: string) => {
  const group = view.nodes().find((n) => (n.props.options as { value: string }[] | undefined)?.some?.((o) => o.value === value));
  (group!.props.onChange as (v: string) => void)(value);
};
const openCost = () => {
  const view = uiHarness(InitialCostCalc);
  choose(view, "excluded");
  return view;
};
const fillCost = (view: View) => {
  for (const [k, v] of Object.entries({ price: "73000", other: "0", loan: "30000", deposit: "0" })) type(view, k, v);
};
const yieldLink = (view: View) => view.nodes().find((n) => typeof n.props.href === "string" && n.props.href.includes("property-yield"));

const BAD = ["10000000001", "900719925474", "90071992547409930000", "9".repeat(120), "-5000", "NaN", "Infinity"];

describe("취득세 화면", () => {
  it.each(BAD)("정상 → %s → 정상: 오류 동안 결과가 없고, 고치면 돌아온다", (bad) => {
    const view = uiHarness(AcquisitionTaxCalc);
    type(view, "price", "73000");
    expect(html(view)).toContain("15,016,100원");
    type(view, "price", bad);
    expect(field(view, "price").props.error).toMatch(/100조원 이하로|숫자만/);
    expect(html(view)).not.toContain("총 납부 세금");
    type(view, "price", "10000000000");
    expect(field(view, "price").props.error).toBe("");
    expect(html(view)).toContain("3,300,000,000,000원");
  });

  it.each(BAD)("주소 ?price=%s: 첫 화면부터 결과 없이 원문과 오류를 보여 준다", (bad) => {
    params.set("price", bad);
    const view = uiHarness(AcquisitionTaxCalc);
    expect(html(view)).not.toContain("총 납부 세금");
    expect(String(field(view, "price").props.value).replace(/,/g, "")).toBe(bad);
    expect(field(view, "price").props.error).toMatch(/100조원 이하로|숫자만/);
  });
});

describe("실투자금 화면", () => {
  it.each(["price", "other", "loan", "deposit"])("%s 가 상한을 넘으면 결과와 연결 링크를 숨기고, 고치면 되살린다", (key) => {
    const view = openCost();
    fillCost(view);
    const before = html(view);
    expect(yieldLink(view)).toBeDefined();
    for (const bad of BAD) {
      type(view, key, bad);
      expect(field(view, key).props.error, bad).toMatch(/100조원 이하로|숫자만/);
      expect(view.props("ResultCard"), bad).toBeUndefined();
      expect(yieldLink(view), bad).toBeUndefined();
    }
    fillCost(view);
    expect(html(view)).toBe(before);
    expect(yieldLink(view)).toBeDefined();
  });

  it("직접 입력하는 중개보수·등기비용도 같은 상한을 쓰고, 안 쓰는 칸의 오류는 결과를 막지 않는다", () => {
    const view = openCost();
    fillCost(view);
    const brokerage = view.nodes().find((n) => n.props.label === "중개보수" && "options" in n.props)!;
    (brokerage.props.onChange as (v: string) => void)("amount");
    type(view, "brokerageManual", "10000000001");
    expect(field(view, "brokerageManual").props.error).toBe("중개보수는 100조원 이하로 입력해주세요");
    expect(view.props("ResultCard")).toBeUndefined();
    (brokerage.props.onChange as (v: string) => void)("auto");
    expect(view.props("ResultCard")).toBeDefined();
  });

  it("시가표준액에 오류를 남기고 1주택으로 바꾸면, 사라진 칸 때문에 결과가 막히지 않는다", () => {
    const view = openCost();
    fillCost(view);
    choose(view, "second");
    choose(view, "non");
    type(view, "officialPrice", "10000000001");
    expect(field(view, "officialPrice").props.error).toBe("주택 시가표준액은 100조원 이하로 입력해주세요");
    expect(view.props("ResultCard")).toBeUndefined();
    choose(view, "first");
    expect(field(view, "officialPrice")).toBeUndefined();
    expect(html(view)).toContain("15,016,100원");
  });

  it("다른 계산기가 주소로 넘긴 초과 금액은 첫 화면부터 계산하지 않는다", () => {
    for (const [k, v] of Object.entries({ price: "20000000000", loan: "14000000000", other: "0", deposit: "0" })) params.set(k, v);
    const view = openCost();
    expect(field(view, "price").props.error).toBe("매매가는 100조원 이하로 입력해주세요");
    expect(field(view, "loan").props.error).toBe("대출금은 100조원 이하로 입력해주세요");
    expect(view.props("ResultCard")).toBeUndefined();
  });

  it("0원이 유효한 칸은 그대로 0원으로 계산한다", () => {
    const view = openCost();
    fillCost(view);
    type(view, "loan", "0");
    expect(html(view)).toContain("약 7.5억");
  });
});

describe("글자 확대 배치", () => {
  it("일반 금액도 넘칠 때 쉼표에서 줄바꿈할 수 있는 금액 표시를 쓴다", () => {
    const view = uiHarness(AcquisitionTaxCalc);
    type(view, "price", "73000");
    const amounts = view.nodes().filter((n) => typeof n.type === "function" && n.type.name === "WonAmount").map((n) => n.props.won);
    expect(amounts).toEqual([15_016_100, 13_651_000, 1_365_100, 13_651_000, 0, 1_365_100, 15_016_100]);
  });

  it("두 페이지가 같은 전용 배치로 감싸져 있다", () => {
    for (const page of [AcquisitionPage(), InitialCostPage()]) expect(page.props.className).toBe(HOUSING_PAGE_LAYOUT);
  });
});
