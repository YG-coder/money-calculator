"use client";

import { useMemo } from "react";
import { hasFieldError } from "@/lib/calcInput";
import { useCalcState } from "@/hooks/useCalcState";
import {
  calcPrepayment,
  formatKRW,
  formatUnit,
  isSupportedPrepaymentMonths,
  MAX_PREPAYMENT_MONTHS,
  MIN_PREPAYMENT_MONTHS,
  PREPAYMENT_MONTHS_RANGE_ERROR,
} from "@/lib/loan";
import InputField from "@/components/calculator/InputField";
import ResultCard from "@/components/calculator/ResultCard";
import SavingBanner from "@/components/calculator/SavingBanner";
import { keepAmounts } from "@/components/calculator/keepAmounts";

const FIELDS = [
  {
    key: "remaining",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) =>
      !v || Number(v) <= 0 ? "잔여 원금을 입력해주세요" : undefined,
  },
  {
    key: "prepay",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) =>
      !v || Number(v) <= 0 ? "중도상환 금액을 입력해주세요" : undefined,
  },
  {
    key: "rate",
    kind: "decimal" as const,
    defaultValue: "",
    validate: (v: string) =>
      !v || Number(v) <= 0 ? "이자율을 입력해주세요" : undefined,
  },
  {
    key: "remMonths",
    kind: "integer" as const,
    defaultValue: "",
    // 계산 함수와 같은 상수·같은 판정(isSupportedPrepaymentMonths). 상한 초과는 입력값을 그대로 두고 오류만 표시한다.
    // URL로 처음 들어온 값도 useCalcState 가 이 검증을 거쳐 초기 상태를 만들므로 첫 화면부터 같은 오류가 보인다.
    validate: (v: string) =>
      !v || Number(v) <= 0
        ? "잔여 기간을 입력해주세요"
        : !isSupportedPrepaymentMonths(Number(v))
          ? PREPAYMENT_MONTHS_RANGE_ERROR
          : undefined,
  },
  {
    key: "feeRate",
    kind: "decimal" as const,
    defaultValue: "1.2",
    validate: (v: string) =>
      !v ? "수수료가 없으면 0을 입력해주세요" : undefined,
  },
];

export default function PrepaymentCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  // 반응성: getWon/getNum은 한 박자 늦는 latestStateRef를 읽으므로,
  // 현재 렌더의 state.raw를 직접 읽는다 (공식은 동일 — 로직 무변경).
  const won = (key: string): number => {
    const n = Number(state[key]?.raw ?? "0");
    return isNaN(n) ? 0 : n * 10_000;
  };
  const num = (key: string): number => {
    const n = Number(state[key]?.raw ?? "0");
    return isNaN(n) ? 0 : n;
  };

  const remainingWon = won("remaining");
  const prepayWon = won("prepay");

  const amountError =
    remainingWon > 0 && prepayWon > 0 && prepayWon > remainingWon
      ? "중도상환 금액은 잔여 원금보다 클 수 없습니다."
      : "";

  const result = useMemo(() => {
    if (hasFieldError(state)) return null;
    const rem = won("remaining");
    const pre = won("prepay");
    const r = num("rate");
    const m = num("remMonths");
    const fee = num("feeRate");

    if (!rem || !pre || !r || !m) return null;
    if (pre > rem) return null;
    // 입력 검증과 같은 판정을 한 번 더 — 범위 밖 값은 계산 함수에 넘기지 않는다(함수는 RangeError).
    if (!isSupportedPrepaymentMonths(m)) return null;

    return calcPrepayment(rem, pre, r, m, fee);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InputField
          label="잔여 원금"
          name="remaining"
          suffix="만원"
          placeholder="예: 20,000"
          hint="현재 남은 원금"
          value={state.remaining?.value ?? ""}
          error={state.remaining?.error}
          onChange={(v) => setValue("remaining", v)}
        />

        <InputField
          label="중도상환 금액"
          name="prepay"
          suffix="만원"
          placeholder="예: 5,000"
          hint="지금 갚을 금액"
          value={state.prepay?.value ?? ""}
          error={state.prepay?.error || amountError}
          onChange={(v) => setValue("prepay", v)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InputField
          label="연 이자율"
          name="rate"
          suffix="%"
          step={0.1}
          placeholder="예: 4.5"
          value={state.rate?.value ?? ""}
          error={state.rate?.error}
          onChange={(v) => setValue("rate", v)}
        />

        <InputField
          label="잔여 기간"
          name="remMonths"
          suffix="개월"
          placeholder="예: 30"
          hint={`${MIN_PREPAYMENT_MONTHS}~${MAX_PREPAYMENT_MONTHS.toLocaleString("ko-KR")}개월 (이 계산기의 입력 범위)`}
          value={state.remMonths?.value ?? ""}
          error={state.remMonths?.error}
          onChange={(v) => setValue("remMonths", v)}
        />
      </div>

      <InputField
        label="중도상환 수수료율"
        name="feeRate"
        suffix="%"
        step={0.1}
        hint="은행별 상이 (보통 0.6~1.5%)"
        value={state.feeRate?.value ?? ""}
        onChange={(v) => setValue("feeRate", v)}
        error={state.feeRate?.error}
      />

      {amountError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {amountError}
        </div>
      )}

      {result && !amountError && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ResultCard
              label="예상 절약 이자"
              value={formatUnit(Math.max(0, result.interestSaving))}
            />
            <ResultCard
              label="중도상환 수수료"
              value={formatKRW(result.prepaymentFee)}
              danger={!result.isProfit}
            />
            <ResultCard
              label="실질 이득"
              value={formatUnit(result.netProfit)}
              highlight={result.isProfit}
              danger={!result.isProfit}
            />
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            📊 손익분기 시점:{" "}
            <BreakEvenText
              feeRecoveryMonth={result.feeRecoveryMonth}
              profitMonth={result.profitMonth}
              months={num("remMonths")}
            />
            <p className="mt-1 text-xs text-slate-500">
              매달 줄어드는 이자 절감액을 누적해 수수료와 비교한 시점입니다. 월 상환액 차이에는 원금이 섞여 있어
              쓰지 않습니다.
            </p>
          </div>

          <SavingBanner
            message={result.savingMessage}
            isProfit={result.isProfit}
          />

          <p className="text-xs text-slate-500">
            ※ 원리금균등상환 기준 계산입니다. 수수료는 대출 계약서 기준으로 다를
            수 있습니다.
          </p>
        </div>
      )}
    </div>
  );
}

/** 손익분기 문구 — 수수료 회수(누적 절감 = 수수료)와 순이익(누적 절감 > 수수료)을 구분한다. */
function BreakEvenText({
  feeRecoveryMonth,
  profitMonth,
  months,
}: {
  feeRecoveryMonth: number | null;
  profitMonth: number | null;
  months: number;
}) {
  const strong = (text: string) => <strong className="text-slate-900">{keepAmounts(text)}</strong>;
  if (feeRecoveryMonth === null) {
    return (
      <>
        남은 {months}개월 안에 누적 절감 이자가 수수료를 {strong("회수하지 못합니다")}
      </>
    );
  }
  if (profitMonth === null && feeRecoveryMonth === 0) {
    return <>수수료와 이자 절감이 모두 없습니다</>;
  }
  if (profitMonth === null) {
    return (
      <>
        {strong(`${feeRecoveryMonth}개월째`)}에 누적 절감 이자가 수수료와 같아져 수수료를 회수하지만, 남은 기간 안에
        순이익은 생기지 않습니다
      </>
    );
  }
  if (feeRecoveryMonth === 0) {
    return (
      <>
        수수료가 없어 {strong(`${profitMonth}개월째`)}부터 순이익
      </>
    );
  }
  if (feeRecoveryMonth < profitMonth) {
    return (
      <>
        {strong(`${feeRecoveryMonth}개월째`)}에 누적 절감 이자가 수수료와 같아져 수수료 회수(손익 0),{" "}
        {strong(`${profitMonth}개월째`)}부터 순이익
      </>
    );
  }
  return (
    <>
      {strong(`${profitMonth}개월째`)}부터 순이익 (누적 절감 이자가 수수료를 넘는 첫 달)
    </>
  );
}
