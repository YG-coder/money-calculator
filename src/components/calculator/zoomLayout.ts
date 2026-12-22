// 취득세·실투자금 페이지 전용 배치. 공용 CalcShell·ResultCard 는 그대로 두고 두 페이지에서만 덧씌운다.
//
// 글자를 크게 키우면 rem 단위인 여백도 함께 커져 휴대폰에서 금액 자리가 먼저 사라진다.
// 아래 값은 기본 글자 크기(폭 320px 이상)에서는 원래 여백과 같고, 글자가 커질수록 여백만 최소 4~8px 까지 양보한다.
// 글자 크기는 줄이지 않는다.

/** 카드 좌우 여백 (원래 px-5) */
export const CARD_PX = "max-sm:px-[max(6px,min(1.25rem,calc(12.5vw_-_1.25rem)))]";
const CARD_PX_CHILDREN = "max-sm:[&>*]:px-[max(6px,min(1.25rem,calc(12.5vw_-_1.25rem)))]";

/**
 * 결과 카드 한 줄. 640px 미만은 1열, 이상은 2열이다. 2열에서 금액이 카드 안 한 줄에 들어가지 않으면(큰 금액·글자 확대)
 * 카드가 금액 길이만큼 넓어져 그 줄만 1열로 내려간다. 카드가 하나면 전체 폭을 쓴다.
 */
export const CARD_ROW = `${CARD_PX_CHILDREN} flex flex-wrap gap-3 [&_p]:break-keep [&_p]:[overflow-wrap:anywhere] [&>*]:min-w-fit [&>*]:grow [&>*]:basis-full sm:[&>*]:basis-[calc(50%-0.375rem)]`;

/**
 * 페이지 전체를 감싸는 배치.
 * '계산 예시'의 금액("20,000만원")은 숫자와 단위로 갈라지지 않는다. 입력값 칸은 한 칸이 9rem 보다, 예시 카드는 20rem 보다 좁아지면
 * 1열로 내려간다. 자리가 모자라면 항목 이름이 먼저 줄바꿈되고, 그래도 모자라면 금액이 아래 줄 오른쪽으로 내려간다.
 */
export const HOUSING_PAGE_LAYOUT = [
  "max-sm:[&>.max-w-6xl]:px-[max(8px,min(1rem,calc(10vw_-_1rem)))]",
  "max-sm:[&_.max-w-3xl>.p-6]:px-[max(4px,min(1.5rem,calc(15vw_-_1.5rem)))]",
  "max-sm:[&_section_.p-5]:px-[max(6px,min(1.25rem,calc(12.5vw_-_1.25rem)))]",
  "max-sm:[&_section_.px-3]:px-[max(4px,min(0.75rem,calc(7.5vw_-_0.75rem)))]",
  "md:[&_section_.grid-cols-1]:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]",
  "[&_section_.grid-cols-2]:grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))]",
  "[&_section_.justify-between:has(>.tabular-nums)]:flex-wrap [&_section_.justify-between:has(>.tabular-nums)]:gap-x-2",
  "[&_section_span:has(+.tabular-nums)]:grow [&_section_span:has(+.tabular-nums)]:basis-0 [&_section_span:has(+.tabular-nums)]:break-keep",
  "[&_section_span.tabular-nums]:ml-auto [&_section_span.tabular-nums]:break-keep [&_section_span.tabular-nums]:text-right [&_section_span.tabular-nums]:[overflow-wrap:anywhere]",
].join(" ");
