// 글자·화면 확대 때의 표시 — 상단 메뉴 전환, DSR 입력칸, 취득세 선택지, 초고액 실투자금.
// 실제 좌표와 줄바꿈은 브라우저에서 재고, 여기서는 그 결과를 만드는 구조가 되돌아가지 않게 고정한다.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uiHarness } from "./uiHarness.test-support";
import { formatUnitApprox } from "./unitApprox";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, usePathname: () => "/dsr-calculator" }));

import { Header } from "@/components/layout/Header";
import AcquisitionTaxCalc from "@/components/calculator/AcquisitionTaxCalc";
import DsrCalc from "@/components/calculator/DsrCalc";
import InitialCostCalc from "@/components/calculator/InitialCostCalc";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { location: { pathname: "/", search: "", hash: "" }, history: { replaceState: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

type View = ReturnType<typeof uiHarness>;
const classOf = (node: { props: Record<string, unknown> }) => String(node.props.className ?? "");
const text = (node: unknown) => renderToStaticMarkup(node as never).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const byName = (view: View, name: string) => view.nodes().find((n) => n.props.name === name)!;
const type = (view: View, values: Record<string, string>) => {
  for (const [name, value] of Object.entries(values)) (byName(view, name).props.onChange as (v: string) => void)(value);
};
const choose = (view: View, value: string) => {
  const group = view.nodes().find((n) => (n.props.options as { value: string }[] | undefined)?.some?.((o) => o.value === value))!;
  (group.props.onChange as (v: string) => void)(value);
};

describe("상단 메뉴", () => {
  const view = () => uiHarness(Header);
  const desktop = (v: View) => v.nodes().find((n) => n.props["aria-label"] === "주 메뉴")!;
  const toggle = (v: View) => v.nodes().find((n) => n.props["aria-controls"] === "mobile-navigation")!;
  const FITS = "lg:[@container_(min-width:54rem)]:";

  it("가로 메뉴는 화면 폭뿐 아니라 글자 크기(rem)로 잰 헤더 폭이 넉넉할 때만 펼친다", () => {
    const v = view();
    expect(v.nodes().find((n) => n.type === "header")).toSatisfy((n) => classOf(n).includes("[container-type:inline-size]"));
    expect(classOf(desktop(v)).split(" ")).toEqual(expect.arrayContaining(["hidden", `${FITS}flex`]));
    expect(classOf(desktop(v)).split(" ")).not.toContain("lg:flex");
  });

  it("메뉴 버튼과 접이식 메뉴는 가로 메뉴와 정확히 반대 조건으로 숨는다", () => {
    const v = view();
    expect(classOf(toggle(v)).split(" ")).toContain(`${FITS}hidden`);
    (toggle(v).props.onClick as () => void)();
    const mobile = v.nodes().find((n) => n.props.id === "mobile-navigation")!;
    expect(classOf(mobile).split(" ")).toContain(`${FITS}hidden`);
    for (const n of [toggle(v), mobile]) expect(classOf(n).split(" ")).not.toContain("lg:hidden");
  });

  it("로고는 줄어들 수 있고 메뉴 버튼은 줄어들지 않으며, 이름은 그대로다", () => {
    const v = view();
    const logo = v.nodes().find((n) => n.props.href === "/")!;
    expect(classOf(logo).split(" ")).toContain("min-w-0");
    expect(classOf(logo).split(" ")).not.toContain("shrink-0");
    expect(classOf(toggle(v)).split(" ")).toContain("shrink-0");
    expect(text(logo)).toBe("💰머니계산기.kr");
  });

  it("넘침을 숨기는 방식으로 해결하지 않고, 접이식 메뉴에도 모든 항목이 있다", () => {
    const v = view();
    expect(v.nodes().filter((n) => /overflow-(x-)?(hidden|clip)/.test(classOf(n)))).toEqual([]);
    (toggle(v).props.onClick as () => void)();
    const mobile = v.nodes().find((n) => n.props.id === "mobile-navigation")!;
    for (const label of ["대출 계산기", "부동산 계산기", "금융 계산기", "자금계획", "생활비", "금융 가이드"]) {
      expect(text(desktop(v))).toContain(label);
      expect(text(mobile)).toContain(label);
    }
    expect(toggle(v).props["aria-expanded"]).toBe(true);
    expect(toggle(v).props["aria-label"]).toBe("메뉴 닫기");
  });
});

describe("DSR 입력칸", () => {
  it("묶음 상자가 안쪽 입력칸 때문에 화면보다 넓어지지 않는다", () => {
    const boxes = uiHarness(DsrCalc).nodes().filter((n) => n.type === "fieldset");
    expect(boxes).toHaveLength(2);
    for (const box of boxes) expect(classOf(box).split(" ")).toContain("min-w-0");
  });

  it("신용대출 잔액·마이너스통장 한도는 좁아지면 1열로 내려간다", () => {
    const pair = uiHarness(DsrCalc)
      .nodes()
      .find((n) => Array.isArray(n.props.children) && (n.props.children as { props?: { name?: string } }[]).map((c) => c?.props?.name).join() === "creditBalance,creditLineLimit")!;
    expect(classOf(pair)).toContain("auto-fit");
    expect(classOf(pair).split(" ")).not.toContain("grid-cols-2");
  });
});

describe("취득세 선택지", () => {
  it("전용면적·조정대상지역·수도권 선택지는 글자를 쪼개지 않고, 자리가 모자라면 세로로 놓인다", () => {
    const view = uiHarness(AcquisitionTaxCalc);
    (view.nodes().find((n) => n.props.name === "ownership" && n.props.value === "second")!.props.onChange as () => void)();
    for (const label of ["85㎡ 이하85㎡ 초과", "조정대상지역비조정대상지역", "수도권비수도권"]) {
      const row = view.nodes().filter((n) => n.type === "div" && text(n) === label).at(-1)!;
      expect(classOf(row).split(" "), label).toEqual(expect.arrayContaining(["flex-wrap", "[&>*]:min-w-fit", "[&>*]:whitespace-nowrap"]));
    }
  });

  it("전용면적은 여전히 라디오 두 개이고 하나만 선택된다", () => {
    const view = uiHarness(AcquisitionTaxCalc);
    const radios = () => view.nodes().filter((n) => n.props.name === "over85");
    expect(radios().map((n) => [n.props.type, n.props.checked])).toEqual([["radio", true], ["radio", false]]);
    (radios()[1].props.onChange as () => void)();
    expect(radios().map((n) => n.props.checked)).toEqual([false, true]);
  });
});

describe("초고액 실투자금", () => {
  const MAX = "10000000000";
  function open(values: Record<string, string>, ownership = "first") {
    const view = uiHarness(InitialCostCalc);
    choose(view, ownership);
    choose(view, "excluded");
    type(view, { other: "0", deposit: "0", loan: "0", ...values });
    return view;
  }
  // 카드의 금액 줄(p) — [화면 글자, 줄이 바뀌지 않는 덩어리들]
  function amount(view: View, label: string) {
    const card = view.nodes().find((n) => n.type === "div" && Array.isArray(n.props.children) && (n.props.children as { props?: { children?: unknown } }[])[0]?.props?.children === label)!;
    const html = renderToStaticMarkup((card.props.children as unknown[])[1] as never);
    return { shown: text((card.props.children as unknown[])[1]), lumps: [...html.matchAll(/<span class="whitespace-nowrap">([^<]*)<\/span>/g)].map((m) => m[1]) };
  }

  it("1조원 이상은 조와 억으로 나눠 쓰고, 그 사이에서만 줄이 바뀐다", () => {
    const view = open({ price: MAX, loan: "30000" });
    expect(amount(view, "실투자금 (필요한 자기자금)")).toEqual({ shown: "104조 697억", lumps: ["104조", "697억"] });
    expect(amount(view, "총 부대비용")).toEqual({ shown: "4조 700억", lumps: ["4조", "700억"] });
    expect(text(view.nodes().find((n) => n.type === "p" && text(n).startsWith("취득 부대비용")))).toContain("취득 부대비용 4조 700억도 함께");
  });

  it("'약'과 음수 부호는 숫자와 한 덩어리다", () => {
    expect(amount(open({ price: "9999990000", loan: "30000" }, "fourth_plus"), "실투자금 (필요한 자기자금)").lumps).toEqual(["약 113조", "1,695.9억"]);
    expect(amount(open({ price: "1", loan: MAX, deposit: MAX }), "실투자금 (필요한 자기자금)")).toEqual({ shown: "약 -200조", lumps: ["약 -200조"] });
  });

  it("조·억으로 나눠도 원래 줄여 쓴 금액과 자릿수가 같다", async () => {
    const { splitJoEok } = await import("./joEokUnit");
    const back = (parts: string[]) => {
      const joined = parts.join(" ");
      const [, approx = "", sign, jo, eok = "0", dot = ""] = /^(약 )?(-?)([\d,]+)조(?: ([\d,]+)(\.\d)?억)?$/.exec(joined)!;
      return `${approx}${sign}${BigInt(jo.replaceAll(",", "")) * BigInt(10_000) + BigInt(eok.replaceAll(",", ""))}${dot}억`;
    };
    for (const won of [1e12, 1_000_010_000_000, 1_234_567_890_123, 9_999_950_000_000, 14_169_985_830_000, 114_169_585_830_000, 104_069_700_000_000, 423_400_000_000_000, -199_999_999_990_000, -10_000_120_000_000]) {
      const original = formatUnitApprox(won);
      expect(back(splitJoEok(original)), String(won)).toBe(original);
    }
    for (const won of [0, 176, 9_240_000, 18_228_100, 448_228_100, 988_660_000_000, -51_771_900]) expect(splitJoEok(formatUnitApprox(won))).toEqual([formatUnitApprox(won)]);
  });
});
