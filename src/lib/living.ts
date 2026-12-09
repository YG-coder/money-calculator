// src/lib/living.ts
// 생활비 허브 계산 엔진 — 순수 함수만. React·Next 의존 없음.
//
// 이 파일의 계산은 사칙연산과 날짜 차이만 쓴다. 세율·요율 같은 제도 수치가 없으므로
// policy 모듈을 쓰지 않는다. 유가·교통 요금은 엔진에 두지 않고 화면에서 받는다.
// (화면의 예시값은 CommuteCostCalc 에 있고, 엔진은 받은 값만 계산한다.)
//
// 금액은 모두 원 단위 정수로 받는다. 금액으로 성립하지 않는 입력(NaN·음수·소수)은
// 0 으로 바꿔 계산하지 않고 null 을 돌려준다.

// ─────────────────────────────────────────────
// 공통
// ─────────────────────────────────────────────

const isWon = (v: number) => Number.isSafeInteger(v) && v >= 0;

/** 달력 날짜. 시간대와 무관하게 연·월·일만 다룬다. */
export interface CalendarDate {
  year: number;
  month: number; // 1~12
  day: number; // 1~31
}

/**
 * "YYYYMMDD" 또는 "YYYY-MM-DD" 를 달력 날짜로 읽는다. 실제로 존재하는 날짜만 통과시킨다.
 * (2026-02-30 처럼 Date 가 다음 달로 넘겨 버리는 값은 null)
 */
export function parseCalendarDate(text: string): CalendarDate | null {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(text.trim());
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2000 || year > 2100) return null;

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 달력 날짜 → "YYYYMMDD" (주소에 담는 형태) */
export function toYmd(d: CalendarDate): string {
  return `${d.year}${pad2(d.month)}${pad2(d.day)}`;
}

/** 달력 날짜 → "YYYY-MM-DD" (날짜 입력란의 값) */
export function toIsoDay(d: CalendarDate): string {
  return `${d.year}-${pad2(d.month)}-${pad2(d.day)}`;
}

/**
 * 두 날짜 사이의 일수 (to − from). 같은 날이면 0, to 가 앞서면 음수.
 * UTC 자정끼리 빼므로 서머타임·시간대에 따라 하루가 어긋나지 않는다.
 */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / 86_400_000);
}

/**
 * 주소에 담긴 "YYYYMMDD" 를 날짜 입력란의 값 "YYYY-MM-DD" 로 바꾼다. 날짜로 맞는지는 보지 않는다.
 *
 * ⚠️ 여기서 유효성을 걸러 "" 을 돌려주면 안 된다. 키보드로 연도를 치는 동안 브라우저는
 *    2 → 0002, 20 → 0020 처럼 자릿수가 덜 찬 날짜를 값으로 준다. 그 값을 "" 로 되돌려 주면
 *    입력란이 통째로 지워져 날짜를 끝까지 칠 수 없다. 잘못된 날짜는 오류 문구로만 알린다.
 */
export function ymdToInputValue(ymd: string): string {
  return /^\d{8}$/.test(ymd)
    ? `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`
    : "";
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 달력 날짜 → "12월 9일(수)" */
export function formatKoreanDay(d: CalendarDate): string {
  const weekday = WEEKDAYS[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()];
  return `${d.month}월 ${d.day}일(${weekday})`;
}

/** 달력 날짜에 일수를 더한다. 음수면 그만큼 앞선 날짜 */
export function addDays(d: CalendarDate, days: number): CalendarDate {
  const moved = new Date(Date.UTC(d.year, d.month - 1, d.day + days));
  return {
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    day: moved.getUTCDate(),
  };
}

// ─────────────────────────────────────────────
// 1. 월급날까지 하루 생활비
//
//   쓸 수 있는 총액 = 현재 잔액 − 월급 전 예정 출금 − 남겨 둘 돈
//   남은 일수       = 월급일 − 기준일  (기준일 포함, 월급일 제외)
//   하루 예산       = 쓸 수 있는 총액 ÷ 남은 일수, 원 미만 버림
//
//   ⚠️ 하루 예산은 반올림하지 않고 내린다. 올리면 매일 예산대로 써도
//      월급일 전에 돈이 모자랄 수 있다.
// ─────────────────────────────────────────────

export interface DailyBudgetInput {
  balanceWon: number;
  baseDate: CalendarDate;
  payDate: CalendarDate;
  /** 월급 전에 아직 빠져나갈 카드값·자동이체. 이미 출금된 금액은 넣지 않는다 */
  scheduledWon: number;
  /** 쓰지 않고 남겨 둘 돈 */
  reserveWon: number;
}

export type DailyBudgetResult =
  | {
      status: "ok";
      availableWon: number;
      days: number;
      /** 원 미만을 버린 하루 예산 */
      dailyWon: number;
      /** 하루 예산대로 썼을 때 월급일 전날까지 남는 자투리 (0 이상, 남은 일수 미만) */
      leftoverWon: number;
    }
  | {
      /** 예정 출금과 남겨 둘 돈이 잔액보다 크다 */
      status: "shortage";
      shortageWon: number;
      days: number;
    }
  | {
      /** 월급일이 기준일과 같거나 앞선다. 나눌 일수가 없다 */
      status: "noDays";
      availableWon: number;
    };

export function calcDailyBudget(
  input: DailyBudgetInput,
): DailyBudgetResult | null {
  const { balanceWon, baseDate, payDate, scheduledWon, reserveWon } = input;
  if (!isWon(balanceWon) || !isWon(scheduledWon) || !isWon(reserveWon)) {
    return null;
  }

  const days = daysBetween(baseDate, payDate);
  if (!Number.isFinite(days)) return null;

  const availableWon = balanceWon - scheduledWon - reserveWon;

  if (days <= 0) return { status: "noDays", availableWon };
  if (availableWon < 0) {
    return { status: "shortage", shortageWon: -availableWon, days };
  }

  const dailyWon = Math.floor(availableWon / days);
  return {
    status: "ok",
    availableWon,
    days,
    dailyWon,
    leftoverWon: availableWon - dailyWon * days,
  };
}

// ─────────────────────────────────────────────
// 2. 자가용·대중교통 출퇴근비 비교 (월 기준)
//
//   자가용을 탄 날 수 = 월 출근일 − 대중교통으로 바꾼 날 수
//   연료비   = 편도 거리 × 2 × 자가용을 탄 날 수 ÷ 연비 × 유가   (원 미만 반올림)
//   통행료   = 하루 왕복 통행료 × 자가용을 탄 날 수
//   대중교통 = 편도 요금 × 2 × 대중교통을 탄 날 수
//   주차비   = 주차 방식에 따라 다르다 (아래)
//
//   주차비가 결과를 가른다.
//     · 일일 주차 : 차를 탄 날만 낸다.
//     · 월 주차권 : 차를 며칠 덜 타도 전액이 남는다. 그래서 "해지할 수 있는가"를
//                   사용자가 고른다.
//         유지 → 대중교통만 타는 달에도 월 주차권 값이 그대로 든다.
//         해지 → 월 주차권 값은 빠지고, 차를 타는 날은 일일 주차비를 낸다.
//
//   자동차세·보험료는 넣지 않는다. 차를 계속 보유한다는 조건에서는
//   출퇴근 수단을 바꿔도 달라지지 않는 돈이기 때문이다.
//   소모품·정비비·감가처럼 주행거리에 따라 달라지는 비용도 이 계산에는 없다.
// ─────────────────────────────────────────────

export type ParkingPlan =
  | { kind: "none" }
  | { kind: "daily"; dailyFeeWon: number }
  | {
      kind: "monthly";
      monthlyFeeWon: number;
      /**
       * 차를 덜 탈 때 월 주차권을 어떻게 하는가.
       *   keep   — 그대로 낸다 (이미 냈거나 해지할 수 없다)
       *   cancel — 사지 않는다. 차를 타는 날은 일일 주차비를 낸다
       */
      whenLessDriving:
        | { kind: "keep" }
        | { kind: "cancel"; dailyFeeWon: number };
    };

export interface CommuteInput {
  /** 편도 거리 (km) */
  oneWayKm: number;
  /** 월 출근일 */
  workDays: number;
  /** 실연비 (km/L) */
  kmPerLiter: number;
  /** 유가 (원/L) */
  fuelPriceWon: number;
  /** 하루 왕복 통행료 (원) */
  tollPerDayWon: number;
  parking: ParkingPlan;
  /** 환승을 포함한 편도 대중교통 요금 (원) */
  transitOneWayWon: number;
  /** 대중교통으로 바꿀 출근일 수 */
  transitDays: number;
}

export interface CommuteScenario {
  /** 자가용을 탄 날 수 */
  carDays: number;
  /** 대중교통을 탄 날 수 */
  transitDays: number;
  fuelWon: number;
  parkingWon: number;
  tollWon: number;
  transitWon: number;
  totalWon: number;
  /** 전부 자가용일 때 − 이 경우. 양수면 절약, 음수면 추가 지출, 0 이면 같음 */
  savingWon: number;
}

export interface CommuteResult {
  allCar: CommuteScenario;
  allTransit: CommuteScenario;
  partial: CommuteScenario;
}

export type CommuteError =
  | "invalid" // 숫자로 성립하지 않는 입력
  | "zeroEfficiency" // 연비 0 — 연료비를 나눌 수 없다
  | "noWorkDays" // 월 출근일 0
  | "transitDaysOver"; // 바꿀 날 수가 월 출근일보다 많다

export type CommuteOutcome =
  | { status: "ok"; result: CommuteResult }
  | { status: "error"; reason: CommuteError };

const isCount = (v: number) => Number.isSafeInteger(v) && v >= 0;
const isMeasure = (v: number) => Number.isFinite(v) && v >= 0;

function parkingFor(
  plan: ParkingPlan,
  carDays: number,
  workDays: number,
): number {
  if (plan.kind === "none") return 0;
  if (plan.kind === "daily") return plan.dailyFeeWon * carDays;

  // 월 주차권 — 평소처럼 전부 차로 다니는 달은 월 주차권을 쓴다.
  if (carDays === workDays) return plan.monthlyFeeWon;
  if (plan.whenLessDriving.kind === "keep") return plan.monthlyFeeWon;
  return plan.whenLessDriving.dailyFeeWon * carDays;
}

function parkingIsValid(plan: ParkingPlan): boolean {
  if (plan.kind === "none") return true;
  if (plan.kind === "daily") return isWon(plan.dailyFeeWon);
  if (!isWon(plan.monthlyFeeWon)) return false;
  return (
    plan.whenLessDriving.kind === "keep" ||
    isWon(plan.whenLessDriving.dailyFeeWon)
  );
}

export function calcCommuteCost(input: CommuteInput): CommuteOutcome {
  const {
    oneWayKm,
    workDays,
    kmPerLiter,
    fuelPriceWon,
    tollPerDayWon,
    parking,
    transitOneWayWon,
    transitDays,
  } = input;

  if (
    !isMeasure(oneWayKm) ||
    !isCount(workDays) ||
    !isMeasure(kmPerLiter) ||
    !isWon(fuelPriceWon) ||
    !isWon(tollPerDayWon) ||
    !isWon(transitOneWayWon) ||
    !isCount(transitDays) ||
    !parkingIsValid(parking)
  ) {
    return { status: "error", reason: "invalid" };
  }
  if (workDays === 0) return { status: "error", reason: "noWorkDays" };
  if (kmPerLiter === 0) return { status: "error", reason: "zeroEfficiency" };
  if (transitDays > workDays) {
    return { status: "error", reason: "transitDaysOver" };
  }

  const scenario = (daysOnTransit: number): Omit<CommuteScenario, "savingWon"> => {
    const carDays = workDays - daysOnTransit;
    const fuelWon = Math.round(
      ((oneWayKm * 2 * carDays) / kmPerLiter) * fuelPriceWon,
    );
    const parkingWon = parkingFor(parking, carDays, workDays);
    const tollWon = tollPerDayWon * carDays;
    const transitWon = transitOneWayWon * 2 * daysOnTransit;
    return {
      carDays,
      transitDays: daysOnTransit,
      fuelWon,
      parkingWon,
      tollWon,
      transitWon,
      totalWon: fuelWon + parkingWon + tollWon + transitWon,
    };
  };

  const car = scenario(0);
  const withSaving = (s: Omit<CommuteScenario, "savingWon">): CommuteScenario => ({
    ...s,
    savingWon: car.totalWon - s.totalWon,
  });

  return {
    status: "ok",
    result: {
      allCar: withSaving(car),
      allTransit: withSaving(scenario(workDays)),
      partial: withSaving(scenario(transitDays)),
    },
  };
}
