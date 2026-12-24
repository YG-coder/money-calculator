'use client'

import { useMemo, useState } from "react";
import { useCalcState } from "@/hooks/useCalcState";
import { useKstDate } from "@/hooks/useKstDate";
import { hasMissingInput, readNum, readWon, isFilled, hasFieldErrorIn } from "@/lib/calcInput";
import { formatKRW, formatUnit } from "@/lib/loan";
import {
  calcDsr,
  estimatePrincipalFromDsr,
  dsrPeriodLine,
  localPhase2Text,
  DSR_VERIFIED_DATE,
  type Region,
  type RateType,
  type DsrRepayment,
  type NewLoanKind,
  type CreditRepaymentKind,
  type CreditFixedTerm,
  type JeonseInput,
  type NewLoanInput,
  type ExistingDebtInput,
  type DsrEstimateInput,
} from "@/lib/dsr";
import { getDsrPolicyPeriod } from "@/lib/policy/dsr";
import { resolveDsrEstimateDisplay, DSR_BELOW_UNIT_TEXT } from "@/lib/dsrEstimateDisplay";
import InputField from "@/components/calculator/InputField";
import ResultCard from "@/components/calculator/ResultCard";
import ToggleGroup from "@/components/calculator/ToggleGroup";
import { BOX_PX_3, BOX_PX_4, DSR_CARD_ROW, INPUT_PAIR, INPUT_PAIR_FROM_SM } from "@/components/calculator/zoomLayout";
import Link from "next/link";
import { CALC_PATH } from "@/lib/handoff";

type Mode = "check" | "estimate";
type JeonseChoice =
  "unselected" | "none" | "noHouse" | "confirmedExempt" | "oneHouseMetro" | "other";

// 선택 조건도 숫자 입력과 함께 저장한다. 새로고침·빠른 연속 입력에서 조건과 금액이 엇갈리지 않게 한다.
const SELECTIONS = {
  dsrMode: ["check", "estimate"],
  dsrLoan: ["mortgage", "credit"],
  dsrRegion: ["metro", "local"],
  dsrRate: ["variable", "fixed", "hybrid", "periodic"],
  dsrRepayment: ["equal_payment", "equal_principal"],
  dsrCredit: ["lumpSum", "creditLine", "installment"],
  dsrCreditFixed: ["other", "fixed3to5", "fixed5plus"],
  dsrJeonse: ["unselected", "none", "noHouse", "confirmedExempt", "oneHouseMetro", "other"],
  dsrLimit: [40, 50],
} as const;
type SelectionKey = keyof typeof SELECTIONS;
type SelectionValue<K extends SelectionKey> = (typeof SELECTIONS)[K][number];
const SELECTION_KEYS = Object.keys(SELECTIONS) as SelectionKey[];

const FIELDS = [
  ...SELECTION_KEYS.map((key) => ({
    key, kind: "integer" as const, defaultValue: "0",
    preserveInvalidUrl: true,
    validate: (v: string) => /^\d+$/.test(v) && Number(v) < SELECTIONS[key].length
      ? undefined : "선택 조건이 유효하지 않습니다. 해당 조건을 다시 선택해 주세요.",
  })),
  { key: "income", kind: "money" as const, defaultValue: "" },
  { key: "existingDebt", kind: "money" as const, defaultValue: "" },
  { key: "creditBalance", kind: "money" as const, defaultValue: "" },
  { key: "creditLineLimit", kind: "money" as const, defaultValue: "" },
  { key: "creditInstallmentBalance", kind: "money" as const, defaultValue: "" },
  { key: "creditRate", kind: "decimal" as const, defaultValue: "" },
  { key: "jeonseInterest", kind: "money" as const, defaultValue: "" },
  { key: "amount", kind: "money" as const, defaultValue: "" },
  { key: "rate", kind: "decimal" as const, defaultValue: "" },
  { key: "months", kind: "integer" as const, defaultValue: "" },
  { key: "fixedMonths", kind: "integer" as const, defaultValue: "" },
  { key: "installmentAnnual", kind: "money" as const, defaultValue: "" },
];

// 퍼센트 표기 시 부동소수점 잔여(예: 4.05000001) 정리
const trimPct = (n: number) => Number(n.toFixed(2));

export default function DsrCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  // 오늘 날짜(한국시간). 화면을 켜 둔 채 날짜가 바뀌면 아래 계산이 모두 다시 실행된다.
  const today = useKstDate();
  const periodLabel = today && (getDsrPolicyPeriod(today)?.label ?? "등록 전 기간");
  // 화면을 켜 둔 동안 적용 기간이 바뀌었으면 결과 위에 알린다.
  const [seenPeriod, setSeenPeriod] = useState(periodLabel);
  const [periodChanged, setPeriodChanged] = useState(false);
  if (seenPeriod !== periodLabel) {
    setSeenPeriod(periodLabel);
    if (seenPeriod) setPeriodChanged(true);
  }

  function selection<K extends SelectionKey>(key: K): [SelectionValue<K>, (v: SelectionValue<K>) => void] {
    const values = SELECTIONS[key] as readonly SelectionValue<K>[];
    return [values[readNum(state, key)] ?? values[0], (v) => setValue(key, String(values.indexOf(v)))];
  }
  const [mode, setMode] = selection("dsrMode");
  const [loanKind, setLoanKind] = selection("dsrLoan");
  const [region, setRegion] = selection("dsrRegion");
  const [rateType, setRateType] = selection("dsrRate");
  const [repayment, setRepayment] = selection("dsrRepayment");
  const [creditKind, setCreditKind] = selection("dsrCredit");
  const [fixedTerm, setFixedTerm] = selection("dsrCreditFixed");
  const [jeonse, setJeonse] = selection("dsrJeonse");
  const [limitPercent, setLimitPercent] = selection("dsrLimit");
  const needsFixedPeriod = loanKind === "mortgage" && (rateType === "hybrid" || rateType === "periodic");
  // URL의 잘못된 선택값은 상태와 주소에 남겨 해당 선택을 고칠 때까지 차단한다.
  // 다른 숫자 입력이나 선택의 변경으로 기본값이 저장되어 차단이 풀리면 안 된다.
  const selectionError = SELECTION_KEYS.map((key) => state[key]?.error).find(Boolean);

  // 금리 0%는 유효한 입력이므로 truthy 검사 대신 빈 문자열 여부로 판정
  const rateFilled = isFilled(state, "rate");

  const existing: ExistingDebtInput = useMemo(() => {
    const jeonseInput: JeonseInput =
      jeonse === "oneHouseMetro"
        ? {
            status: "oneHouseMetro",
            annualInterest: readWon(state, "jeonseInterest"),
          }
        : { status: jeonse };

    return {
      otherAnnualDebt: readWon(state, "existingDebt"),
      creditBalance: readWon(state, "creditBalance"),
      creditLineLimit: readWon(state, "creditLineLimit"),
      creditInstallmentBalance: readWon(state, "creditInstallmentBalance"),
      creditRatePercent: readNum(state, "creditRate"),
      jeonse: jeonseInput,
    };
  }, [state, jeonse]);

  const newLoan: NewLoanInput = useMemo(() => {
    if (loanKind === "mortgage") {
      return {
        kind: "mortgage",
        principal: readWon(state, "amount"),
        ratePercent: readNum(state, "rate"),
        months: readNum(state, "months"),
        repayment,
        region,
        rateType,
        fixedMonths: readNum(state, "fixedMonths"),
      };
    }
    return {
      kind: "credit",
      amount: readWon(state, "amount"),
      ratePercent: readNum(state, "rate"),
      repaymentKind: creditKind,
      fixedTerm,
      installmentAnnualDebt: readWon(state, "installmentAnnual"),
    };
  }, [state, loanKind, repayment, region, rateType, creditKind, fixedTerm]);

  /**
   * 화면에 보이는 입력만 차단 사유로 본다.
   * 대출 종류·상환 방식·모드에 따라 노출되는 입력이 달라지므로,
   * 숨겨진 입력의 오류가 현재 계산을 막지 않게 한다.
   */
  const activeErrorKeys = useMemo(
    () => [
      ...SELECTION_KEYS,
      ...(needsFixedPeriod ? ["fixedMonths"] : []),
      "income",
      "existingDebt",
      "creditBalance",
      "creditLineLimit",
      "creditInstallmentBalance",
      "creditRate",
      ...(jeonse === "oneHouseMetro" ? ["jeonseInterest"] : []),
      ...(mode === "check" ? ["amount"] : []),
      "rate",
      ...(loanKind === "mortgage" ? ["months"] : []),
      ...(loanKind === "credit" && creditKind === "installment"
        ? ["installmentAnnual"]
        : []),
    ],
    [loanKind, creditKind, jeonse, mode, needsFixedPeriod],
  );

  const requiredInputsFilled = !hasMissingInput(state, [
    ...(needsFixedPeriod ? ["fixedMonths"] : []),
    "income", "existingDebt", "creditBalance", "creditLineLimit", "creditInstallmentBalance", "rate",
    ...(mode === "check" ? ["amount"] : []),
    ...(loanKind === "mortgage" ? ["months"] : []),
    ...(loanKind === "credit" && creditKind === "installment" ? ["installmentAnnual"] : []),
    ...(jeonse === "oneHouseMetro" ? ["jeonseInterest"] : []),
    ...(readWon(state, "creditBalance") + readWon(state, "creditLineLimit") + readWon(state, "creditInstallmentBalance") > 0 ? ["creditRate"] : []),
  ]);

  const checkResult = useMemo(() => {
    if (!today) return null;
    if (selectionError) return null;
    if (hasFieldErrorIn(state, activeErrorKeys)) return null;
    if (!requiredInputsFilled) return null;
    if (mode !== "check") return null;
    const income = readWon(state, "income");
    const amount = readWon(state, "amount");
    if (!income || !amount || !rateFilled) return null;
    if (loanKind === "mortgage" && !readNum(state, "months")) return null;

    return calcDsr({
      annualIncome: income,
      existing,
      newLoan,
      limitPercent,
      asOf: today,
    });
  }, [today, state, mode, existing, newLoan, limitPercent, rateFilled, loanKind, activeErrorKeys, requiredInputsFilled, selectionError]);

  const estimateInput = useMemo((): DsrEstimateInput | null => {
    if (!today) return null;
    if (selectionError) return null;
    if (hasFieldErrorIn(state, activeErrorKeys)) return null;
    if (!requiredInputsFilled) return null;
    if (mode !== "estimate") return null;
    const income = readWon(state, "income");
    if (!income || !rateFilled) return null;
    if (loanKind === "mortgage" && !readNum(state, "months")) return null;

    return {
      annualIncome: income,
      existing,
      limitPercent,
      newLoan,
      asOf: today,
    };
  }, [today, state, mode, existing, newLoan, limitPercent, rateFilled, loanKind, activeErrorKeys, requiredInputsFilled, selectionError]);

  const estimateResult = useMemo(
    () => (estimateInput ? estimatePrincipalFromDsr(estimateInput) : null),
    [estimateInput],
  );

  // 정책 레이어가 값을 돌려주지 않는 조건(미선택·미지원·유예 만료)은
  // 임의 대체값 없이 사유를 그대로 화면에 노출한다.
  const active = mode === "check" ? checkResult : estimateResult;
  // 스트레스 금리 반영 전이라 보류한 경우, 금리와 상관없이 확정되는 값은 그대로 보여 준다.
  const pending = !selectionError && active?.status === "unsupported" ? (active.pending ?? null) : null;
  // 기존 부채만으로 목표에 닿았으면 금리가 얼마로 정해지든 추정 가능액이 없다.
  const pendingNoRoom = pending?.availableForNew !== undefined && pending.availableForNew <= 0;
  const blockedReason = pendingNoRoom
    ? null
    : selectionError || (active?.status === "unsupported" ? active.reason : null);
  const checkOk = checkResult?.status === "ok" ? checkResult.value : null;
  const estimateOk =
    estimateResult?.status === "ok" ? estimateResult.value : null;
  const shown = checkOk ?? estimateOk;
  // 추정 가능액은 재입력 가능한 만원 정수로 내리고, 같은 조건의 DSR 확인 결과로 다시 검증한 금액만 보인다.
  const estimateDisplay = useMemo(
    () =>
      estimateInput && estimateOk && estimateOk.availableForNew > 0
        ? resolveDsrEstimateDisplay(estimateInput, estimateOk)
        : null,
    [estimateInput, estimateOk],
  );
  const shownNotes =
    mode === "estimate" && estimateDisplay && estimateDisplay.kind !== "unverified"
      ? estimateDisplay.notes
      : (shown?.notes ?? []);

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">{dsrPeriodLine(today)}</p>
      <p className="text-xs text-slate-500">기존 대출·한도·연간 상환액을 입력하세요. 해당 부채가 없으면 각 칸에 0을 직접 입력해야 합니다.</p>
      {/* ── 모드 ── */}
      <ToggleGroup<Mode>
        label="계산 모드"
        value={mode}
        onChange={setMode}
        options={[
          { value: "check", label: "DSR 확인" },
          { value: "estimate", label: "추정 가능액" },
        ]}
      />
      <p className="-mt-3 text-xs text-slate-500">
        {mode === "check"
          ? "입력한 신규 대출 기준으로 현재 DSR과 스트레스 DSR을 확인합니다."
          : "소득과 목표 DSR로 DSR 기준 추정 가능 대출액을 역산합니다."}
      </p>

      {/* ── 소득 ── */}
      <InputField
        label="연 소득 (세전)"
        name="income"
        suffix="만원"
        placeholder="예: 5,000"
        hint="단위: 만원"
        value={state.income?.value ?? ""}
        onChange={(v) => setValue("income", v)}
        error={state.income?.error}
      />

      {/* ── 기존 부채 ── */}
      <fieldset className={`min-w-0 space-y-4 rounded-2xl border border-slate-200 p-4 ${BOX_PX_4}`}>
        <legend className="px-1 text-sm font-semibold text-slate-700">
          기존 부채
        </legend>

        <InputField
          label="기타 부채 연간 원리금 (없으면 0 입력)"
          name="existingDebt"
          suffix="만원"
          placeholder="예: 600"
          hint="아래에 따로 입력하는 신용대출·전세대출을 제외한 나머지 부채의 DSR 산정용 연간 원리금. 금융회사 앱·상담자료의 값이 가장 정확합니다."
          value={state.existingDebt?.value ?? ""}
          onChange={(v) => setValue("existingDebt", v)}
          error={state.existingDebt?.error}
        />

        <div className={`space-y-3 rounded-xl bg-slate-50 p-3 ${BOX_PX_3}`}>
          <p className="text-xs font-medium text-slate-600">
            기존 신용대출 · 마이너스통장
          </p>
          <div className={INPUT_PAIR}>
            <InputField
              label="일시상환 신용대출 잔액"
              name="creditBalance"
              suffix="만원"
              placeholder="예: 3,000"
              value={state.creditBalance?.value ?? ""}
              onChange={(v) => setValue("creditBalance", v)}
              error={state.creditBalance?.error}
            />
            <InputField
              label="마이너스통장 약정한도"
              name="creditLineLimit"
              suffix="만원"
              placeholder="예: 2,000"
              hint="사용액이 아니라 한도 전액"
              value={state.creditLineLimit?.value ?? ""}
              onChange={(v) => setValue("creditLineLimit", v)}
              error={state.creditLineLimit?.error}
            />
          </div>
          <InputField
            label="평균 금리"
            name="creditRate"
            suffix="%"
            step={0.1}
            placeholder="예: 5.5"
            hint="위 두 금액에 적용할 평균 금리. 산정만기 5년 기준으로 연간 원리금을 계산합니다."
            value={state.creditRate?.value ?? ""}
            onChange={(v) => setValue("creditRate", v)}
            error={state.creditRate?.error}
          />
          <InputField
            label="적격 분할상환 신용대출 잔액"
            name="creditInstallmentBalance"
            suffix="만원"
            placeholder="예: 8,000"
            hint="스트레스 금리 적용 여부를 판단하는 총잔액에만 합산합니다. 실제 연간 원리금은 위 '기타 부채 연간 원리금'에 입력하세요."
            value={state.creditInstallmentBalance?.value ?? ""}
            onChange={(v) => setValue("creditInstallmentBalance", v)}
            error={state.creditInstallmentBalance?.error}
          />
        </div>

        <ToggleGroup<JeonseChoice>
          label="전세자금대출"
          value={jeonse}
          onChange={setJeonse}
          options={[
            { value: "unselected", label: "선택 안 함" },
            { value: "none", label: "없음" },
            { value: "noHouse", label: "무주택자" },
            { value: "oneHouseMetro", label: "1주택·수도권/규제지역" },
            { value: "confirmedExempt", label: "금융회사에서 제외 확인" },
            { value: "other", label: "그 밖" },
          ]}
          hint="전세대출은 주택 보유 여부와 지역에 따라 DSR 반영 방식이 달라 반드시 선택해야 계산됩니다. 정책상품·계약일 경과조치에 해당하는지는 금융회사에 확인한 뒤 제외를 선택하세요."
        />

        {jeonse === "oneHouseMetro" && (
          <InputField
            label="전세대출 DSR 반영 연간 이자"
            name="jeonseInterest"
            suffix="만원"
            placeholder="예: 300"
            hint="정책상품·경과조치로 제외되지 않는 대출에 대해 금융회사가 확인한 DSR 산정용 연간 이자를 입력하세요. 이 계산기는 전세대출의 스트레스 금리를 별도로 산정하지 않습니다."
            value={state.jeonseInterest?.value ?? ""}
            onChange={(v) => setValue("jeonseInterest", v)}
            error={state.jeonseInterest?.error}
          />
        )}
      </fieldset>

      {/* ── 신규 대출 ── */}
      <fieldset className={`min-w-0 space-y-4 rounded-2xl border border-slate-200 p-4 ${BOX_PX_4}`}>
        <legend className="px-1 text-sm font-semibold text-slate-700">
          신규 대출
        </legend>

        <ToggleGroup<NewLoanKind>
          label="대출 종류"
          value={loanKind}
          onChange={setLoanKind}
          options={[
            { value: "mortgage", label: "주택담보대출" },
            { value: "credit", label: "신용대출" },
          ]}
        />

        {loanKind === "mortgage" ? (
          <>
            <ToggleGroup<Region>
              label="지역"
              value={region}
              onChange={setRegion}
              options={[
                { value: "metro", label: "수도권·규제지역" },
                { value: "local", label: "지방(비규제)" },
              ]}
              hint={localPhase2Text()}
            />
            <ToggleGroup<RateType>
              label="금리 유형"
              value={rateType}
              onChange={setRateType}
              options={[
                { value: "variable", label: "변동형" },
                { value: "fixed", label: "순수고정형" },
                { value: "hybrid", label: "혼합형" },
                { value: "periodic", label: "주기형" },
              ]}
              hint="순수고정형은 만기까지 금리가 고정됩니다. 혼합형은 최초 고정기간 이후 변동금리로 바뀌고, 주기형은 일정한 주기마다 금리가 바뀝니다."
            />
          </>
        ) : (
          <>
            <ToggleGroup<CreditRepaymentKind>
              label="상환 유형"
              value={creditKind}
              onChange={setCreditKind}
              options={[
                { value: "lumpSum", label: "일시상환" },
                { value: "creditLine", label: "마이너스통장" },
                { value: "installment", label: "분할상환" },
              ]}
              hint="일시상환·마이너스통장은 산정만기 5년으로 계산합니다. 분할상환은 상품별 적격 요건을 자동 판단하지 않으므로 금융회사 확인 원리금을 직접 입력해야 합니다."
            />
            <ToggleGroup<CreditFixedTerm>
              label="금리 유형 (고정금리 기간)"
              value={fixedTerm}
              onChange={setFixedTerm}
              options={[
                { value: "other", label: "변동 등 그 밖" },
                { value: "fixed3to5", label: "3~5년 고정" },
                { value: "fixed5plus", label: "5년 이상 고정" },
              ]}
              hint="신용대출 스트레스 금리는 5년 이상 고정 미적용, 3~5년 고정 60%, 그 밖 100%로 적용됩니다. 지역과는 무관합니다."
            />
          </>
        )}

        <div className={INPUT_PAIR_FROM_SM}>
          <InputField
            label="대출 금리"
            name="rate"
            suffix="%"
            step={0.1}
            placeholder="예: 4.5"
            value={state.rate?.value ?? ""}
            onChange={(v) => setValue("rate", v)}
            error={state.rate?.error}
          />
          {loanKind === "mortgage" ? (
            <InputField
              label="대출 기간 (약정만기)"
              name="months"
              suffix="개월"
              placeholder="예: 360"
              value={state.months?.value ?? ""}
              onChange={(v) => setValue("months", v)}
              error={state.months?.error}
            />
          ) : (
            <div className="flex items-end pb-2 text-xs leading-relaxed text-slate-500">
              신용대출은 산정만기 5년이 적용되어 대출 기간을 입력하지 않습니다.
            </div>
          )}
        </div>

        {needsFixedPeriod && (
          <InputField
            label={rateType === "hybrid" ? "최초 고정금리 기간" : "금리변동주기"}
            name="fixedMonths"
            suffix="개월"
            placeholder="예: 60"
            hint="필수 입력. 남은 기간이 아닌 약정 기간을 입력하세요. 5년(60개월) 미만은 변동형 기준, 그 이상은 대출만기 대비 비중으로 구분합니다."
            value={state.fixedMonths?.value ?? ""}
            onChange={(v) => setValue("fixedMonths", v)}
            error={state.fixedMonths?.error}
          />
        )}

        {mode === "check" && (
          <InputField
            label={
              loanKind === "credit" && creditKind === "creditLine"
                ? "신규 약정한도"
                : "신규 대출 금액"
            }
            name="amount"
            suffix="만원"
            placeholder="예: 30,000"
            hint={
              loanKind === "credit" && creditKind === "creditLine"
                ? "마이너스통장은 사용 예정액이 아니라 설정할 약정한도를 입력하세요."
                : "단위: 만원"
            }
            value={state.amount?.value ?? ""}
            onChange={(v) => setValue("amount", v)}
            error={state.amount?.error}
          />
        )}

        {loanKind === "mortgage" && mode === "check" && (
          <ToggleGroup<DsrRepayment>
            label="상환 방식"
            value={repayment}
            onChange={setRepayment}
            options={[
              { value: "equal_payment", label: "원리금균등" },
              { value: "equal_principal", label: "원금균등" },
            ]}
            hint="만기일시·거치식은 원금 인정만기 규정이 별도라 현재 지원하지 않습니다."
          />
        )}

        {loanKind === "credit" && creditKind === "installment" && (
          <InputField
            label="분할상환 신용대출 연간 원리금"
            name="installmentAnnual"
            suffix="만원"
            placeholder="예: 800"
            hint="금융회사에서 안내받은 DSR 산정용 연간 원리금을 입력하세요. 자동 계산하지 않습니다."
            value={state.installmentAnnual?.value ?? ""}
            onChange={(v) => setValue("installmentAnnual", v)}
            error={state.installmentAnnual?.error}
          />
        )}
      </fieldset>

      <ToggleGroup<string>
        label={mode === "check" ? "선택한 DSR 기준" : "목표 DSR"}
        value={String(limitPercent)}
        onChange={(v) => setLimitPercent(Number(v) as 40 | 50)}
        options={[
          { value: "40", label: "은행권 40%" },
          { value: "50", label: "비은행 50%" },
        ]}
      />

      {/* ── 화면을 켜 둔 사이 적용 기간이 바뀜 ── */}
      {periodChanged && active && (
        <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-900">
          날짜가 바뀌어 {periodLabel} 기준으로 다시 확인했습니다. 앞서 본 결과와 다를 수 있습니다.
        </div>
      )}

      {/* ── 계산 차단 안내 ── */}
      {blockedReason && (
        <div role="status" aria-live="polite" className="animate-in fade-in slide-in-from-bottom-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800 duration-300">
          <p className="mb-1 font-semibold">
            {pending ? "스트레스 금리 반영 전이라 보류했습니다" : "이 조건은 계산하지 않습니다"}
          </p>
          <p>{blockedReason}</p>
        </div>
      )}

      {/* ── 보류 중에도 확정되는 값: DSR 확인 ── */}
      {pending?.normal && (
        <div className="space-y-4">
          <div className={DSR_CARD_ROW}>
            <ResultCard label="일반 DSR" value={`${pending.normal.dsr.toFixed(1)}%`} sub="실제 대출 금리 기준" />
            <ResultCard label="스트레스 DSR" value="계산 보류" sub={`${pending.periodLabel} 스트레스 금리 반영 전`} />
          </div>
          <div className={DSR_CARD_ROW}>
            <ResultCard label="기존 부채 연간 원리금" value={formatUnit(pending.existingAnnualDebt)} />
            <ResultCard label="신규 대출 연간 원리금" value={formatUnit(pending.normal.newAnnualDebt)} sub="실제 대출 금리 기준" />
          </div>
          <div className={`rounded-2xl border p-4 text-sm ${pending.normal.exceeded ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
            {pending.normal.exceeded
              ? `일반 DSR만으로 선택한 기준(${limitPercent}%)을 넘습니다. 스트레스 금리가 정해져도 기준 이내가 되지 않습니다.`
              : `일반 DSR은 선택한 기준(${limitPercent}%) 이내지만, 심사는 스트레스 DSR로 하므로 통과 여부는 아직 알 수 없습니다.`}
          </div>
        </div>
      )}

      {/* ── 보류 중에도 확정되는 값: 추정 가능액 ── */}
      {pendingNoRoom && (
        <div role="status" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          기존 부채가 이미 목표 DSR({limitPercent}%) 한도에 도달해, DSR 기준
          추정 가능액이 없습니다.
        </div>
      )}
      {pending?.availableForNew !== undefined && !pendingNoRoom && (
        <div className={DSR_CARD_ROW}>
          <ResultCard label="DSR 기준 추정 가능액" value="계산 보류" sub={`${pending.periodLabel} 스트레스 금리 반영 전`} />
          <ResultCard label="연간 상환여력" value={formatUnit(pending.availableForNew)} sub="목표 DSR − 기존 부채" />
        </div>
      )}

      {/* ── 중복 합산 경고 ── */}
      {shown?.warnings.map((w) => (
        <div
          key={w}
          className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm leading-relaxed text-orange-800"
        >
          <p className="mb-1 font-semibold">중복 합산 확인</p>
          <p>{w}</p>
        </div>
      ))}

      {/* ── 결과: DSR 확인 ── */}
      {mode === "check" && checkOk && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          <div className={DSR_CARD_ROW}>
            <ResultCard
              label="일반 DSR"
              value={`${checkOk.dsrNormal.toFixed(1)}%`}
            />
            <ResultCard
              label="스트레스 DSR"
              value={`${checkOk.dsrStressed.toFixed(1)}%`}
              sub={
                checkOk.effectiveStressRate > 0
                  ? `적용금리 ${trimPct(
                      checkOk.stressedRatePercent,
                    )}% (명목 ${trimPct(
                      checkOk.stressedRatePercent - checkOk.effectiveStressRate,
                    )}% + 스트레스 ${trimPct(checkOk.effectiveStressRate)}%p)`
                  : "스트레스 금리 미적용"
              }
              highlight={!checkOk.exceeded}
              danger={checkOk.exceeded}
            />
          </div>

          <div className={DSR_CARD_ROW}>
            <ResultCard
              label="기존 부채 연간 원리금"
              value={formatUnit(checkOk.existingAnnualDebt)}
              sub={
                checkOk.breakdown.creditAnnualDebt > 0
                  ? `신용대출 ${formatUnit(checkOk.breakdown.creditAnnualDebt)} 포함`
                  : undefined
              }
            />
            <ResultCard
              label="신규 대출 연간 원리금"
              value={formatUnit(checkOk.newAnnualDebtStressed)}
              sub="스트레스 기준"
            />
          </div>

          <div
            className={`rounded-2xl border p-4 text-sm ${
              checkOk.exceeded
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            {checkOk.exceeded ? (
              <p>
                스트레스 DSR이 선택한 기준({limitPercent}%)을{" "}
                {checkOk.exceedByPct.toFixed(1) === "0.0" ? (
                  // 반올림하면 0.0%p 로 보이는 실제 초과
                  <>
                    <strong>0.05%p 미만</strong>으로 근소하게 초과합니다. 위에 표시된
                    비율은 반올림한 값입니다.
                  </>
                ) : (
                  <>
                    <strong>{checkOk.exceedByPct.toFixed(1)}%p</strong> 초과합니다.
                  </>
                )}
              </p>
            ) : (
              <p>
                선택한 기준({limitPercent}%)까지 남은 연간 상환여력은 약{" "}
                <strong>{formatUnit(checkOk.headroomAnnual)}</strong>입니다.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── 결과: 추정 가능액 ── */}
      {mode === "estimate" && estimateOk && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          {estimateOk.availableForNew <= 0 ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              기존 부채가 이미 목표 DSR({limitPercent}%) 한도에 도달해, DSR 기준
              추정 가능액이 없습니다.
            </div>
          ) : estimateDisplay?.kind === "unverified" ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">
              {estimateDisplay.reason}
            </div>
          ) : (
            <>
              <div className={DSR_CARD_ROW}>
                <ResultCard
                  label={
                    loanKind === "credit" && creditKind === "creditLine"
                      ? "DSR 기준 추정 가능 약정한도"
                      : "DSR 기준 추정 가능 대출액"
                  }
                  value={estimateDisplay?.kind === "amount" ? estimateDisplay.text : DSR_BELOW_UNIT_TEXT}
                  sub={
                    estimateDisplay?.kind !== "amount"
                      ? "추정액이 금액 입력 최소 단위(1만원)보다 작습니다"
                      : loanKind === "mortgage"
                        ? `원리금균등 · 스트레스 금리 ${trimPct(estimateDisplay.stressedRatePercent)}% 기준 · 만원 미만 버림`
                        : `산정만기 5년 · 적용금리 ${trimPct(estimateDisplay.stressedRatePercent)}% 기준 · 만원 미만 버림`
                  }
                  highlight
                />
              </div>
              {/* 카드가 하나뿐일 때도 2열의 한 칸 폭을 지킨다 */}
              <div className={`${DSR_CARD_ROW} sm:[&>*:only-child]:max-w-[calc(50%-0.375rem)]`}>
                {loanKind === "mortgage" && estimateDisplay?.kind === "amount" && (
                  <ResultCard
                    label="참고 · 월 상환액"
                    value={formatKRW(estimateDisplay.monthlyPaymentActual ?? 0)}
                    sub="표시 금액·실제 금리 원리금균등"
                  />
                )}
                <ResultCard
                  label="연간 상환여력"
                  value={formatUnit(estimateOk.availableForNew)}
                  sub="목표 DSR − 기존 부채"
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* ── 담보 축 안내 (상호 링크) ── */}
      {shown && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
          <p className="font-bold">담보 기준 한도도 함께 확인하세요</p>
          <p className="mt-2 leading-relaxed">
            <strong>소득 기준(DSR)과 담보 기준(LTV)을 모두 충족</strong>해야
            하며, 실제 승인 한도는 금융회사 심사·담보평가·상품별 한도 등에 따라
            두 계산 결과보다 낮을 수 있습니다. 이 계산기는 소득 축만 계산합니다.
          </p>
          <Link
            href={CALC_PATH.ltv}
            className="mt-3 inline-flex items-center gap-1 font-bold text-blue-700 underline underline-offset-2 hover:text-blue-900"
          >
            LTV 계산기로 담보 기준 한도 확인 →
          </Link>
          <p className="mt-1 text-xs text-blue-700/80">
            담보가치·선순위채권·방공제가 필요해 값은 이어지지 않습니다.
          </p>
        </div>
      )}

      {/* ── 산정 근거 메모 ── */}
      {shown && (shownNotes.length > 0 || shown.breakdown.jeonseNote) && (
        <ul className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
          {shown.breakdown.jeonseNote && (
            <li>· {shown.breakdown.jeonseNote}</li>
          )}
          {shownNotes.map((n) => (
            <li key={n}>· {n}</li>
          ))}
        </ul>
      )}

      {/* ── 고지 ── */}
      <div className="space-y-2 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
        <p>
          ※ 스트레스 DSR 기준일: {DSR_VERIFIED_DATE}. 규제는 수시로 바뀌므로
          실제 적용 기준은 금융위원회·전국은행연합회 공시로 확인하세요.
        </p>
        <p>
          ※ DSR 분자(연간 원리금)는 실제 상환액과 다를 수 있으며,
          대출종류·상환방식에 따라 산정방식이 달라집니다. 이 계산기는 참고용
          추정치이며 금융회사의 심사 결과를 대신하지 않습니다.
        </p>
        <p>
          ※ 적격 분할상환 신용대출의 실제만기 인정 요건, 기타대출 종류별
          산정만기, 보증기관별 전세대출 취급 차이는 자동으로 판정하지 않습니다.
        </p>
        {mode === "estimate" && (
          <p>
            ※ &lsquo;DSR 기준 추정 가능액&rsquo;은 DSR만으로 역산한
            추정치입니다. 실제 금융회사 한도는 LTV·담보가치·방공제·소득
            인정방식·기존 부채 산정방식 및 금융회사 심사에 따라 달라질 수
            있으며, 최대 대출 가능액을 보장하지 않습니다.
          </p>
        )}
      </div>
    </div>
  );
}
