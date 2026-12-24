// src/lib/policy/registry.ts
// ─────────────────────────────────────────────
// 정책 목록 — 노후화 점검이 훑는 대상을 한곳에 모은다.
//
// 정책 테이블을 새로 만들면 **여기에 추가**한다.
// registry.test.ts 가 등록 누락을 잡아 준다.
// ─────────────────────────────────────────────

import type { PolicyMeta } from "@/lib/policy/types";
import {
  LTV_TABLE,
  ABSOLUTE_CAP_META,
  ROOM_DEDUCTION_META,
} from "@/lib/policy/ltv";
import { BROKERAGE_META } from "@/lib/policy/brokerage";
import { ACQUISITION_TAX_POLICY_META } from "@/lib/policy/acquisitionTax";
import { DSR_POLICY_META } from "@/lib/policy/dsr";
import { CURRENCY_META } from "@/lib/policy/currency";

export const ALL_POLICY_METAS: PolicyMeta[] = [
  LTV_TABLE.meta,
  ABSOLUTE_CAP_META,
  ROOM_DEDUCTION_META,
  BROKERAGE_META,
  ACQUISITION_TAX_POLICY_META,
  DSR_POLICY_META,
  CURRENCY_META,
];

// ─────────────────────────────────────────────
// PolicyMeta 로 표현되지 않는 개별 점검 항목
//
// 정책 테이블 전체가 아니라 "이 날짜에 이것 하나를 확인해야 한다"에 해당하는
// 것들이다. DSR 처럼 한 테이블 안에 만료 시점이 다른 항목이 섞여 있을 때
// 테이블의 reviewBy 하나로는 표현되지 않는다.
// ─────────────────────────────────────────────

export interface PolicyReviewItem {
  id: string;
  /** 무엇을 확인해야 하는지 */
  label: string;
  /** 기계 판독용 기한 (YYYY-MM-DD) */
  reviewBy: string;
  /** 어디를 고쳐야 하는지 */
  target: string;
  /**
   * 기한이 지나면 계산이 위험해지는 항목인가.
   *
   * true 면 런타임에 이미 차단 장치가 있어야 한다. 이 목록은 그 장치가
   * 있는지 개발 단계에서 함께 훑기 위한 것이지, 차단을 대신하지 않는다.
   */
  runtimeGuarded: boolean;
}

export const POLICY_REVIEW_ITEMS: PolicyReviewItem[] = [
  {
    id: "dsr-stress-rate-half",
    label:
      "2027년 상반기 스트레스 금리 공시(은행연합회, 12월 말 예정). 공시값을 DSR_PERIOD_2027_H1 의 rate.currentPct 와 productTable 에 함께 반영",
    reviewBy: "2026-12-31",
    target: "src/lib/policy/dsr.ts — DSR_PERIOD_2027_H1",
    // 반영 전에는 금리가 필요한 계산만 null 을 돌려주고 UI 가 보류로 표시한다
    runtimeGuarded: true,
  },
  {
    id: "dsr-2027h1-guidance",
    label:
      "금융위 공고 제2026-848호(예고, 의견수렴 2026-12-28까지)의 최종 시행문 확인. 예고와 같으면 DSR_PERIOD_2027_H1 의 guidance 를 inForce 로 변경",
    reviewBy: "2027-01-01",
    target: "src/lib/policy/dsr.ts — DSR_PERIOD_2027_H1.guidance",
    runtimeGuarded: false,
  },
  {
    id: "dsr-jeonse-guidance",
    label:
      "1주택자 전세대출 이자 DSR 반영 행정지도(제2025-001호) 유효기간 만료. 연장 여부를 확인하고 JEONSE_ONE_HOUSE_RULE_UNTIL 갱신",
    reviewBy: "2027-02-28",
    target: "src/lib/policy/dsr.ts — JEONSE_ONE_HOUSE_RULE_UNTIL",
    // 만료 뒤에는 해당 전세대출 조건만 계산을 막는다
    runtimeGuarded: true,
  },
  {
    id: "dsr-local-deferral",
    label:
      "지방 주담대 2단계 적용 종료. 연장 여부와 2027년 하반기 기준을 확인하고 DSR_POLICY_PERIODS 에 새 기간 추가",
    reviewBy: "2027-06-30",
    target: "src/lib/policy/dsr.ts — DSR_POLICY_PERIODS",
    // 만료 후 getMortgageStressRatePct 가 null 을 돌려주고 UI 가 계산을 막는다
    runtimeGuarded: true,
  },
  {
    id: "base-rate-mpc",
    label: "금통위 기준금리. 전월세 전환 법정 상한이 함께 움직인다",
    // 2026-10-22 금통위: 3.00% 동결 확인 (만장일치).
    // 2026-11-26 금통위: 3.00% → 3.25% 인상 확인 (한국은행 통화정책방향 결정문).
    // 다음 회의 2027-01-14: 한국은행 2026-10-29 보도자료
    // "Monetary Policy Board's policy-setting meeting dates for 2027" 첨부 표에서 확인.
    // https://www.bok.or.kr/eng/bbs/E0000634/view.do?nttId=11066076&menuNo=400423
    reviewBy: "2027-01-14",
    target: "src/lib/realEstate.ts — CONVERSION_RATE_INFO.baseRatePct",
    runtimeGuarded: false,
  },
];
