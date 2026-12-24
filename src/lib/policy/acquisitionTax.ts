import type { PolicyMeta } from "./types";

// de1f27f의 안내 수정일. 세율·감면 전체의 원문 검증일과 구분한다.
export const TEMPORARY_TWO_HOUSE_GUIDANCE_UPDATED_AT = "2026-10-26";

export const ACQUISITION_TAX_POLICY_META: PolicyMeta = {
  id: "acquisition-tax",
  version: "1.1.0",
  effectiveFrom: "2026-01-01",
  verifiedAt: "2026-12-25",
  sources: [
    {
      name: "지방세법 제11조·제13조의2·제151조",
      url: "https://www.law.go.kr/법령/지방세법",
    },
    {
      name: "지방세법 시행령 제28조의2·제28조의4·제28조의5",
      url: "https://www.law.go.kr/법령/지방세법시행령",
    },
    {
      name: "지방세특례제한법 제36조의3",
      url: "https://www.law.go.kr/법령/지방세특례제한법",
    },
    {
      name: "농어촌특별세법 제5조",
      url: "https://www.law.go.kr/법령/농어촌특별세법",
    },
    {
      name: "지방세기본법 제59조 (끝수 계산)",
      url: "https://www.law.go.kr/법령/지방세기본법",
    },
  ],
  supported: [
    "주택 유상취득 표준·중과세율",
    "비수도권 저가주택 중과 배제",
    "생애최초 취득세 감면",
    "일시적 2주택",
  ],
  unsupported: [
    "무상취득",
    "가산세 자동 계산",
    "생애최초 자격 자동 판정",
    "출산·양육·미분양·인구감소지역 주택 감면",
    "수도권 시가표준액 1억원 이하 주택의 중과 배제",
    "고급주택 중과세율",
  ],
  note: "생애최초 200만원·300만원 트랙은 사용자가 자격을 확인해 명시 선택한다.",
  // 2026-12-25 확인: 2027년에 시행하는 취득세 세율·감면 개정은 공포된 것이 없다.
  // 정부안(의안 2221925·2221926)은 2026-12-21 행정안전위원회를 통과했고 본회의·공포가 남아 있다.
  nextReviewHint: "지방세법·지방세특례제한법 개정안의 본회의 의결·공포 직후 (2026년 12월 말 예상)",
  // 지방세법은 매년 개정되고 1월 1일 시행이 많다.
  // 시행 뒤가 아니라 **시행 전**에 확인해야 한다. 공포 여부가 정해지기 전에는 이 기한을 늦추지 않는다.
  reviewBy: "2026-12-31",
};

export const NON_METRO_LOW_PRICE_LIMIT_WON = 200_000_000;
export const FIRST_HOME_REDUCTION_WON = 2_000_000;
export const FIRST_HOME_EXPANDED_REDUCTION_WON = 3_000_000;

export type FirstHomeReduction = "none" | "standard" | "expanded";

export function firstHomeReductionLimit(kind: FirstHomeReduction): number {
  if (kind === "standard") return FIRST_HOME_REDUCTION_WON;
  if (kind === "expanded") return FIRST_HOME_EXPANDED_REDUCTION_WON;
  return 0;
}
