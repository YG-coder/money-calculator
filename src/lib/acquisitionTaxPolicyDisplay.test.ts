import { afterEach, expect, it, vi } from "vitest";
import { uiHarness, visibleCopy } from "./uiHarness.test-support";
import AcquisitionTaxCalc from "@/components/calculator/AcquisitionTaxCalc";

const params = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({
  useSearchParams: () => params,
  usePathname: () => "/real-estate/acquisition-tax-calculator",
}));

// 정책 확인일이 바뀌어도 화면이 이전 날짜를 하드코딩하지 않는지 검증한다.
vi.mock("./policy/acquisitionTax", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./policy/acquisitionTax")>();
  return {
    ...actual,
    ACQUISITION_TAX_POLICY_META: {
      ...actual.ACQUISITION_TAX_POLICY_META,
      verifiedAt: "2026-09-15",
    },
    TEMPORARY_TWO_HOUSE_GUIDANCE_UPDATED_AT: "2026-10-20",
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllTimers();
  vi.useRealTimers();
});

it("결과에서 정책 확인 기록과 안내 수정일을 구분하고 정책의 날짜를 사용한다", () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    location: { pathname: "/real-estate/acquisition-tax-calculator", search: "", hash: "" },
    history: { replaceState: vi.fn() },
  });
  const view = uiHarness(AcquisitionTaxCalc);
  expect(view.props("ResultCard")).toBeUndefined();
  const price = view.nodes().find((node) => node.props.name === "price");
  (price!.props.onChange as (value: string) => void)("30000");
  expect(view.props("ResultCard")).toBeDefined();
  const text = visibleCopy(view.html()).replace(/\s+/g, " ");
  expect(text).toContain("세율·감면 정책 확인 기록: 2026-09-15.");
  expect(text).toContain("일시적 2주택 안내 수정: 2026-10-20.");
  expect(text).toContain("안내 수정일은 세율·감면 전체의 재검증일이 아닙니다.");
  expect(text).not.toContain("현행 법령 기준");
});
