'use client'
import { hasMissingInput } from "@/lib/calcInput";

import { useMemo } from "react";
import { useCalcState } from "@/hooks/useCalcState";
import { readNum, hasFieldError } from "@/lib/calcInput";
import { formatKRW, formatUnit } from "@/lib/loan";
import { calcJeonseVsWolse } from "@/lib/realEstate";
import InputField from "@/components/calculator/InputField";
import ResultCard from "@/components/calculator/ResultCard";
import SavingBanner from "@/components/calculator/SavingBanner";
import { keepAmounts } from "@/components/calculator/keepAmounts";

const FIELDS = [
  {
    key: "jeonseDeposit",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) =>
      !v || Number(v) <= 0 ? "전세 보증금을 입력해주세요" : undefined,
  },
  {
    key: "wolseDeposit",
    kind: "money" as const,
    defaultValue: "",
  },
  {
    key: "wolseMonthly",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) =>
      !v || Number(v) <= 0 ? "월 임대료를 입력해주세요" : undefined,
  },
  {
    key: "investRate",
    kind: "decimal" as const,
    defaultValue: "3.5",
    validate: (v: string) =>
      !v || Number(v) <= 0
        ? "이자율을 입력해주세요"
        : Number(v) > 30
          ? "이자율이 너무 높습니다"
          : undefined,
  },
];

export default function JeonseVsWolseCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  const result = useMemo(() => {
    if (hasMissingInput(state, ["jeonseDeposit", "wolseDeposit", "wolseMonthly", "investRate"])) return null;
    if (hasFieldError(state)) return null;
    const jd = readNum(state, "jeonseDeposit");
    const wd = readNum(state, "wolseDeposit");
    const wm = readNum(state, "wolseMonthly");
    const ir = readNum(state, "investRate");

    if (!jd || !wm || !ir) return null;
    return calcJeonseVsWolse(jd, wd, wm, ir);
  }, [state]);

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">계산에 사용하는 금액을 모두 입력하세요. 해당 금액이 없으면 0을 직접 입력해야 합니다.</p>
      {/* 전세 조건 */}
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">
          전세 조건
        </p>
        <InputField
          label="전세 보증금"
          name="jeonseDeposit"
          suffix="만원"
          placeholder="예: 30,000"
          hint="단위: 만원 (3억 → 30,000)"
          value={state.jeonseDeposit?.value ?? ""}
          error={state.jeonseDeposit?.error}
          onChange={(v) => setValue("jeonseDeposit", v)}
        />
      </div>

      {/* 월세 조건 */}
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">
          월세 조건
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="월세 보증금"
            name="wolseDeposit"
            suffix="만원"
            placeholder="예: 1,000"
            hint="없으면 0 입력"
            value={state.wolseDeposit?.value ?? ""}
            onChange={(v) => setValue("wolseDeposit", v)}
            error={state.wolseDeposit?.error}
          />
          <InputField
            label="월 임대료 (월세)"
            name="wolseMonthly"
            suffix="만원"
            placeholder="예: 100"
            value={state.wolseMonthly?.value ?? ""}
            error={state.wolseMonthly?.error}
            onChange={(v) => setValue("wolseMonthly", v)}
          />
        </div>
      </div>

      {/* 이자율 */}
      <InputField
        label="보증금 운용 연 이자율"
        name="investRate"
        suffix="%"
        step={0.1}
        placeholder="예: 3.5"
        hint="전세 보증금을 예금·투자로 운용 시 기대 수익률 (정기예금 기준 권장)"
        value={state.investRate?.value ?? ""}
        error={state.investRate?.error}
        onChange={(v) => setValue("investRate", v)}
      />

      {/* 결과 */}
      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          {/* 핵심 결론 배너 */}
          <div
            className={`rounded-2xl p-5 border-2 ${
              result.isEqual
                ? "bg-slate-50 border-slate-300"
                : result.jeonseIsBetter
                  ? "bg-brand-50 border-brand-300"
                  : "bg-orange-50 border-orange-300"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-widest mb-1 text-slate-500">
              분석 결과
            </p>
            <p className="text-xl font-black text-slate-900">
              {keepAmounts(result.isEqual
                ? "⚖️ 두 비용이 같습니다"
                : result.isBelowOneWon
                  ? result.jeonseIsBetter
                    ? "✅ 전세가 소폭 유리합니다(월 차이 1원 미만)"
                    : "🏠 월세가 소폭 유리합니다(월 차이 1원 미만)"
                  : result.jeonseIsBetter
                    ? `✅ 전세가 월 ${formatKRW(result.monthlyDiff)} 더 유리`
                    : `🏠 월세가 월 ${formatKRW(result.monthlyDiff)} 더 유리`)}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {keepAmounts(result.isEqual
                ? "이 이자율에서는 전세와 월세 중 어느 쪽도 더 유리하지 않습니다"
                : result.isBelowOneWon
                  ? "연간으로 환산해도 12원 미만 차이입니다"
                  : `연간으로 환산하면 약 ${formatUnit(result.yearlyDiff)} 차이`)}
            </p>
          </div>

          {/* 상세 수치 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ResultCard
              label="전세 월 기회비용"
              value={formatKRW(result.jeonseMonthlyOpportunityCost)}
              sub="보증금 묶임으로 포기하는 이자"
              highlight={!result.isEqual && !result.jeonseIsBetter}
            />
            <ResultCard
              label="월세 월 실질 비용"
              value={formatKRW(result.wolseMonthlyTotalCost)}
              sub="월세 + 보증금 기회비용"
              highlight={!result.isEqual && result.jeonseIsBetter}
            />
          </div>

          {/* 손익분기 */}
          {/* 전세 보증금이 월세 보증금보다 작거나 같으면 손익분기가 없다(0.00%로 표시하지 않는다). */}
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {result.hasBreakEven ? (
              <>
                ⚖️ 손익분기 이자율:{" "}
                <strong className="text-slate-900">
                  연 {result.breakEvenRate.toFixed(2)}%
                </strong>
                {" "}— 이보다 높으면 <strong>월세</strong> 유리,
                낮으면 <strong>전세</strong> 유리
              </>
            ) : (
              <>⚖️ 입력 조건에서는 손익분기 금리가 없고 전세 비용이 더 낮습니다</>
            )}
          </div>

          <SavingBanner
            message={
              result.isEqual
                ? "현재 조건에서 두 비용이 같습니다."
                : result.isBelowOneWon
                  ? result.jeonseIsBetter
                    ? "현재 조건에서 전세가 소폭 유리합니다(월 차이 1원 미만)."
                    : "현재 조건에서 월세가 소폭 유리합니다(월 차이 1원 미만)."
                  : result.jeonseIsBetter
                    ? `현재 조건에서 전세가 월 ${formatKRW(result.monthlyDiff)}, 연 ${formatUnit(result.yearlyDiff)} 더 유리합니다.`
                    : `현재 조건에서 월세가 월 ${formatKRW(result.monthlyDiff)}, 연 ${formatUnit(result.yearlyDiff)} 더 유리합니다.`
            }
            isProfit={result.isEqual || result.jeonseIsBetter}
          />

          <p className="text-xs text-slate-500 leading-relaxed">
            ※ 순수 기회비용 기준 계산입니다. 전세보증보험료, 월세 소득공제,
            보증금 반환 리스크 등은 포함되지 않습니다.
          </p>
        </div>
      )}
    </div>
  );
}
