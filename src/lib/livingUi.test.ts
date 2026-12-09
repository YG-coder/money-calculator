// 생활비 계산기 두 개를 화면 입력 → 화면 결과로 확인한다.
// 엔진 단위 테스트(living.test.ts)와 별개로, 입력란의 단위·필수값·오류 차단이
// 실제 컴포넌트에서 엔진까지 바르게 이어지는지를 본다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uiHarness, visibleCopy } from "./uiHarness.test-support";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({
  useSearchParams: () => params,
  usePathname: () => "/",
}));

import DailyBudgetCalc from "@/components/calculator/DailyBudgetCalc";
import CommuteCostCalc from "@/components/calculator/CommuteCostCalc";

const browser = {
  location: { pathname: "/living", search: "", hash: "" },
  history: { replaceState: vi.fn() },
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", browser);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

type View = ReturnType<typeof uiHarness>;

function typeInto(view: View, values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) {
    const node = view.nodes().find((n) => n.props.name === key);
    expect(node, key).toBeDefined();
    (node!.props.onChange as (v: string) => void)(value);
  }
}

function press(view: View, groupLabel: string, value: string) {
  const node = view.nodes().find((n) => n.props.label === groupLabel && "options" in n.props);
  expect(node, groupLabel).toBeDefined();
  (node!.props.onChange as (v: string) => void)(value);
}

const text = (view: View) => visibleCopy(view.html()).replace(/\s+/g, " ");

function cards(view: View, name: string) {
  return view
    .nodes()
    .filter((n) => typeof n.type === "function" && n.type.name === name)
    .map((n) => n.props);
}

describe("월급날까지 하루 생활비 — 화면", () => {
  const resultCards = (view: View) =>
    Object.fromEntries(cards(view, "ResultCard").map((p) => [p.label, p.value]));

  it("블로그 사례 1 — 사용 가능 24만 · 12일 · 하루 2만 원", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "360000",
      base: "2026-12-09",
      pay: "2026-12-21",
      scheduled: "120000",
      reserve: "0",
    });
    expect(resultCards(view)).toEqual({
      "쓸 수 있는 총액": "240,000원",
      "남은 일수": "12일",
      "하루 예산": "20,000원",
    });
    expect(text(view)).toContain("12월 9일(수)부터 12월 20일(일)까지 · 월급일 제외");
  });

  it("블로그 사례 2 — 사용 가능 8만 · 5일 · 하루 1만 6천 원", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "200000",
      base: "2026-12-16",
      pay: "2026-12-21",
      scheduled: "120000",
      reserve: "0",
    });
    expect(resultCards(view)).toEqual({
      "쓸 수 있는 총액": "80,000원",
      "남은 일수": "5일",
      "하루 예산": "16,000원",
    });
  });

  it("기준일은 오늘로 채워져 있고 금액은 비어 있다", () => {
    const view = uiHarness(DailyBudgetCalc);
    const field = (name: string) => view.nodes().find((n) => n.props.name === name)!.props;
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    expect(field("base").value).toBe(today);
    expect(field("pay").value).toBe("");
    for (const key of ["balance", "scheduled", "reserve"]) expect(field(key).value, key).toBe("");
    expect(cards(view, "ResultCard")).toHaveLength(0);
  });

  it("남겨 둘 돈을 비워 두면 0으로 보지 않고 결과를 내지 않는다", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "360000",
      base: "2026-12-09",
      pay: "2026-12-21",
      scheduled: "120000",
    });
    expect(cards(view, "ResultCard")).toHaveLength(0);
    typeInto(view, { reserve: "0" });
    expect(cards(view, "ResultCard")).toHaveLength(3);
  });

  it("예정 출금과 남겨 둘 돈이 잔액보다 크면 부족액을 보여 주고 하루 예산은 내지 않는다", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "100000",
      base: "2026-12-09",
      pay: "2026-12-21",
      scheduled: "120000",
      reserve: "30000",
    });
    expect(resultCards(view)).toEqual({ 부족액: "50,000원", "남은 일수": "12일" });
    expect(text(view)).toContain("하루 예산을 계산하지 않았습니다");
  });

  it("월급일이 기준일과 같거나 앞서면 일수도 하루 예산도 내지 않는다", () => {
    for (const pay of ["2026-12-09", "2026-12-01"]) {
      const view = uiHarness(DailyBudgetCalc);
      typeInto(view, {
        balance: "360000",
        base: "2026-12-09",
        pay,
        scheduled: "120000",
        reserve: "0",
      });
      expect(cards(view, "ResultCard"), pay).toHaveLength(0);
      const copy = text(view);
      expect(copy, pay).toContain("남은 일수가 없습니다");
      expect(copy, pay).not.toMatch(/Infinity|NaN|-\d+일/);
    }
  });

  it("원 미만은 버리고 남는 자투리를 알린다", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "100000",
      base: "2026-12-09",
      pay: "2026-12-16",
      scheduled: "0",
      reserve: "0",
    });
    expect(resultCards(view)["하루 예산"]).toBe("14,285원");
    expect(text(view)).toContain("5원 이 남습니다");
  });

  it("연도를 치는 도중의 날짜는 입력란에 남기고, 결과만 내지 않는다", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "360000",
      base: "2026-12-09",
      pay: "2026-12-21",
      scheduled: "120000",
      reserve: "0",
    });
    // 기준일의 연도 칸에 2 를 친 순간
    typeInto(view, { base: "0002-12-09" });
    const field = view.nodes().find((n) => n.props.name === "base")!.props;
    expect(field.value).toBe("0002-12-09");
    expect(field.error).toBe("날짜를 다시 확인해주세요");
    expect(cards(view, "ResultCard")).toHaveLength(0);
    typeInto(view, { base: "2026-12-09" });
    expect(cards(view, "ResultCard")).toHaveLength(3);
  });

  it("날짜를 지우면 결과가 사라진다", () => {
    const view = uiHarness(DailyBudgetCalc);
    typeInto(view, {
      balance: "360000",
      base: "2026-12-09",
      pay: "2026-12-21",
      scheduled: "120000",
      reserve: "0",
    });
    typeInto(view, { pay: "" });
    expect(cards(view, "ResultCard")).toHaveLength(0);
  });
});

describe("자가용·대중교통 출퇴근비 비교 — 화면", () => {
  const BASE = {
    distance: "20",
    workDays: "20",
    efficiency: "10",
    fuelPrice: "1700",
    toll: "1000",
    parkingMonthly: "60000",
    fare: "1600",
  };

  const scenarios = (view: View) =>
    Object.fromEntries(
      cards(view, "ScenarioCard").map((p) => [
        p.title,
        p.scenario as {
          totalWon: number;
          savingWon: number;
          fuelWon: number;
          parkingWon: number;
          tollWon: number;
          transitWon: number;
        },
      ]),
    );

  it("전부 자가용 216,000원 = 연료 136,000 + 주차 60,000 + 통행료 20,000", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "5" });
    expect(scenarios(view)["전부 자가용"]).toMatchObject({
      fuelWon: 136_000,
      parkingWon: 60_000,
      tollWon: 20_000,
      totalWon: 216_000,
    });
    const copy = text(view);
    expect(copy).toContain("216,000원");
    expect(copy).toContain("비교 기준");
  });

  it("5일만 대중교통, 주차권 유지 — 193,000원, 23,000원 절약", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "5" });
    expect(scenarios(view)["일부만 대중교통"]).toMatchObject({ totalWon: 193_000, savingWon: 23_000 });
    expect(text(view)).toContain("전부 자가용보다 23,000원 절약");
  });

  it("20일 모두 대중교통, 주차권 유지 — 124,000원", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "20" });
    expect(scenarios(view)["전부 대중교통"]).toMatchObject({ totalWon: 124_000, parkingWon: 60_000 });
    expect(scenarios(view)["일부만 대중교통"].totalWon).toBe(124_000);
    expect(text(view)).toContain("월 주차권을 그대로 낸 경우");
  });

  it("5일만 대중교통, 주차권 대신 일일 주차 3,000원 — 178,000원, 38,000원 절약", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "5" });
    press(view, "차를 덜 타는 달의 월 주차권", "cancel");
    // 일일 주차 요금을 넣기 전에는 결과를 내지 않는다
    expect(cards(view, "ScenarioCard")).toHaveLength(0);
    typeInto(view, { parkingDaily: "3000" });
    expect(scenarios(view)["전부 자가용"].totalWon).toBe(216_000);
    expect(scenarios(view)["일부만 대중교통"]).toMatchObject({
      totalWon: 178_000,
      savingWon: 38_000,
      parkingWon: 45_000,
    });
    expect(text(view)).toContain("전부 자가용보다 38,000원 절약");
  });

  it("20일 모두 대중교통, 주차권 미구매 — 64,000원, 152,000원 절약", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "20" });
    press(view, "차를 덜 타는 달의 월 주차권", "cancel");
    typeInto(view, { parkingDaily: "3000" });
    expect(scenarios(view)["전부 대중교통"]).toMatchObject({
      totalWon: 64_000,
      savingWon: 152_000,
      parkingWon: 0,
    });
    const copy = text(view);
    expect(copy).toContain("전부 자가용보다 152,000원 절약");
    expect(copy).toContain("월 주차권을 사지 않은 경우");
  });

  it("전환 일수 0 — 일부 전환은 전부 자가용과 같음", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "0" });
    expect(scenarios(view)["일부만 대중교통"]).toMatchObject({ totalWon: 216_000, savingWon: 0 });
    expect(text(view)).toContain("전부 자가용과 같음");
  });

  it("전환 일수가 출근일을 넘으면 입력란에 알리고 결과를 내지 않는다", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "21" });
    expect(cards(view, "ScenarioCard")).toHaveLength(0);
    const field = view.nodes().find((n) => n.props.name === "switchDays")!.props;
    expect(field.error).toBe("월 출근일(20일)보다 많습니다");
  });

  it("연비 0 은 나누지 않고 입력란에 알린다", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "5", efficiency: "0" });
    expect(cards(view, "ScenarioCard")).toHaveLength(0);
    expect(view.nodes().find((n) => n.props.name === "efficiency")!.props.error).toBe(
      "연비는 0보다 커야 합니다",
    );
    expect(text(view)).not.toMatch(/Infinity|NaN/);
  });

  it("두 수단의 비용이 같으면 '같음', 대중교통이 더 비싸면 '추가 지출'", () => {
    const same = uiHarness(CommuteCostCalc);
    typeInto(same, { ...BASE, toll: "0", fare: "3400", switchDays: "5" });
    press(same, "주차 방식", "none");
    expect(scenarios(same)["전부 대중교통"]).toMatchObject({ totalWon: 136_000, savingWon: 0 });
    expect(text(same)).not.toMatch(/절약|추가 지출/);

    const more = uiHarness(CommuteCostCalc);
    typeInto(more, { ...BASE, toll: "0", fare: "4000", switchDays: "5" });
    press(more, "주차 방식", "none");
    expect(scenarios(more)["전부 대중교통"].savingWon).toBe(-24_000);
    const copy = text(more);
    expect(copy).toContain("전부 자가용보다 24,000원 추가 지출");
    expect(copy).toContain("전부 자가용보다 6,000원 추가 지출");
  });

  it("일일 주차는 차를 탄 날만 낸다", () => {
    const view = uiHarness(CommuteCostCalc);
    typeInto(view, { ...BASE, switchDays: "5" });
    press(view, "주차 방식", "daily");
    typeInto(view, { parkingDaily: "3000" });
    const s = scenarios(view);
    expect(s["전부 자가용"].parkingWon).toBe(60_000);
    expect(s["일부만 대중교통"].parkingWon).toBe(45_000);
    expect(s["전부 대중교통"].parkingWon).toBe(0);
  });

  it("유가와 대중교통 요금만 예시값이 들어 있고, 예시라고 밝힌다", () => {
    const view = uiHarness(CommuteCostCalc);
    const field = (name: string) => view.nodes().find((n) => n.props.name === name)!.props;
    expect(field("fuelPrice").value).toBe("1,700");
    expect(field("fare").value).toBe("1,600");
    expect(String(field("fuelPrice").hint)).toContain("예시");
    expect(String(field("fare").hint)).toContain("예시");
    for (const key of ["distance", "workDays", "efficiency", "toll", "parkingMonthly", "switchDays"]) {
      expect(field(key).value, key).toBe("");
    }
    expect(field("toll").suffix).toBe("원/왕복");
    expect(field("fare").suffix).toBe("원/편도");
  });
});
