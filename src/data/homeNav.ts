// src/data/homeNav.ts
// ─────────────────────────────────────────────
// 홈 화면의 탐색 데이터.
//
// ⚠️ 계산기 정보는 CALC 한 곳에만 둔다.
//    개편 전 홈은 QUICK_CALCS / POPULAR / LOAN_CALCS / REALESTATE_CALCS /
//    FINANCE_CALCS 다섯 배열에 같은 계산기를 중복 등록해, 설명 문구가 배열마다
//    다르고 '인기/추천/신규' 배지도 서로 어긋나 있었다.
//    아래 섹션들은 CALC 의 **키만** 참조한다.
//
// ⚠️ 배지는 두지 않는다. '인기·추천'을 뒷받침할 실측 데이터가 없고,
//    2년 된 계산기에 '신규'가 붙어 있는 상태였다.
// ─────────────────────────────────────────────

export interface CalcEntry {
  title: string;
  /** 카드에 쓰는 한 줄 설명. 무엇을 계산하는지만 적는다 */
  desc: string;
  href: string;
}

export const CALC = {
  dsr: {
    title: "DSR 계산기",
    desc: "연소득과 기존 부채로 소득 기준 대출 한도를 확인합니다. 스트레스 DSR 반영.",
    href: "/dsr-calculator",
  },
  ltv: {
    title: "LTV 계산기",
    desc: "지역·주택 수별 담보인정비율로 담보 기준 한도를 확인합니다.",
    href: "/ltv-calculator",
  },
  loanInterest: {
    title: "대출이자 계산기",
    desc: "원금·금리·기간으로 월 이자와 총 이자를 계산합니다.",
    href: "/loan-interest-calculator",
  },
  amortization: {
    title: "원리금상환 계산기",
    desc: "원리금균등·원금균등을 비교하고 월별 상환 스케줄을 봅니다.",
    href: "/amortization-calculator",
  },
  jeonseLoan: {
    title: "전세대출 계산기",
    desc: "보증금·금리로 한도와 월 이자, 자기 부담금을 계산합니다.",
    href: "/jeonse-loan-calculator",
  },
  prepayment: {
    title: "중도상환 계산기",
    desc: "수수료를 빼고도 실질 이득이 있는지 확인합니다.",
    href: "/prepayment-calculator",
  },
  refinance: {
    title: "대환대출 계산기",
    desc: "갈아탈 때 줄어드는 이자와 부대비용을 비교합니다.",
    href: "/refinance-calculator",
  },
  initialCost: {
    title: "실투자금 계산기",
    desc: "취득세·중개보수·등기비용까지 더해 실제로 필요한 현금을 계산합니다.",
    href: "/real-estate/initial-cost-calculator",
  },
  acquisitionTax: {
    title: "취득세 계산기",
    desc: "주택 수·취득가액별 취득세와 농특세·지방교육세를 계산합니다.",
    href: "/real-estate/acquisition-tax-calculator",
  },
  jeonseVsWolse: {
    title: "월세 vs 전세 계산기",
    desc: "보증금의 기회비용과 월세 총비용을 같은 기준으로 비교합니다.",
    href: "/real-estate/jeonse-vs-wolse-calculator",
  },
  propertyYield: {
    title: "임대수익률 계산기",
    desc: "월세·대출이자·부대비용을 반영해 매입가 기준·자기자본 수익률을 봅니다.",
    href: "/real-estate/property-yield-calculator",
  },
  jeonseWolseConversion: {
    title: "전월세 전환율 계산기",
    desc: "보증금을 월세로 돌릴 때의 전환율과 법정 상한을 비교합니다.",
    href: "/real-estate/jeonse-wolse-conversion",
  },
  vacancy: {
    title: "공실률 영향 계산기",
    desc: "공실이 임대수입과 순수익을 얼마나 줄이는지 계산합니다.",
    href: "/real-estate/vacancy-impact",
  },
  exchange: {
    title: "환전 계산기",
    desc: "매매기준율과 수수료율로 우대 전후 적용 환율과 절약액을 계산합니다.",
    href: "/finance/exchange",
  },
  deposit: {
    title: "예금 이자 계산기",
    desc: "예치금·금리·기간으로 세전·세후 이자와 만기 수령액을 계산합니다.",
    href: "/finance/deposit",
  },
  installmentSavings: {
    title: "적금 이자 계산기",
    desc: "월 납입액 기준 총 납입액과 예상 이자를 계산합니다.",
    href: "/finance/installment-savings",
  },
  compound: {
    title: "복리 계산기",
    desc: "원금과 월 추가 납입의 기간별 복리 증가액을 계산합니다.",
    href: "/finance/compound",
  },
  goalSavings: {
    title: "목표 저축 계산기",
    desc: "목표금액·월납입·기간 중 둘을 정하면 나머지를 역산합니다.",
    href: "/funds/goal-savings",
  },
  dailyBudget: {
    title: "하루 생활비 계산기",
    desc: "오늘 잔액에서 월급 전 예정 출금을 빼고 월급날까지 하루에 쓸 금액을 계산합니다.",
    href: "/living/daily-budget",
  },
  monthlySurplus: {
    title: "월 잉여자금 계산기",
    desc: "월 소득과 7개 지출로 매달 남는 금액과 연간 환산을 계산합니다.",
    href: "/living/monthly-surplus",
  },
  commuteCost: {
    title: "출퇴근비 비교 계산기",
    desc: "자가용과 대중교통의 한 달 출퇴근비를 연료비·주차비·통행료로 나눠 비교합니다.",
    href: "/living/commute-cost",
  },
  emergencyFund: {
    title: "비상자금 계산기",
    desc: "정한 기간에 필요한 금액과, 가진 돈으로 감당할 기간을 계산합니다.",
    href: "/funds/emergency-fund",
  },
  movingCost: {
    title: "이사자금 계산기",
    desc: "보증금 차액과 이사 부대비용으로 추가로 필요한 현금을 계산합니다.",
    href: "/funds/moving-cost",
  },
} as const satisfies Record<string, CalcEntry>;

export type CalcKey = keyof typeof CALC;

// ─────────────────────────────────────────────
// 목적별 시작 영역 — 홈의 핵심
//
//   "계산기가 무엇이 있나"가 아니라
//   "내 상황에서는 무엇부터 계산해야 하나"에 답한다.
//
//   cards : 카드로 노출 (홈 전체에서 6개를 넘지 않는다)
//   more  : 같은 목적의 나머지 계산기. 칩 링크로만 노출한다
// ─────────────────────────────────────────────

export interface PurposeGroup {
  id: string;
  title: string;
  /** "이런 상황에서 시작하세요" 한 줄 */
  when: string;
  /**
   * 대표 시작 CTA. 그룹마다 **하나만** 둔다.
   *
   * ⚠️ 같은 크기 카드를 여러 개 두면 "무엇부터 눌러야 하나"를 사용자가 다시
   *    고민하게 된다. 홈의 목적은 그 고민을 없애는 것이다.
   */
  primary: CalcKey;
  /** 대표 CTA 아래 한 줄 보충. 함께 봐야 하는 것이 있을 때만 */
  primaryNote?: string;
  /**
   * 보조 계산기. 칩 링크로 노출한다.
   *
   * ⚠️ 3개까지만 둔다. 카드가 3열로 좁아져 그 이상은 줄바꿈이 지저분해진다.
   *    나머지는 hub 로 보낸다.
   */
  secondary: CalcKey[];
  /** 이 목적의 나머지 계산기를 담은 카테고리 허브 */
  hub: { label: string; href: string };
}

export const PURPOSE_GROUPS: PurposeGroup[] = [
  {
    id: "limit",
    title: "얼마나 빌릴 수 있나",
    when: "대출을 앞두고 한도부터 가늠해야 할 때. 소득으로 감당되는 금액을 먼저 봅니다.",
    primary: "dsr",
    // 전체 문구(모두 충족 · 심사에 따라 더 낮을 수 있음)는 자금 흐름 2단계와
    // FAQ 에 있다. 카드 안에서는 다음 행동만 짧게 가리킨다.
    primaryNote: "주택담보대출이라면 LTV도 함께 확인하세요.",
    secondary: ["ltv", "loanInterest", "amortization"],
    hub: { label: "대출 계산기 전체", href: "/loan" },
  },
  {
    id: "house",
    title: "집을 사거나 임대 투자",
    when: "매수를 검토하거나 임대 수익을 따져 볼 때. 세금·중개보수·등기비용이 함께 나갑니다.",
    primary: "initialCost",
    primaryNote: "매매가만 준비하면 부족합니다.",
    secondary: ["acquisitionTax", "propertyYield", "jeonseVsWolse"],
    hub: { label: "부동산 계산기 전체", href: "/real-estate" },
  },
  {
    id: "cash",
    title: "저축하고 현금 관리",
    when: "목돈을 모으거나 굴릴 때, 그리고 외화를 바꿔야 할 때.",
    primary: "deposit",
    primaryNote: "예치금과 금리로 세전·세후 이자를 확인합니다.",
    secondary: ["installmentSavings", "compound", "exchange"],
    hub: { label: "금융 계산기 전체", href: "/finance" },
  },
  {
    id: "plan",
    title: "필요한 돈과 저축 계획",
    when: "목돈·비상자금·이사처럼 앞으로 필요한 돈을 정해 두고 어떻게 모을지 계산할 때.",
    // 월 잉여자금이 생활비 허브로 옮겨 가면서 자금계획의 출발점을 목표 저축으로 바꿨다.
    // 자금계획에 남은 세 계산기 가운데 "얼마를 언제까지"를 직접 다루는 것이 목표 저축이다.
    primary: "goalSavings",
    primaryNote: "목표 금액·월 납입액·기간 가운데 둘을 정하면 나머지를 계산합니다.",
    secondary: ["emergencyFund", "movingCost"],
    hub: { label: "자금계획 계산기 전체", href: "/funds" },
  },
  {
    id: "living",
    title: "이번 달 생활비와 고정비 줄이기",
    when: "월급날까지 남은 돈으로 버텨야 하거나, 매달 나가는 돈을 다시 따져 볼 때.",
    primary: "dailyBudget",
    primaryNote: "이미 빠져나가 잔액에 반영된 금액은 다시 넣지 않습니다.",
    secondary: ["monthlySurplus", "commuteCost"],
    hub: { label: "생활비 계산기 전체", href: "/living" },
  },
];

// ─────────────────────────────────────────────
// 부동산 자금 흐름 — 이 사이트의 차별점
//
// ⚠️ 값 인계 범위를 정확히 적는다. 네 계산기가 자동으로 모두 이어지는 것처럼
//    보이면 안 된다. 실제 동작:
//      LTV      → 실투자금   주택가격·담보 기준 한도 인계
//      실투자금 → 수익률     매입가·대출·보증금·부대비용 인계
//      DSR     ↔ LTV        상호 링크만. 입력값은 이어지지 않는다
//                            (요구 입력이 겹치지 않아 넘길 값이 없다)
// ─────────────────────────────────────────────

export interface FlowStep {
  step: number;
  calc: CalcKey;
  headline: string;
  detail: string;
  /** 다음 단계로 넘어갈 때의 실제 동작 */
  handoff: string | null;
}

export const MONEY_FLOW: FlowStep[] = [
  {
    step: 1,
    calc: "dsr",
    headline: "소득 기준 한도",
    detail: "연소득과 기존 부채로 갚을 수 있는 한도를 봅니다.",
    handoff: "입력값은 이어지지 않습니다 — 두 계산기가 요구하는 값이 다릅니다.",
  },
  {
    step: 2,
    calc: "ltv",
    headline: "담보 기준 한도",
    detail:
      "주택가격과 지역·주택 수로 담보가 감당하는 한도를 봅니다. DSR과 LTV 기준을 모두 충족해야 하며, 금융회사의 심사 결과에 따라 실제 한도는 더 낮을 수 있습니다.",
    handoff: "주택가격과 한도가 다음 단계로 이어집니다.",
  },
  {
    step: 3,
    calc: "initialCost",
    headline: "실제 필요한 현금",
    detail:
      "매매가에 취득세·중개보수·등기비용을 더해 준비해야 할 금액을 봅니다.",
    handoff: "매입가·대출·보증금·부대비용이 다음 단계로 이어집니다.",
  },
  {
    step: 4,
    calc: "propertyYield",
    headline: "투자 결과",
    detail: "월세와 대출이자를 넣어 자기자본 수익률을 확인합니다.",
    handoff: null,
  },
];

// ─────────────────────────────────────────────
// 전체 계산기 찾기 — 허브로 보낸다.
//
// ⚠️ 계산기 전체 목록은 Footer 가 이미 담고 있다. 홈에서 같은 목록을 반복하면
//    스크롤만 길어지므로, 홈은 카테고리 진입점까지만 제공한다.
// ─────────────────────────────────────────────

// ⚠️ 계산기 개수를 적지 않는다. 중앙 레지스트리가 없어 하드코딩한 숫자는
//    계산기를 추가할 때마다 낡는다. 전체 목록을 한곳에서 산출할 수 있게 되면
//    그때 자동 계산해서 표기한다.
export const CATEGORY_HUBS = [
  {
    title: "대출 계산기",
    href: "/loan",
    desc: "이자·상환 방식·한도·갈아타기까지",
  },
  {
    title: "부동산 계산기",
    href: "/real-estate",
    desc: "세금·실투자금·수익률·전세와 월세",
  },
  {
    title: "금융 계산기",
    href: "/finance",
    desc: "예금·적금·복리·물가·환전",
  },
  {
    title: "자금계획 계산기",
    href: "/funds",
    desc: "목표 저축·비상자금·이사에 필요한 현금",
  },
  {
    title: "생활비 계산기",
    href: "/living",
    desc: "하루 생활비·매달 남는 돈·출퇴근비",
  },
];
