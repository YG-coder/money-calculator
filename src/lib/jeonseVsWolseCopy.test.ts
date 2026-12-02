// 월세 vs 전세 계산기 화면 문구 회귀 — 실제 컴포넌트를 렌더해 결과 영역 글자를 확인한다(2026-12-02 독립 검토 보완).
//   · 전세 보증금 ≤ 월세 보증금: 손익분기 "0.00%" 대신 손익분기가 없다고 안내한다.
//   · 두 비용이 실제 계산값으로 같을 때: 배너와 하단 요약 모두 "두 비용이 같습니다".
//   · 손익분기 방향: 이보다 높으면 월세, 낮으면 전세.
//   · 정확한 차액은 0이 아니지만 원 미만을 버리면 0원일 때: "0원 더 유리"나 동률이 아니라 "소폭 유리(월 차이 1원 미만)".
import { afterEach, expect, it, vi } from "vitest";
const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, usePathname: () => "/", useRouter: () => ({ replace: () => {}, push: () => {} }) }));
import { uiHarness, visibleCopy } from "./uiHarness.test-support";
import JeonseVsWolseCalc from "@/components/calculator/JeonseVsWolseCalc";

const browser = { location: { pathname: "/", search: "", hash: "" }, history: { replaceState: () => {} }, addEventListener: () => {}, removeEventListener: () => {} };
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllTimers(); vi.useRealTimers(); });

/** 화면에 값을 넣고 결과 영역(분석 결과 ~ 주석 앞)의 글자를 돌려준다. 단위는 화면과 같은 만원·%. */
function screen(jeonseDeposit: string, wolseDeposit: string, wolseMonthly: string, investRate: string) {
  vi.useFakeTimers();
  vi.stubGlobal("window", browser);
  const view = uiHarness(JeonseVsWolseCalc);
  for (const [name, value] of Object.entries({ jeonseDeposit, wolseDeposit, wolseMonthly, investRate })) {
    const node = view.nodes().find((n) => n.props.name === name && typeof n.props.onChange === "function");
    expect(node, name).toBeDefined();
    (node!.props.onChange as (v: string) => void)(value);
  }
  const copy = visibleCopy(view.html().replace(/<!--.*?-->/g, "")).replace(/\s+/g, " ");
  const start = copy.indexOf("분석 결과");
  expect(start, "결과 영역").toBeGreaterThan(-1);
  return copy.slice(start, copy.indexOf("※ 순수 기회비용"));
}

it("보증금이 같으면 손익분기 0.00% 대신 손익분기가 없다고 안내한다 (각 1억·월세 100만·3%)", () => {
  const text = screen("10000", "10000", "100", "3");
  expect(text).toContain("전세가 월 1,000,000원 더 유리");
  expect(text).toContain("입력 조건에서는 손익분기 금리가 없고 전세 비용이 더 낮습니다");
  expect(text).not.toContain("0.00%");
  expect(text).not.toContain("손익분기 이자율");
  expect(text).toContain("현재 조건에서 전세가 월 1,000,000원");
});

it("월세 보증금이 더 커도 같은 안내가 나온다 (전세 1억·월세 보증금 2억·월세 50만·3%)", () => {
  const text = screen("10000", "20000", "50", "3");
  expect(text).toContain("전세가 월 750,000원 더 유리");
  expect(text).toContain("입력 조건에서는 손익분기 금리가 없고 전세 비용이 더 낮습니다");
  expect(text).not.toContain("0.00%");
});

it("정확한 동률이면 배너와 하단 요약 모두 두 비용이 같다고 말한다 (전세 3억 1천만·월세 보증금 1천만·월세 100만·4%)", () => {
  const text = screen("31000", "1000", "100", "4");
  expect(text.match(/두 비용이 같습니다/g)).toHaveLength(2);
  expect(text).toContain("현재 조건에서 두 비용이 같습니다.");
  expect(text).not.toMatch(/더 유리(?!하지)/);
  expect(text).not.toContain("0원 더");
  expect(text).toContain("손익분기 이자율: 연 4.00%");
  expect(text.match(/1,033,333원/g)).toHaveLength(2);
});

it("표시 금리 4.14%를 그대로 넣어도 동률로 보지 않는다 (전세 3억·월세 보증금 1천만·월세 100만)", () => {
  const text = screen("30000", "1000", "100", "4.14");
  expect(text).toContain("월세가 월 500원 더 유리");
  expect(text).not.toContain("두 비용이 같습니다");
});

it.each([
  ["3", "전세가 월 275,000원 더 유리", "현재 조건에서 전세가 월 275,000원"],
  ["5", "월세가 월 208,333원 더 유리", "현재 조건에서 월세가 월 208,333원"],
])("기존 %s%% 사례의 결과와 손익분기 방향은 그대로다", (rate, headline, summary) => {
  const text = screen("30000", "1000", "100", rate);
  expect(text).toContain(headline);
  expect(text).toContain(summary);
  expect(text).toContain("손익분기 이자율: 연 4.14% — 이보다 높으면 월세 유리, 낮으면 전세 유리");
  expect(text).not.toContain("두 비용이 같습니다");
});

it.each([
  ["월세", "5561", "19", "4.1"], // 월세가 월 5/6원 저렴
  ["전세", "6439", "22", "4.1"], // 전세가 월 5/6원 저렴
])("1원 미만 차이는 %s가 소폭 유리하다고 안내하고 0원·동률로 표시하지 않는다", (side, jeonse, monthly, rate) => {
  const text = screen(jeonse, "0", monthly, rate);
  expect(text.match(new RegExp(`${side}가 소폭 유리합니다\\(월 차이 1원 미만\\)`, "g"))).toHaveLength(2); // 배너 + 하단 요약
  expect(text).toContain(`현재 조건에서 ${side}가 소폭 유리합니다(월 차이 1원 미만).`);
  expect(text).toContain("연간으로 환산해도 12원 미만 차이입니다");
  expect(text).not.toContain("0원 더 유리");
  expect(text).not.toMatch(/월 0원|연 0원|약 0원/);
  expect(text).not.toContain("두 비용이 같습니다");
  expect(text).not.toContain(side === "월세" ? "전세가 소폭" : "월세가 소폭");
});

it("차액이 1원을 넘으면 기존처럼 금액으로 안내한다 (전세 4,039만·월세 16만·4.7536% → 전세가 월 1원)", () => {
  const text = screen("4039", "0", "16", "4.7536");
  expect(text).toContain("전세가 월 1원 더 유리");
  expect(text).not.toContain("소폭");
});
