// 취득세·실투자금 결과 화면의 금액 표시 — 줄바꿈 위치와 '약' 표기.
// 실제 줄바꿈 좌표는 브라우저에서 재고, 여기서는 화면에 나가는 글자와 줄바꿈 위치만 고정한다.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uiHarness } from "./uiHarness.test-support";
import { formatKRW } from "./loan";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, usePathname: () => "/" }));

import WonAmount from "@/components/calculator/WonAmount";
import AcquisitionTaxCalc from "@/components/calculator/AcquisitionTaxCalc";
import InitialCostCalc from "@/components/calculator/InitialCostCalc";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    location: { pathname: "/", search: "", hash: "" },
    history: { replaceState: vi.fn() },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

const amountHtml = (won: number) => renderToStaticMarkup(createElement(WonAmount, { won }));
const plain = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ");

describe("WonAmount", () => {
  it("화면 글자와 낭독 글자는 formatKRW 와 항상 같다(보이지 않는 문자도 없다)", () => {
    for (const won of [0, 100, 2_920_000, 15_016_100, 999_999_999, -51_771_900])
      expect(plain(amountHtml(won))).toBe(formatKRW(won));
    for (const won of [1_000_000_000, 134_000_000_000, 13_400_000_000_000, 1_206_964_700_135_160]) {
      const [, spoken, shown] = amountHtml(won).match(/^<span class="sr-only select-none">([^<]*)<\/span><span aria-hidden="true"[^>]*>(.*)<\/span>$/)!;
      expect(spoken).toBe(formatKRW(won));
      expect(plain(shown)).toBe(formatKRW(won));
    }
  });

  it("10억원 미만에는 줄바꿈 위치를 넣지 않고 한 덩어리 글자로 둔다", () => {
    for (const won of [15_016_100, 999_999_999]) {
      expect(amountHtml(won)).not.toContain("<wbr");
      expect(amountHtml(won)).not.toContain("aria-hidden");
    }
  });

  it("큰 금액의 줄바꿈 위치는 쉼표 뒤뿐이고, '원'은 마지막 세 자리에 붙어 있다", () => {
    expect(amountHtml(13_400_000_000_000)).toContain(">13,<wbr/>400,<wbr/>000,<wbr/>000,<wbr/>000원</span>");
  });
});

type View = ReturnType<typeof uiHarness>;
function type(view: View, values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) {
    const node = view.nodes().find((n) => n.props.name === key);
    expect(node, key).toBeDefined();
    (node!.props.onChange as (v: string) => void)(value);
  }
}

describe("실투자금 — 총 부대비용 '약' 표기", () => {
  function open(price: string, loan = "30000") {
    const view = uiHarness(InitialCostCalc);
    const reg = view
      .nodes()
      .find((n) => (n.props.options as { value: string }[] | undefined)?.some?.((o) => o.value === "excluded"));
    expect(reg).toBeDefined();
    (reg!.props.onChange as (v: string) => void)("excluded");
    type(view, { price, loan, deposit: "0", other: "0" });
    const card = view.nodes().find((n) => n.props.label === "총 부대비용");
    const note = view.nodes().find((n) => n.type === "p" && plain(renderToStaticMarkup(n as never)).includes("취득 부대비용"));
    const link = view.nodes().find((n) => typeof n.props.href === "string" && plain(renderToStaticMarkup(createElement("i", null, n.props.children as never))).includes("임대수익률"));
    return { card: card?.props.value, note: plain(renderToStaticMarkup(note as never)), href: link?.props.href as string, html: plain(view.html()) };
  }

  it("반올림한 금액에는 카드와 안내문 모두 '약'이 붙고, 넘기는 주소는 '약' 없이 그대로다", () => {
    const { card, note, href, html } = open("73000");
    expect(card).toBe("약 1823만");
    expect(note).toContain("취득 부대비용 약 1823만도 함께");
    expect(html).toContain("= 총 부대비용18,228,100원"); // 내역은 정확한 금액이라 '약'이 없다
    expect(html).not.toContain("약 약");
    expect(href).toBe("/real-estate/property-yield-calculator?purchasePrice=73000&loanAmount=30000&deposit=0&extraCost=1823");
  });

  it("줄여 써도 정확하면 붙지 않는다", () => {
    const { card, note } = open("60000");
    expect(card).toBe("924만");
    expect(note).toContain("취득 부대비용 924만도 함께");
  });
});

describe("취득세 — 카드와 요약의 금액", () => {
  it("7억 3천만원 결과 글자는 그대로다", () => {
    const view = uiHarness(AcquisitionTaxCalc);
    type(view, { price: "73000" });
    const html = plain(view.html());
    for (const s of ["총 납부 세금15,016,100원취득가액의 2.06%", "취득세13,651,000원세율 1.87%", "농어촌특별세0원0%", "지방교육세1,365,100원0.187%", "합계15,016,100원"])
      expect(html).toContain(s);
  });

  it("100조원도 줄이거나 생략하지 않는다", () => {
    const view = uiHarness(AcquisitionTaxCalc);
    type(view, { price: "10000000000" });
    expect(plain(view.html())).toContain("총 납부 세금3,300,000,000,000원");
  });
});
