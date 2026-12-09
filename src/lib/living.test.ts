import { describe, expect, it } from "vitest";
import {
  addDays,
  calcCommuteCost,
  calcDailyBudget,
  daysBetween,
  formatKoreanDay,
  parseCalendarDate,
  toIsoDay,
  toYmd,
  ymdToInputValue,
  type CommuteInput,
  type ParkingPlan,
} from "./living";

const day = (text: string) => {
  const parsed = parseCalendarDate(text);
  if (!parsed) throw new Error(`날짜가 아님: ${text}`);
  return parsed;
};

describe("달력 날짜", () => {
  it("YYYYMMDD 와 YYYY-MM-DD 를 같은 날짜로 읽는다", () => {
    expect(parseCalendarDate("20261209")).toEqual({ year: 2026, month: 12, day: 9 });
    expect(parseCalendarDate("2026-12-09")).toEqual({ year: 2026, month: 12, day: 9 });
    expect(toYmd(day("2026-12-09"))).toBe("20261209");
    expect(toIsoDay(day("20261209"))).toBe("2026-12-09");
  });

  it("입력 도중의 날짜는 지우지 않고 입력란에 그대로 돌려준다", () => {
    // 연도를 2 → 20 → 202 → 2026 으로 치는 동안 브라우저가 주는 값
    for (const typing of ["00021209", "00201209", "02021209", "20261209"]) {
      expect(ymdToInputValue(typing)).toBe(
        `${typing.slice(0, 4)}-${typing.slice(4, 6)}-${typing.slice(6)}`,
      );
    }
    expect(parseCalendarDate("00021209")).toBeNull(); // 계산에는 쓰지 않는다
    expect(ymdToInputValue("")).toBe("");
    expect(ymdToInputValue("2026129")).toBe("");
  });

  it("존재하지 않는 날짜는 다음 달로 넘기지 않고 거부한다", () => {
    for (const bad of ["20260230", "20261301", "20260001", "20261232", "2026129", "abc", "", "19991231", "21010101"]) {
      expect(parseCalendarDate(bad), bad).toBeNull();
    }
    expect(parseCalendarDate("20280229")).not.toBeNull(); // 윤년
    expect(parseCalendarDate("20270229")).toBeNull();
  });

  it("일수는 기준일을 포함하고 월급일을 뺀다", () => {
    expect(daysBetween(day("20261209"), day("20261221"))).toBe(12);
    expect(daysBetween(day("20261216"), day("20261221"))).toBe(5);
    expect(daysBetween(day("20261209"), day("20261209"))).toBe(0);
    expect(daysBetween(day("20261221"), day("20261209"))).toBe(-12);
    // 달·해·윤일을 넘어가도 하루씩 센다
    expect(daysBetween(day("20261225"), day("20270110"))).toBe(16);
    expect(daysBetween(day("20280225"), day("20280305"))).toBe(9);
  });
});

describe("날짜 표기", () => {
  it("요일을 함께 적는다", () => {
    expect(formatKoreanDay(day("20261209"))).toBe("12월 9일(수)");
    expect(formatKoreanDay(day("20261221"))).toBe("12월 21일(월)");
  });

  it("월급일 전날은 달과 해를 넘어가도 맞다", () => {
    expect(addDays(day("20261221"), -1)).toEqual({ year: 2026, month: 12, day: 20 });
    expect(addDays(day("20270101"), -1)).toEqual({ year: 2026, month: 12, day: 31 });
    expect(addDays(day("20280301"), -1)).toEqual({ year: 2028, month: 2, day: 29 });
  });
});

describe("월급날까지 하루 생활비", () => {
  it("블로그 사례 1 — 12/9 기준, 잔액 36만, 예정 출금 12만", () => {
    expect(
      calcDailyBudget({
        balanceWon: 360_000,
        baseDate: day("20261209"),
        payDate: day("20261221"),
        scheduledWon: 120_000,
        reserveWon: 0,
      }),
    ).toEqual({ status: "ok", availableWon: 240_000, days: 12, dailyWon: 20_000, leftoverWon: 0 });
  });

  it("블로그 사례 2 — 12/16 기준, 잔액 20만, 예정 출금 12만은 아직 안 나감", () => {
    expect(
      calcDailyBudget({
        balanceWon: 200_000,
        baseDate: day("20261216"),
        payDate: day("20261221"),
        scheduledWon: 120_000,
        reserveWon: 0,
      }),
    ).toEqual({ status: "ok", availableWon: 80_000, days: 5, dailyWon: 16_000, leftoverWon: 0 });
  });

  it("하루 예산은 원 미만을 버리고, 버린 만큼을 자투리로 돌려준다", () => {
    const r = calcDailyBudget({
      balanceWon: 100_000,
      baseDate: day("20261209"),
      payDate: day("20261216"),
      scheduledWon: 0,
      reserveWon: 0,
    });
    // 100,000 ÷ 7 = 14,285.71…
    expect(r).toEqual({ status: "ok", availableWon: 100_000, days: 7, dailyWon: 14_285, leftoverWon: 5 });
    if (r?.status === "ok") expect(r.dailyWon * r.days + r.leftoverWon).toBe(r.availableWon);
  });

  it("남겨 둘 돈도 쓸 수 있는 총액에서 뺀다", () => {
    expect(
      calcDailyBudget({
        balanceWon: 360_000,
        baseDate: day("20261209"),
        payDate: day("20261221"),
        scheduledWon: 120_000,
        reserveWon: 60_000,
      }),
    ).toMatchObject({ status: "ok", availableWon: 180_000, dailyWon: 15_000 });
  });

  it("예정 출금과 남겨 둘 돈이 잔액보다 크면 부족액을 낸다", () => {
    expect(
      calcDailyBudget({
        balanceWon: 100_000,
        baseDate: day("20261209"),
        payDate: day("20261221"),
        scheduledWon: 120_000,
        reserveWon: 30_000,
      }),
    ).toEqual({ status: "shortage", shortageWon: 50_000, days: 12 });
  });

  it("쓸 수 있는 돈이 딱 0원이면 부족이 아니라 하루 0원이다", () => {
    expect(
      calcDailyBudget({
        balanceWon: 120_000,
        baseDate: day("20261209"),
        payDate: day("20261221"),
        scheduledWon: 120_000,
        reserveWon: 0,
      }),
    ).toEqual({ status: "ok", availableWon: 0, days: 12, dailyWon: 0, leftoverWon: 0 });
  });

  it("월급일이 기준일과 같거나 앞서면 나누지 않는다", () => {
    for (const pay of ["20261209", "20261208", "20251221"]) {
      const r = calcDailyBudget({
        balanceWon: 360_000,
        baseDate: day("20261209"),
        payDate: day(pay),
        scheduledWon: 120_000,
        reserveWon: 0,
      });
      expect(r, pay).toEqual({ status: "noDays", availableWon: 240_000 });
    }
  });

  it("금액으로 성립하지 않는 입력은 0으로 바꾸지 않고 null", () => {
    const base = {
      balanceWon: 360_000,
      baseDate: day("20261209"),
      payDate: day("20261221"),
      scheduledWon: 0,
      reserveWon: 0,
    };
    expect(calcDailyBudget({ ...base, balanceWon: Number.NaN })).toBeNull();
    expect(calcDailyBudget({ ...base, scheduledWon: -1 })).toBeNull();
    expect(calcDailyBudget({ ...base, reserveWon: 0.5 })).toBeNull();
  });
});

describe("자가용·대중교통 출퇴근비 비교", () => {
  const keepPass: ParkingPlan = {
    kind: "monthly",
    monthlyFeeWon: 60_000,
    whenLessDriving: { kind: "keep" },
  };
  const base: CommuteInput = {
    oneWayKm: 20,
    workDays: 20,
    kmPerLiter: 10,
    fuelPriceWon: 1_700,
    tollPerDayWon: 1_000,
    parking: keepPass,
    transitOneWayWon: 1_600,
    transitDays: 5,
  };
  const ok = (input: CommuteInput) => {
    const outcome = calcCommuteCost(input);
    if (outcome.status !== "ok") throw new Error(outcome.reason);
    return outcome.result;
  };

  it("전부 자가용 — 연료 136,000 + 주차 60,000 + 통행료 20,000 = 216,000", () => {
    const { allCar } = ok(base);
    expect(allCar).toEqual({
      carDays: 20,
      transitDays: 0,
      fuelWon: 136_000,
      parkingWon: 60_000,
      tollWon: 20_000,
      transitWon: 0,
      totalWon: 216_000,
      savingWon: 0,
    });
  });

  it("20일 모두 대중교통, 주차권을 사지 않음 — 64,000원, 152,000원 절약", () => {
    const { allTransit } = ok({
      ...base,
      parking: {
        kind: "monthly",
        monthlyFeeWon: 60_000,
        whenLessDriving: { kind: "cancel", dailyFeeWon: 3_000 },
      },
    });
    expect(allTransit).toMatchObject({
      carDays: 0,
      fuelWon: 0,
      parkingWon: 0,
      tollWon: 0,
      transitWon: 64_000,
      totalWon: 64_000,
      savingWon: 152_000,
    });
  });

  it("5일만 대중교통, 주차권 유지 — 193,000원, 23,000원 절약", () => {
    const { partial } = ok(base);
    expect(partial).toEqual({
      carDays: 15,
      transitDays: 5,
      fuelWon: 102_000,
      parkingWon: 60_000,
      tollWon: 15_000,
      transitWon: 16_000,
      totalWon: 193_000,
      savingWon: 23_000,
    });
  });

  it("5일만 대중교통, 주차권 대신 일일 주차 3,000원 — 178,000원, 38,000원 절약", () => {
    const { partial, allCar } = ok({
      ...base,
      parking: {
        kind: "monthly",
        monthlyFeeWon: 60_000,
        whenLessDriving: { kind: "cancel", dailyFeeWon: 3_000 },
      },
    });
    // 전부 자가용인 달은 여전히 월 주차권 기준이다
    expect(allCar.totalWon).toBe(216_000);
    expect(partial).toMatchObject({
      fuelWon: 102_000,
      parkingWon: 45_000,
      tollWon: 15_000,
      transitWon: 16_000,
      totalWon: 178_000,
      savingWon: 38_000,
    });
  });

  it("20일 모두 대중교통, 주차권 6만 유지 — 124,000원", () => {
    const { allTransit } = ok(base);
    expect(allTransit).toMatchObject({
      parkingWon: 60_000,
      transitWon: 64_000,
      totalWon: 124_000,
      savingWon: 92_000,
    });
  });

  it("일일 주차는 차를 탄 날만 낸다", () => {
    const r = ok({ ...base, parking: { kind: "daily", dailyFeeWon: 3_000 } });
    expect(r.allCar.parkingWon).toBe(60_000);
    expect(r.partial.parkingWon).toBe(45_000);
    expect(r.allTransit.parkingWon).toBe(0);
  });

  it("주차비가 없으면 0원", () => {
    const r = ok({ ...base, parking: { kind: "none" } });
    expect(r.allCar.totalWon).toBe(156_000);
    expect(r.allTransit.totalWon).toBe(64_000);
  });

  it("전환 일수 0 — 일부 전환은 전부 자가용과 같다", () => {
    const r = ok({ ...base, transitDays: 0 });
    expect(r.partial).toEqual(r.allCar);
    expect(r.partial.savingWon).toBe(0);
  });

  it("전환 일수 = 전체 출근일 — 일부 전환은 전부 대중교통과 같다", () => {
    const r = ok({ ...base, transitDays: 20 });
    expect(r.partial).toEqual(r.allTransit);
  });

  it("전환 일수가 출근일을 넘으면 계산하지 않는다", () => {
    expect(calcCommuteCost({ ...base, transitDays: 21 })).toEqual({
      status: "error",
      reason: "transitDaysOver",
    });
  });

  it("연비 0 은 나누지 않고 사유를 돌려준다", () => {
    expect(calcCommuteCost({ ...base, kmPerLiter: 0 })).toEqual({
      status: "error",
      reason: "zeroEfficiency",
    });
  });

  it("월 출근일 0", () => {
    expect(calcCommuteCost({ ...base, workDays: 0, transitDays: 0 })).toEqual({
      status: "error",
      reason: "noWorkDays",
    });
  });

  it("두 수단의 비용이 같으면 차이는 0", () => {
    // 자가용 하루: 연료 40km ÷ 10km/L × 1,700원 = 6,800원 / 대중교통 하루: 3,400원 × 2
    const r = ok({
      ...base,
      tollPerDayWon: 0,
      parking: { kind: "none" },
      transitOneWayWon: 3_400,
    });
    expect(r.allCar.totalWon).toBe(136_000);
    expect(r.allTransit.totalWon).toBe(136_000);
    expect(r.allTransit.savingWon).toBe(0);
    expect(r.partial.savingWon).toBe(0);
  });

  it("대중교통이 더 비싸면 차이는 음수(추가 지출)", () => {
    const r = ok({
      ...base,
      tollPerDayWon: 0,
      parking: { kind: "none" },
      transitOneWayWon: 4_000,
    });
    expect(r.allCar.totalWon).toBe(136_000);
    expect(r.allTransit.totalWon).toBe(160_000);
    expect(r.allTransit.savingWon).toBe(-24_000);
    expect(r.partial.savingWon).toBe(-6_000);
  });

  it("연료비는 경우마다 원 단위로 반올림한다", () => {
    // 13km × 2 × 19일 ÷ 11.3km/L × 1,689원 = 73,837.69…
    const r = ok({
      ...base,
      oneWayKm: 13,
      workDays: 19,
      kmPerLiter: 11.3,
      fuelPriceWon: 1_689,
      transitDays: 0,
    });
    expect(r.allCar.fuelWon).toBe(73_838);
  });

  it("숫자로 성립하지 않는 입력", () => {
    for (const bad of [
      { oneWayKm: Number.NaN },
      { workDays: 2.5 },
      { fuelPriceWon: -1 },
      { transitDays: -1 },
      { parking: { kind: "daily", dailyFeeWon: Number.NaN } as ParkingPlan },
    ]) {
      expect(calcCommuteCost({ ...base, ...bad })).toEqual({
        status: "error",
        reason: "invalid",
      });
    }
  });
});
