// 예시 카드의 금액 잘림과 본문 가로 넘침 — 실제 좌표는 브라우저에서 재고,
// 여기서는 그 결과를 만드는 구조가 되돌아가지 않게 고정한다.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as layout from "@/components/calculator/zoomLayout";
import CalcShell from "@/components/calculator/CalcShell";
import ResultCard from "@/components/calculator/ResultCard";
import SavingBanner from "@/components/calculator/SavingBanner";
import BlogContent from "@/components/blog/BlogContent";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, usePathname: () => "/" }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { location: { pathname: "/", search: "", hash: "" }, history: { replaceState: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

const L = layout as unknown as Record<string, string>;
const decode = (html: string) => html.replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const text = (html: string) => decode(html.replace(/<[^>]*>/g, ""));
const amountModule = "../components/calculator/keepAmounts.tsx";
const nowrapped = (html: string) => [...html.matchAll(/<span class="whitespace-nowrap">([^<]*)<\/span>/g)].map((m) => m[1]);
const nowrap = (node: ReactNode) => nowrapped(renderToStaticMarkup(createElement("p", null, node)));

/** 계산기 페이지 전부 (CalcShell 을 쓰는 page.tsx) */
const calculatorPages = (readdirSync("src/app", { recursive: true }) as string[])
  .filter((f) => f.endsWith("page.tsx") && readFileSync(`src/app/${f}`, "utf8").includes("<CalcShell"))
  .sort();

/** 해설 표의 금액이 숫자와 단위 사이에서 갈라지던 페이지 */
const AMOUNT_TABLES = ["finance/exchange", "jeonse-loan-calculator", "loan-interest-calculator", "prepayment-calculator", "real-estate/initial-cost-calculator"].map((p) => `${p}/page.tsx`);

const shell = decode(
  renderToStaticMarkup(
    createElement(CalcShell, {
      title: "시험", description: "시험", calculator: null, guide: null, relatedLinks: [],
      examples: [{
        title: "연봉 5,000만원", desc: "신규 30,000만원, 360개월",
        inputs: [{ label: "금리·기간", value: "연 4.5% · 360개월" }, { label: "조건", value: "수도권·변동형" }],
        results: [{ label: "대출 가능액", value: "400,000,000원", highlight: true }, { label: "판단", value: "확인 필요" }],
        note: "한도 15,000만원 기준",
      }],
    } as unknown as Parameters<typeof CalcShell>[0]),
  ),
);

describe("예시 카드", () => {
  it("숫자가 든 줄만 금액 배치를 쓰고, 문장뿐인 줄은 원래 배치를 쓴다", () => {
    const rows = [...shell.matchAll(/<div class="([^"]*justify-between[^"]*)"[^>]*>(.*?)<\/div>/g)].map((m) => [text(m[2]), /(^| )item( |$)/.test(m[1])]).filter(([t]) => t);
    expect(rows).toEqual([
      ["금리·기간연 4.5% · 360개월", true], ["조건수도권·변동형", false],
      ["대출 가능액400,000,000원", true], ["판단확인 필요", false],
    ]);
  });

  it("좁으면 이름 줄바꿈 → 금액 아래 줄 → 1열 순서로 바뀌고 금액은 낱말 단위로만 접힌다", () => {
    for (const rule of [
      "[&_.item]:flex-wrap", "[&_.item>:first-child]:break-keep",
      "[&_.item>.tabular-nums]:ml-auto", "[&_.item>.tabular-nums]:break-keep",
      "[&_.inputs]:grid-cols-[repeat(auto-fill,minmax(min(100%,6.5rem),1fr))]",
      "md:[&_.examples]:grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]",
    ]) expect(shell, rule).toContain(rule);
  });

  it("제목·설명·안내문의 금액과 기간은 한 덩어리로 묶인다", () => {
    for (const amount of ["5,000만원", "30,000만원", "360개월", "15,000만원"])
      expect(shell, amount).toContain(`<span class="whitespace-nowrap">${amount}</span>`);
  });

  it("넘치는 글자를 생략 표시나 작은 글자로 감추지 않는다", () => {
    const rules = Object.values(L).filter((v) => typeof v === "string").join(" ");
    expect(L.EXAMPLES_LAYOUT).toBeDefined();
    expect(rules).not.toMatch(/truncate|text-ellipsis|line-clamp|overflow-hidden|overflow-x-hidden|:text-(xs|sm|\[)/);
  });
});

describe("금액 묶기", () => {
  it("글자는 그대로 두고 숫자와 단위만 묶는다", async () => {
    expect(existsSync("src/components/calculator/keepAmounts.tsx")).toBe(true);
    const { keepAmounts, keepLabel } = await import(/* @vite-ignore */ amountModule);
    const cases: [string, string[]][] = [
      ["한도 15,000만원, 연 4.5%·360개월", ["15,000만원", "4.5%", "360개월"]],
      ["85㎡ 초과 주택", ["85㎡"]],
      ["적금의 1.85배", ["1.85배"]],
      ["월 -163,814원, +0.5%p", ["-163,814원", "+0.5%p"]],
      ["12월 9일(수)부터 2026-12-31까지 3번", []],
      ["숫자 없는 문장", []],
    ];
    for (const [input, kept] of cases) {
      expect(nowrap(keepAmounts(input))).toEqual(kept);
      expect(text(renderToStaticMarkup(createElement("p", null, keepAmounts(input))))).toBe(input);
    }
    expect(nowrap(keepLabel("금리·기간"))).toEqual(["금리·기간"]);
    expect(nowrap(keepLabel("− 방공제"))).toEqual(["− 방공제"]);
    expect(nowrap(keepLabel("CMA 예상수익률"))).toEqual([]);
  });
});

describe("계산 결과", () => {
  it("결과 카드 줄은 금액 폭에 맞춰 내려가고 금액은 낱말 단위로만 접힌다", () => {
    for (const rule of [
      "[&_.grid:has(>.result-card)]:flex-wrap", "[&_.grid>.result-card]:min-w-fit",
      "[&_.grid>.result-card_.text-2xl]:break-keep", "[&_.justify-between>:is(span,dd).tabular-nums]:break-keep",
    ]) expect(shell, rule).toContain(rule);
  });
});

describe("결과 표", () => {
  it.each(["SimpleVsCompoundCalc", "RateSimulatorCalc", "FixedVariableCalc", "CompoundSavingsCalc"])("%s 의 비교표는 금액을 가르지 않고 표만 가로로 스크롤된다", (name) => {
    const source = readFileSync(`src/components/calculator/${name}.tsx`, "utf8");
    expect(source).toMatch(/className=\{(AMOUNT_TABLE|`\$\{AMOUNT_TABLE\} )/);
    expect(source).not.toContain('className="overflow-x-auto');
    expect(L.AMOUNT_TABLE).toBe("overflow-x-auto [&_:is(td,th)]:break-keep");
  });
});

describe("결과 카드의 큰 금액", () => {
  it("원 단위 금액은 쉼표 뒤에서만 접히는 WonAmount 로, 나머지는 글자 그대로 보인다", () => {
    const card = (value: string) => renderToStaticMarkup(createElement(ResultCard, { label: "값", value }));
    for (const value of ["120,000,000원", "-45,500,000원", "0원"]) {
      expect(card(value), value).toContain(`<span class="break-keep [overflow-wrap:anywhere]">${value}</span>`);
      expect(text(card(value))).toBe(`값${value}`);
    }
    expect(card("1,375,775원 → 1,211,961원").match(/<span class="break-keep \[overflow-wrap:anywhere\]">[\d,]+원<\/span>/g)).toHaveLength(2);
    expect(text(card("1,375,775원 → 1,211,961원"))).toBe("값1,375,775원 → 1,211,961원");
    for (const value of ["2.4억", "4.00%", "—"]) {
      expect(card(value), value).not.toContain("<span");
      expect(text(card(value))).toBe(`값${value}`);
    }
    const sub = renderToStaticMarkup(createElement(ResultCard, { label: "값", value: "—", sub: "총 납입 600만 + 세후이자 109,980원" }));
    expect(nowrapped(sub)).toEqual(["600만", "109,980원"]);
    expect(nowrapped(renderToStaticMarkup(createElement(SavingBanner, { message: "약 236만 절약됩니다." })))).toEqual(["236만"]);
    expect(card("1,000,000,000원")).toContain("1,<wbr/>000,<wbr/>000,<wbr/>000원");
  });
});

describe("공개 페이지", () => {
  it("계산기 32개가 모두 공용 예시 카드와 결과 배치를 쓴다", async () => {
    expect(calculatorPages).toHaveLength(32);
    for (const file of calculatorPages) {
      const path = `../app/${file}`;
      const { default: Page } = await import(/* @vite-ignore */ path);
      const html = decode(renderToStaticMarkup(createElement(Page)));
      expect(html, file).toContain('class="examples ');
      expect(html, file).toContain("[&_.item]:flex-wrap");
      expect(html, file).toContain("[&_.grid:has(>.result-card)]:flex-wrap");
      // 금액이 갈라지던 표 — 표만 가로로 스크롤되고 칸 안의 낱말과 금액은 가르지 않는다
      if (AMOUNT_TABLES.includes(file)) expect(html, file).toContain("overflow-x-auto [&_:is(td,th)]:break-keep");
    }
  }, 60_000);

  it("소개·문의·면책 페이지의 상자는 확대할 때 여백부터 양보하고 긴 낱말은 안에서 접는다", async () => {
    for (const page of ["about", "contact", "disclaimer"]) {
      const { default: Page } = await import(`../app/${page}/page.tsx`);
      const html = decode(renderToStaticMarkup(createElement(Page)));
      expect(html, page).toContain("max-sm:px-[max(min(8px,2.5vw),min(1rem,calc(10vw_-_1rem)))]");
      expect(html, page).toMatch(/p-8[^"]*break-words/);
    }
  });

  it("블로그 표는 표만 가로로 스크롤되고 칸 안의 금액·면적을 묶는다", () => {
    const blocks = [{ type: "table", headers: ["구분", "면적"], rows: [["농어촌특별세", "전용면적 85㎡ 초과"], ["공제", "**1,000만원** 한도"]] }];
    const html = decode(renderToStaticMarkup(createElement(BlogContent, { content: blocks } as unknown as Parameters<typeof BlogContent>[0])));
    expect(html).toContain("overflow-x-auto [&_:is(td,th)]:break-keep");
    expect(html).toContain('<span class="whitespace-nowrap">85㎡</span>');
    expect(html).toContain('<span class="whitespace-nowrap">1,000만원</span>');
  });
});
