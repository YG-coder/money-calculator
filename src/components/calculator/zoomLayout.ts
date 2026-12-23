// 글자를 크게 확대했을 때의 배치. 앞부분은 모든 페이지가 함께 쓰는 여백·예시 카드·표이고,
// 뒷부분은 취득세·실투자금·DSR 페이지에서만 덧씌우는 배치다.
//
// 글자를 크게 키우면 rem 단위인 여백도 함께 커져 휴대폰에서 금액 자리가 먼저 사라진다.
// 아래 값은 기본 글자 크기(폭 320px 이상)에서는 원래 여백과 같고, 글자가 커질수록 여백만 최소 4~8px 까지 양보한다.
// (화면을 200% 확대해 본문 폭이 320px 보다 좁아지면 그 비율만큼 더 줄어든다.)
// 글자 크기는 줄이지 않는다.

/** 페이지 바깥 좌우 여백 (원래 px-4) */
export const PAGE_X = "max-sm:px-[max(min(8px,2.5vw),min(1rem,calc(10vw_-_1rem)))]";

/** 본문 상자의 좌우 여백 (원래 p-8, p-6, p-5, p-4). 상자 안의 긴 낱말은 한 줄에 안 들어갈 때만 그 안에서 접힌다. */
export const BOX_X_8 = "break-words max-sm:px-[max(min(6px,1.875vw),min(2rem,calc(20vw_-_2rem)))]";
export const BOX_X_6 = "break-words max-sm:px-[max(min(4px,1.875vw),min(1.5rem,calc(15vw_-_1.5rem)))]";
export const BOX_X_5 = "break-words max-sm:px-[max(min(6px,1.875vw),min(1.25rem,calc(12.5vw_-_1.25rem)))]";
export const BOX_X_4 = "break-words max-sm:px-[max(min(6px,1.875vw),min(1rem,calc(10vw_-_1rem)))]";

/**
 * 계산기 상자 안에서 입력칸 두 개를 나란히 둔 줄(grid-cols-2). 한 칸이 6.25rem 보다 좁아지면 1열로 내려간다.
 * 그보다 좁으면 입력칸이 안쪽 여백보다 작아져 숫자가 보이지 않고 화면 밖으로 넘친다.
 */
export const INPUT_COLUMNS =
  "[&_.grid-cols-2:has(>*_input:not([type=radio]))]:grid-cols-[repeat(auto-fit,minmax(min(100%,max(6.25rem,calc(50%_-_0.5rem))),1fr))]";

/**
 * 계산기 상자 안의 결과. 기본 배치는 그대로 두고, 금액이 들어가지 않을 때만 바꾼다.
 * - 결과 카드(ResultCard) 줄: 원래 열 수를 지키다가, 금액이 카드 한 줄에 들어가지 않으면 카드가 넓어지며 다음 카드가 아래로 내려간다.
 *   이름과 설명문은 폭 계산에서 빼고(contain) 금액(text-2xl)의 폭만 기준으로 삼는다.
 * - 이름과 금액을 나란히 둔 줄: 이름이 먼저 줄바꿈되고, 그래도 모자라면 금액이 아래 줄 오른쪽으로 내려간다.
 */
export const RESULTS_LAYOUT = [
  "[&_.grid:has(>.result-card)]:flex [&_.grid:has(>.result-card)]:flex-wrap",
  "[&_.grid>.result-card]:min-w-fit [&_.grid>.result-card]:grow [&_.grid:not(.grid-cols-2)>.result-card]:basis-full",
  "[&_.grid-cols-2>.result-card]:basis-[calc(50%_-_0.375rem)]",
  "sm:[&_.grid[class*=grid-cols-2]>.result-card]:basis-[calc(50%_-_0.375rem)]",
  "sm:[&_.grid[class*=grid-cols-3]>.result-card]:basis-[calc((100%_-_1.5rem)/3)]",
  "sm:[&_.grid-cols-2[class*=grid-cols-4]>.result-card]:basis-[calc((100%_-_2.25rem)/4)]",
  "lg:[&_.grid[class*=grid-cols-4]>.result-card]:basis-[calc((100%_-_2.25rem)/4)]",
  "[&_.grid>.result-card_.text-2xl]:break-keep [&_.grid>.result-card_.text-2xl]:[overflow-wrap:anywhere] [&_.grid>.result-card_p:not(.text-2xl)]:[contain:inline-size]",
  "[&_.justify-between:has(>:is(span,dd).tabular-nums)]:flex-wrap [&_.justify-between:has(>:is(span,dd).tabular-nums)]:gap-x-2",
  "[&_.justify-between>:is(span,dt):has(+.tabular-nums)]:grow [&_.justify-between>:is(span,dt):has(+.tabular-nums)]:basis-0 [&_.justify-between>:is(span,dt):has(+.tabular-nums)]:break-keep",
  "[&_.justify-between>:is(span,dd).tabular-nums]:ml-auto [&_.justify-between>:is(span,dd).tabular-nums]:break-keep [&_.justify-between>:is(span,dd).tabular-nums]:text-right",
].join(" ");

/**
 * CalcShell 의 '계산 예시' 전체. 기본 글자 크기의 배치는 그대로 두고, 들어가지 않을 때만 아래 순서로 바꾼다.
 * 1) 항목 이름이 낱말 단위로 줄바꿈된다. 2) 금액이 아래 줄 오른쪽으로 내려간다.
 * 3) 입력값 한 칸이 6.5rem 보다 좁으면 입력값이, 예시 카드가 20rem 보다 좁으면 카드가 1열이 된다.
 * 금액은 숫자와 단위 사이에서 갈라지지 않는다. 숫자가 없는 값(문장)은 원래 배치를 따른다.
 */
export const EXAMPLES_LAYOUT = [
  "md:[&_.examples]:grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]",
  "[&_.inputs]:grid-cols-[repeat(auto-fill,minmax(min(100%,6.5rem),1fr))]",
  "[&_.item]:flex-wrap [&_.item]:gap-x-1 [&_.item>:first-child]:grow [&_.item>:first-child]:basis-0 [&_.item>:first-child]:break-keep",
  "[&_.item>.tabular-nums]:ml-auto [&_.item>.tabular-nums]:break-keep [&_.item>.tabular-nums]:text-right [&_.item>.tabular-nums]:[overflow-wrap:anywhere]",
].join(" ");

/** 금액이 든 표를 감싼 가로 스크롤 상자. 칸 안의 금액과 낱말이 갈라지지 않고, 좁으면 표만 가로로 스크롤된다. */
export const AMOUNT_TABLE = "overflow-x-auto [&_:is(td,th)]:break-keep";

/** 페이지와 계산기 상자의 좌우 여백 (원래 px-4, p-6) */
const PAGE_PX =
  "max-sm:[&>.max-w-6xl]:px-[max(min(8px,2.5vw),min(1rem,calc(10vw_-_1rem)))] max-sm:[&_.max-w-3xl>.p-6]:px-[max(min(4px,1.875vw),min(1.5rem,calc(15vw_-_1.5rem)))]";

/** 입력 항목 이름과 선택 버튼의 글자는 낱말 단위로 줄바꿈한다. 낱말 하나도 안 들어갈 때만 그 안에서 접힌다. */
const WHOLE_WORDS =
  "[&_label]:break-keep [&_label]:[overflow-wrap:anywhere] [&_button]:break-keep [&_button]:[overflow-wrap:anywhere]";

/**
 * DSR 페이지 전체를 감싸는 배치.
 * 선택 버튼은 2열이고, 한 칸이 5.5rem 보다 좁아지면('주택담보대출'처럼 여섯 글자가 한 줄에 안 들어가면) 1열로 내려간다.
 */
export const DSR_PAGE_LAYOUT = `${PAGE_PX} ${WHOLE_WORDS} [&_h1]:break-keep [&_[role=group]>.grid]:grid-cols-[repeat(auto-fit,minmax(min(100%,max(5.5rem,calc(50%-0.25rem))),1fr))]`;

/** 계산기 안쪽 상자의 좌우 여백 (원래 p-4, p-3) */
export const BOX_PX_4 = "max-sm:px-[max(6px,min(1rem,calc(10vw_-_1rem)))]";
export const BOX_PX_3 = "max-sm:px-[max(4px,min(0.75rem,calc(7.5vw_-_0.75rem)))]";

/**
 * 입력칸 두 개를 나란히 둔 줄. 한 칸이 8rem 보다 좁아지면(다섯 자리 숫자와 단위가 함께 보이지 않으면) 1열로 내려간다.
 * INPUT_PAIR_FROM_SM 은 원래 640px 부터 2열이던 줄에 쓴다.
 */
export const INPUT_PAIR = "grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,max(8rem,calc(50%_-_0.375rem))),1fr))]";
export const INPUT_PAIR_FROM_SM =
  "grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,max(8rem,calc(50%_-_0.375rem))),1fr))]";

/**
 * 선택지 두 개를 나란히 둔 줄. 글자는 낱글자로 갈라지지 않고, 나란히 들어가지 않으면 세로 1열로 내려간다.
 * 안의 글자는 가운데 정렬이라 좌우 여백을 줄여도 기본 화면의 모양은 같다.
 */
export const CHOICE_ROW = "flex flex-wrap gap-3 [&>*]:min-w-fit [&>*]:flex-1 [&>*]:whitespace-nowrap";

/** 카드 좌우 여백 (원래 px-5) */
export const CARD_PX = "max-sm:px-[max(min(6px,1.875vw),min(1.25rem,calc(12.5vw_-_1.25rem)))]";
const CARD_PX_CHILDREN = "max-sm:[&>*]:px-[max(min(6px,1.875vw),min(1.25rem,calc(12.5vw_-_1.25rem)))]";

/**
 * 결과 카드 한 줄. 640px 미만은 1열, 이상은 2열이다. 2열에서 금액이 카드 안 한 줄에 들어가지 않으면(큰 금액·글자 확대)
 * 카드가 금액 길이만큼 넓어져 그 줄만 1열로 내려간다. 카드가 하나면 전체 폭을 쓴다.
 */
export const CARD_ROW = `${CARD_PX_CHILDREN} flex flex-wrap gap-3 [&_p]:break-keep [&_p]:[overflow-wrap:anywhere] [&>*]:min-w-fit [&>*]:grow [&>*]:basis-full sm:[&>*]:basis-[calc(50%-0.375rem)]`;

/**
 * DSR 결과 카드 한 줄. 640px 이상 2열은 그대로 두고, 금액이 한 칸에 들어가지 않을 때만 1열로 내려간다.
 * 설명문이 길어도 열이 바뀌지 않도록, 이름과 설명문은 폭 계산에서 빼고(contain) 금액(text-2xl)의 폭만 기준으로 삼는다.
 */
export const DSR_CARD_ROW = `${CARD_PX_CHILDREN} flex flex-wrap gap-3 [&_.text-2xl]:break-keep [&_.text-2xl]:[overflow-wrap:anywhere] [&_p:not(.text-2xl)]:[contain:inline-size] [&>*]:min-w-fit [&>*]:grow [&>*]:basis-full sm:[&>*]:basis-[calc(50%-0.375rem)]`;

/**
 * 페이지 전체를 감싸는 배치.
 * '계산 예시'의 금액("20,000만원")은 숫자와 단위로 갈라지지 않는다. 입력값 칸은 한 칸이 9rem 보다, 예시 카드는 20rem 보다 좁아지면
 * 1열로 내려간다. 자리가 모자라면 항목 이름이 먼저 줄바꿈되고, 그래도 모자라면 금액이 아래 줄 오른쪽으로 내려간다.
 */
export const HOUSING_PAGE_LAYOUT = [
  PAGE_PX,
  WHOLE_WORDS,
  "max-sm:[&_section_.p-5]:px-[max(6px,min(1.25rem,calc(12.5vw_-_1.25rem)))]",
  "max-sm:[&_section_.px-3]:px-[max(4px,min(0.75rem,calc(7.5vw_-_0.75rem)))]",
  "md:[&_section_.grid-cols-1]:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]",
  "[&_section_.grid-cols-2]:grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))]",
  "[&_section_.justify-between:has(>.tabular-nums)]:flex-wrap [&_section_.justify-between:has(>.tabular-nums)]:gap-x-2",
  "[&_section_span:has(+.tabular-nums)]:grow [&_section_span:has(+.tabular-nums)]:basis-0 [&_section_span:has(+.tabular-nums)]:break-keep",
  "[&_section_span.tabular-nums]:ml-auto [&_section_span.tabular-nums]:break-keep [&_section_span.tabular-nums]:text-right [&_section_span.tabular-nums]:[overflow-wrap:anywhere]",
].join(" ");
