"use client";

import { useState } from "react";
import { useCalcState, type FieldDef } from "@/hooks/useCalcState";
import {
  hasFieldError,
  hasMissingInput,
  readNum,
  readRaw,
} from "@/lib/calcInput";
import { formatKRW } from "@/lib/loan";
import {
  addDays,
  calcDailyBudget,
  daysBetween,
  formatKoreanDay,
  parseCalendarDate,
  toYmd,
  ymdToInputValue,
  type CalendarDate,
} from "@/lib/living";
import InputField from "@/components/calculator/InputField";
import DateField from "@/components/calculator/DateField";
import ResultCard from "@/components/calculator/ResultCard";

/** 원 단위 입력의 상식적인 상한. 초과하면 오타로 보고 안내한다. */
const MAX_WON = 10_000_000_000; // 100억원

/** 월급일까지 이보다 길면 날짜를 잘못 고른 것으로 본다. */
const MAX_DAYS = 366;

const overLimit = (v: string) =>
  v && Number(v) > MAX_WON ? "금액을 다시 확인해주세요" : undefined;

const notADate = (v: string) =>
  v && !parseCalendarDate(v) ? "날짜를 다시 확인해주세요" : undefined;

const REQUIRED_KEYS = ["balance", "base", "pay", "scheduled", "reserve"];

/** 이 기기의 오늘 날짜. 통장 잔액을 확인하는 사람의 달력 기준이다. */
function todayOnThisDevice(): CalendarDate {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

/**
 * 기준일의 기본값은 오늘이다. 기본값이 있는 필드는 주소에 항상 기록되므로,
 * 결과 주소를 다른 날 다시 열어도 계산한 날의 기준일이 그대로 남는다.
 * 날짜는 주소에 YYYYMMDD 숫자로 담는다.
 */
function makeFields(todayYmd: string): FieldDef[] {
  return [
    { key: "balance", kind: "integer", defaultValue: "", validate: overLimit },
    { key: "base", kind: "integer", defaultValue: todayYmd, validate: notADate },
    { key: "pay", kind: "integer", defaultValue: "", validate: notADate },
    { key: "scheduled", kind: "integer", defaultValue: "", validate: overLimit },
    { key: "reserve", kind: "integer", defaultValue: "", validate: overLimit },
  ];
}

export default function DailyBudgetCalc() {
  // 필드 정의는 처음 한 번만 만든다. 렌더마다 새로 만들면 훅이 주소와 다시 맞추려 든다.
  const [today] = useState(todayOnThisDevice);
  const [fields] = useState(() => makeFields(toYmd(today)));
  const { state, setValue } = useCalcState(fields);

  const baseDate = parseCalendarDate(readRaw(state, "base"));
  const payDate = parseCalendarDate(readRaw(state, "pay"));

  /** 입력값에 오류 표시가 있으면 계산을 진행하지 않는다. */
  const hasInputError = hasFieldError(state);
  const missing = hasMissingInput(state, REQUIRED_KEYS);

  const days = baseDate && payDate ? daysBetween(baseDate, payDate) : null;
  const tooFar = days !== null && days > MAX_DAYS;

  // 덧셈·뺄셈과 나눗셈 한 번이라 렌더마다 다시 계산한다.
  const result =
    missing || hasInputError || !baseDate || !payDate || tooFar
      ? null
      : calcDailyBudget({
          balanceWon: readNum(state, "balance"),
          baseDate,
          payDate,
          scheduledWon: readNum(state, "scheduled"),
          reserveWon: readNum(state, "reserve"),
        });

  const setDate = (key: "base" | "pay", iso: string) =>
    setValue(key, iso.replace(/-/g, ""));

  const baseIsToday = baseDate !== null && daysBetween(baseDate, today) === 0;

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">
        계산에 사용하는 금액을 모두 입력하세요. 해당 금액이 없으면 0을 직접 입력해야 합니다.
      </p>

      {/* 입력 기준 — 이미 빠져나간 돈을 두 번 빼지 않도록 */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-bold text-slate-800">입력 기준</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          현재 통장 잔액에는 <strong>기준일에 통장에 찍힌 금액</strong>을
          그대로 넣으세요. 이미 빠져나가 잔액에 반영된 카드값·자동이체는 예정
          출금에 다시 넣지 않습니다. <strong>월급 전에 아직 빠져나가지 않은
          금액만</strong> 넣으세요.
        </p>
      </div>

      <InputField
        label="현재 통장 잔액"
        name="balance"
        value={state.balance?.value ?? ""}
        onChange={(v) => setValue("balance", v)}
        suffix="원"
        inputMode="numeric"
        hint="기준일에 생활비 통장에 남아 있는 금액"
        error={state.balance?.error}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <DateField
            label="기준일"
            name="base"
            value={ymdToInputValue(readRaw(state, "base"))}
            onChange={(v) => setDate("base", v)}
            hint="잔액을 확인한 날. 이 날부터 하루로 셉니다"
            error={state.base?.error}
          />
          {!baseIsToday && (
            <button
              type="button"
              onClick={() => setValue("base", toYmd(today))}
              className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
            >
              오늘 날짜로 바꾸기
            </button>
          )}
        </div>
        <DateField
          label="다음 월급일"
          name="pay"
          value={ymdToInputValue(readRaw(state, "pay"))}
          onChange={(v) => setDate("pay", v)}
          hint="월급이 들어오는 날. 이 날은 세지 않습니다"
          error={state.pay?.error}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InputField
          label="월급 전 예정 출금"
          name="scheduled"
          value={state.scheduled?.value ?? ""}
          onChange={(v) => setValue("scheduled", v)}
          suffix="원"
          inputMode="numeric"
          hint="월급 전에 아직 빠져나갈 카드값·자동이체의 합"
          error={state.scheduled?.error}
        />
        <InputField
          label="남겨 둘 돈"
          name="reserve"
          value={state.reserve?.value ?? ""}
          onChange={(v) => setValue("reserve", v)}
          suffix="원"
          inputMode="numeric"
          hint="월급날까지 쓰지 않고 따로 남길 금액"
          error={state.reserve?.error}
        />
      </div>

      {hasInputError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          입력값에 확인이 필요한 항목이 있어 결과를 표시하지 않았습니다. 위에
          표시된 항목을 수정해 주세요.
        </p>
      )}

      {tooFar && !hasInputError && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          다음 월급일이 기준일에서 1년 넘게 떨어져 있어 계산하지 않았습니다.
          두 날짜의 연도를 확인해 주세요.
        </p>
      )}

      {result?.status === "noDays" && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          다음 월급일이 기준일과 같거나 그보다 앞서 있어{" "}
          <strong>남은 일수가 없습니다.</strong> 하루 예산을 계산하지
          않았습니다. 다음 월급일을 기준일 다음 날 이후로 입력해 주세요.
        </p>
      )}

      {result?.status === "shortage" && baseDate && payDate && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ResultCard
              label="부족액"
              value={formatKRW(result.shortageWon)}
              sub="예정 출금과 남겨 둘 돈이 잔액보다 큽니다"
              danger
            />
            <ResultCard
              label="남은 일수"
              value={`${result.days.toLocaleString("ko-KR")}일`}
              sub={periodText(baseDate, payDate)}
            />
          </div>
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            쓸 수 있는 돈이 남지 않아 하루 예산을 계산하지 않았습니다. 아래
            계산 과정의 금액을 확인해 주세요.
          </p>
          <Breakdown
            balanceWon={readNum(state, "balance")}
            scheduledWon={readNum(state, "scheduled")}
            reserveWon={readNum(state, "reserve")}
          />
        </div>
      )}

      {result?.status === "ok" && baseDate && payDate && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ResultCard
              label="쓸 수 있는 총액"
              value={formatKRW(result.availableWon)}
              sub="잔액 − 예정 출금 − 남겨 둘 돈"
            />
            <ResultCard
              label="남은 일수"
              value={`${result.days.toLocaleString("ko-KR")}일`}
              sub={periodText(baseDate, payDate)}
            />
          </div>
          <ResultCard
            label="하루 예산"
            value={formatKRW(result.dailyWon)}
            sub={`쓸 수 있는 총액 ÷ ${result.days.toLocaleString("ko-KR")}일 · 원 미만 버림`}
            highlight
          />

          {result.leftoverWon > 0 && (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              하루 예산대로 쓰면 월급일 전날까지{" "}
              <strong>{formatKRW(result.leftoverWon)}</strong>이 남습니다. 원
              미만을 버렸기 때문입니다.
            </p>
          )}

          <Breakdown
            balanceWon={readNum(state, "balance")}
            scheduledWon={readNum(state, "scheduled")}
            reserveWon={readNum(state, "reserve")}
          />

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500">
            <p>
              · 남은 일수는 <strong>기준일을 포함하고 월급일을 뺀</strong>{" "}
              날짜 수입니다. 월급일 당일은 새 월급으로 쓰는 날로 봅니다.
            </p>
            <p>
              · 하루 예산은 남은 기간에 똑같이 나눈 금액입니다. 요일이나 약속에
              따라 달라지는 지출은 반영하지 않습니다.
            </p>
            <p>
              · 입력한 금액만으로 계산한 참고용 결과입니다. 이 금액이 적절한지
              판단하거나 소비 수준을 권하지 않습니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function periodText(baseDate: CalendarDate, payDate: CalendarDate): string {
  const lastDay = addDays(payDate, -1);
  return `${formatKoreanDay(baseDate)}부터 ${formatKoreanDay(lastDay)}까지 · 월급일 제외`;
}

function Breakdown({
  balanceWon,
  scheduledWon,
  reserveWon,
}: {
  balanceWon: number;
  scheduledWon: number;
  reserveWon: number;
}) {
  const availableWon = balanceWon - scheduledWon - reserveWon;
  const rows = [
    { label: "현재 통장 잔액", value: formatKRW(balanceWon) },
    { label: "월급 전 예정 출금", value: `− ${formatKRW(scheduledWon)}` },
    { label: "남겨 둘 돈", value: `− ${formatKRW(reserveWon)}` },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="mb-2 text-sm font-bold text-slate-800">계산 과정</p>
      <dl className="space-y-1.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-slate-800">
              {row.value}
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-slate-100 pt-1.5">
          <dt className="font-semibold text-slate-700">
            {availableWon < 0 ? "부족액" : "쓸 수 있는 총액"}
          </dt>
          <dd
            className={`shrink-0 font-bold tabular-nums ${
              availableWon < 0 ? "text-red-600" : "text-slate-900"
            }`}
          >
            {formatKRW(Math.abs(availableWon))}
          </dd>
        </div>
      </dl>
    </div>
  );
}
