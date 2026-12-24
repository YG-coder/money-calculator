'use client'

import { useMemo, useState } from "react";
import { useCalcState } from "@/hooks/useCalcState";
import { readNum, hasFieldErrorIn } from "@/lib/calcInput";
import { formatKRW } from "@/lib/loan";
import { calcAcquisitionTax, type OwnershipType } from "@/lib/realEstate";
import {
  ACQUISITION_TAX_POLICY_META,
  TEMPORARY_TWO_HOUSE_GUIDANCE_UPDATED_AT,
  type FirstHomeReduction,
} from "@/lib/policy/acquisitionTax";
import { housingAmountError } from "@/lib/housingAmountLimit";
import InputField from "@/components/calculator/InputField";
import ResultCard from "@/components/calculator/ResultCard";
import WonAmount, { WonText } from "@/components/calculator/WonAmount";
import { BOX_PX_4, CARD_PX, CARD_ROW, CHOICE_ROW } from "@/components/calculator/zoomLayout";

const FIELDS = [
  {
    key: "price",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) =>
      housingAmountError("취득가액", v) ??
      (/[1-9]/.test(v) ? undefined : "취득가액을 입력해주세요"),
    // 주소로 들어온 잘못된 값도 버리지 않고 오류로 보여 준다.
    preserveInvalidUrl: true,
  },
  {
    key: "officialPrice",
    kind: "money" as const,
    defaultValue: "",
    validate: (v: string) => housingAmountError("주택 시가표준액", v),
    preserveInvalidUrl: true,
  },
];

/** 세액 카드. 쉼표가 없는 금액(0원 등)은 공용 ResultCard, 그 밖에는 모양이 같고 금액이 쉼표 뒤에서만 줄바꿈되는 카드로 그린다. */
function taxCard(label: string, won: number, sub: string, highlight = false) {
  if (won < 1_000)
    return <ResultCard label={label} value={formatKRW(won)} sub={sub} highlight={highlight} />;

  const muted = highlight ? "text-brand-200" : "text-slate-500";
  return (
    <div
      className={`flex flex-col gap-1 rounded-2xl border p-5 ${
        highlight ? "border-brand-700 bg-brand-600 text-white" : "border-slate-200 bg-slate-50 text-slate-800"
      }`}
    >
      <p className={`text-xs font-semibold uppercase tracking-widest ${muted}`}>{label}</p>
      <p className={`text-2xl font-black leading-tight tabular-nums ${highlight ? "text-white" : "text-slate-900"}`}>
        <WonAmount won={won} />
      </p>
      <p className={`mt-0.5 text-xs ${muted}`}>{sub}</p>
    </div>
  );
}

export default function AcquisitionTaxCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  const [ownership, setOwnership] = useState<OwnershipType>("first");
  const [isAdjusted, setIsAdjusted] = useState(false);
  const [isOver85, setIsOver85] = useState(false);
  const [isMetroArea, setIsMetroArea] = useState(true);
  const [isRedevelopmentZone, setIsRedevelopmentZone] = useState(false);
  const [firstHomeReduction, setFirstHomeReduction] =
    useState<FirstHomeReduction>("none");
  const [isTemporaryTwoHouse, setIsTemporaryTwoHouse] = useState(false);

  // 시가표준액 칸은 2주택 이상에서 비수도권을 골랐을 때만 보인다.
  const usesOfficialPrice = ownership !== "first" && isMetroArea === false;

  const result = useMemo(() => {
    // 화면에 보이는 입력만 본다.
    if (
      hasFieldErrorIn(state, [
        "price",
        ...(usesOfficialPrice ? ["officialPrice"] : []),
      ])
    )
      return null;
    const priceMan = readNum(state, "price");
    if (!priceMan || priceMan <= 0) return null;
    return calcAcquisitionTax({
      priceMan,
      ownership,
      isAdjustedArea: isAdjusted,
      isOver85,
      isMetroArea,
      officialPriceMan:
        usesOfficialPrice ? readNum(state, "officialPrice") || undefined : undefined,
      isRedevelopmentZone,
      firstHomeReduction,
      isTemporaryTwoHouse,
    });
  }, [
    state,
    ownership,
    isAdjusted,
    isOver85,
    isMetroArea,
    usesOfficialPrice,
    isRedevelopmentZone,
    firstHomeReduction,
    isTemporaryTwoHouse,
  ]);

  const ownershipOptions: { value: OwnershipType; label: string }[] = [
    { value: "first",       label: "1주택 (무주택 → 첫 취득)" },
    { value: "second",      label: "2주택 (1주택 보유 중)" },
    { value: "third",       label: "3주택" },
    { value: "fourth_plus", label: "4주택 이상" },
  ];

  // 조정대상지역 구분은 2·3주택에서만 세율에 영향 (4주택 이상은 조정·비조정 모두 12%)
  const showAdjusted = ownership === "second" || ownership === "third";

  return (
    <div className="space-y-5">
      <InputField
        label="취득가액 (실거래가)"
        name="price"
        suffix="만원"
        placeholder="예: 50,000"
        hint="단위: 만원 (5억 → 50,000)"
        value={state.price?.value ?? ""}
        error={state.price?.error}
        onChange={(v) => setValue("price", v)}
      />

      {/* 전용면적 — 농어촌특별세 과세 기준 */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-semibold text-slate-600">
          전용면적 (농어촌특별세 기준)
        </label>
        <div className={CHOICE_ROW}>
          {[
            { value: false, label: "85㎡ 이하" },
            { value: true, label: "85㎡ 초과" },
          ].map((opt) => (
            <label
              key={String(opt.value)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-3 cursor-pointer transition-colors
                ${isOver85 === opt.value
                  ? "border-brand-400 bg-brand-50"
                  : "border-slate-200 bg-white hover:border-slate-300"}`}
            >
              <input
                type="radio"
                name="over85"
                checked={isOver85 === opt.value}
                onChange={() => setIsOver85(opt.value)}
                className="accent-brand-600"
              />
              <span className="text-sm font-semibold text-slate-700">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 주택 보유 수 */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-semibold text-slate-600">
          현재 주택 보유 수 (취득 후 기준)
        </label>
        <p className="text-xs leading-relaxed text-slate-500">
          비수도권 시가표준액 2억원 이하 주택은 주택 수 산정에서도 제외됩니다.
          해당 주택은 빼고 세어주세요. 정비구역·소규모주택정비 사업시행구역 주택은
          제외 대상이 아닙니다.
        </p>
        <div className="flex flex-col gap-2">
          {ownershipOptions.map((o) => (
            <label
              key={o.value}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors
                ${ownership === o.value
                  ? "border-brand-400 bg-brand-50"
                  : "border-slate-200 bg-white hover:border-slate-300"}`}
            >
              <input
                type="radio"
                name="ownership"
                value={o.value}
                checked={ownership === o.value}
                onChange={() => setOwnership(o.value)}
                className="accent-brand-600"
              />
              <span className="text-sm font-semibold text-slate-700">{o.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 조정대상지역 — 2·3주택에서만 세율에 영향 */}
      {showAdjusted && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-slate-600">
            조정대상지역 여부
          </label>
          <div className={CHOICE_ROW}>
            {[
              { value: true,  label: "조정대상지역" },
              { value: false, label: "비조정대상지역" },
            ].map((opt) => (
              <label
                key={String(opt.value)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-3 cursor-pointer transition-colors
                  ${isAdjusted === opt.value
                    ? "border-brand-400 bg-brand-50"
                    : "border-slate-200 bg-white hover:border-slate-300"}`}
              >
                <input
                  type="radio"
                  name="adjusted"
                  checked={isAdjusted === opt.value}
                  onChange={() => setIsAdjusted(opt.value)}
                  className="accent-brand-600"
                />
                <span className="text-sm font-semibold text-slate-700">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {ownership !== "first" && (
        <div className={`space-y-3 rounded-2xl border border-slate-200 p-4 ${BOX_PX_4}`}>
          <p className="text-sm font-bold text-slate-700">비수도권 저가주택 중과 배제</p>
          <div className={CHOICE_ROW}>
            {[
              { value: true, label: "수도권" },
              { value: false, label: "비수도권" },
            ].map((opt) => (
              <button
                type="button"
                key={String(opt.value)}
                onClick={() => setIsMetroArea(opt.value)}
                className={`rounded-xl border px-2 py-2 text-sm font-semibold ${
                  isMetroArea === opt.value
                    ? "border-brand-400 bg-brand-50 text-brand-700"
                    : "border-slate-200 text-slate-600"
                }`}
               aria-pressed={isMetroArea === opt.value}>
                {opt.label}
              </button>
            ))}
          </div>
          {isMetroArea && (
            <p className="text-xs leading-relaxed text-slate-500">
              수도권은 시가표준액 1억원 이하 주택이 중과에서 제외되지만(지방세법 시행령 제28조의2 제1호 가목) 이 계산기는 반영하지 않습니다. 해당하면 관할 시·군·구청에서 확인하세요.
            </p>
          )}
          {!isMetroArea && (
            <>
              <InputField
                label="주택 시가표준액"
                name="officialPrice"
                suffix="만원"
                placeholder="예: 15,000"
                hint="매매가가 아닌 지방세법상 시가표준액입니다"
                value={state.officialPrice?.value ?? ""}
                onChange={(v) => setValue("officialPrice", v)}
                error={state.officialPrice?.error}
              />
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={isRedevelopmentZone}
                  onChange={(e) => setIsRedevelopmentZone(e.target.checked)}
                  className="accent-brand-600"
                />
                정비구역·소규모주택정비 사업시행구역에 해당
              </label>
            </>
          )}
        </div>
      )}

      {ownership === "first" && (
        <div className={`space-y-2 rounded-2xl border border-slate-200 p-4 ${BOX_PX_4}`}>
          <p className="text-sm font-bold text-slate-700">생애최초 취득세 감면</p>
          {[
            { value: "none" as const, label: "적용하지 않음" },
            { value: "standard" as const, label: "200만원 한도 요건 확인" },
            { value: "expanded" as const, label: "300만원 한도 요건 확인" },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="radio"
                name="firstHomeReduction"
                checked={firstHomeReduction === opt.value}
                onChange={() => setFirstHomeReduction(opt.value)}
                className="accent-brand-600"
              />
              {opt.label}
            </label>
          ))}
          <p className="text-xs leading-relaxed text-slate-500">
            300만원은 인구감소지역 또는 법정 요건을 갖춘 소형 비아파트 등에 한합니다.
            자격을 자동 판정하지 않으므로 관할 시·군·구청에서 확인하세요.
            2028년 12월 31일까지 취득하는 주택에 적용합니다.
          </p>
        </div>
      )}

      {ownership === "second" && (
        <div className={`space-y-2 rounded-2xl border border-slate-200 p-4 ${BOX_PX_4}`}>
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={isTemporaryTwoHouse}
              onChange={(e) => setIsTemporaryTwoHouse(e.target.checked)}
              aria-describedby="acq-temporary-two-house-help"
              className="mt-0.5 accent-brand-600"
            />
            <span>일시적 2주택 요건을 확인했습니다</span>
          </label>
          <div
            id="acq-temporary-two-house-help"
            className="space-y-1 text-xs leading-relaxed text-slate-500"
          >
            <p>
              처분기한(지방세법 시행령 제28조의5)은 신규 주택 취득 후 원칙
              3년입니다. 종전 주택등과 신규 주택이 모두 조정대상지역에 있으면
              2년입니다.
            </p>
            <p>
              2년 기준은 2026년 10월 1일 시행 이후 납세의무가 성립하는 경우부터
              적용됩니다. 종전 주택등 1개를 소유한 1세대가 2026년 8월 26일
              이전에 다른 1주택의 매매계약(공동주택 분양계약 포함)을 체결하고
              계약금을 지급한 사실이 증명서류로 확인되면 개정 전 규정을 따릅니다.
            </p>
            <p>
              이 계산기는 종전 주택의 지역, 계약일, 계약금 지급·증빙 여부를
              확인하지 않고 체크 여부만 세율 계산에 반영합니다. 분양권·입주권이
              관련된 경우를 포함해 기산일과 개별 적용 요건은 관할 시·군·구청에서
              확인하세요.
            </p>
          </div>
        </div>
      )}

      {/* 결과 */}
      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          <div className={CARD_ROW}>
            {taxCard("총 납부 세금", result.totalTax, `취득가액의 ${((result.totalTax / (readNum(state, "price") * 10_000)) * 100).toFixed(2)}%`, true)}
            {taxCard("취득세", result.acquisitionTax, `세율 ${result.breakdown.acquisitionTaxRate}`)}
          </div>

          <div className={CARD_ROW}>
            {taxCard("농어촌특별세", result.farmSpecialTax, result.breakdown.farmSpecialTaxRate)}
            {taxCard("지방교육세", result.localEduTax, result.breakdown.localEduTaxRate)}
          </div>

          {/* 세금 구성 요약 */}
          <div className={`rounded-2xl bg-slate-50 border border-slate-100 px-5 py-4 text-sm text-slate-600 ${CARD_PX}`}>
            <p className="font-bold text-slate-800 mb-3">📋 세금 구성 요약</p>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="grow basis-0 break-keep">취득세 ({result.breakdown.acquisitionTaxRate})</span>
                <span className="ml-auto min-w-0 break-keep text-right font-semibold tabular-nums text-slate-800">
                  <WonAmount won={result.acquisitionTax} />
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="grow basis-0 break-keep">농어촌특별세 ({result.breakdown.farmSpecialTaxRate})</span>
                <span className="ml-auto min-w-0 break-keep text-right font-semibold tabular-nums text-slate-800">
                  <WonAmount won={result.farmSpecialTax} />
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="grow basis-0 break-keep">지방교육세 ({result.breakdown.localEduTaxRate})</span>
                <span className="ml-auto min-w-0 break-keep text-right font-semibold tabular-nums text-slate-800">
                  <WonAmount won={result.localEduTax} />
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex flex-wrap items-center justify-between gap-x-2 font-bold text-slate-900">
                <span className="grow basis-0 break-keep">합계</span>
                <span className="ml-auto min-w-0 break-keep text-right text-brand-600 tabular-nums">
                  <WonAmount won={result.totalTax} />
                </span>
              </div>
            </div>
          </div>

          {(result.notes.length > 0 || result.unsupportedReason) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
              <WonText>{result.unsupportedReason ?? result.notes.join(" · ")}</WonText>
            </div>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            ※ 예상 세액입니다. 세율·감면 정책 확인 기록: {ACQUISITION_TAX_POLICY_META.verifiedAt}.
            일시적 2주택 안내 수정: {TEMPORARY_TWO_HOUSE_GUIDANCE_UPDATED_AT}.
            안내 수정일은 세율·감면 전체의 재검증일이 아닙니다. 생애최초·일시적 2주택 자격과
            시가표준액은 사용자가 확인한 값으로 계산합니다. 상속·증여·법인 취득과 가산세는
            반영하지 않습니다. 고급주택 중과와 출산·양육·미분양·인구감소지역 감면도 반영하지
            않습니다. 세목마다 <span className="whitespace-nowrap">1원</span> 단위까지 계산하며, 실제로 낼 때는{" "}
            <span className="whitespace-nowrap">10원</span> 미만 끝수를 버리므로 (지방세기본법 제59조) 몇십 원 안쪽의 차이가 날 수 있습니다. 정확한 세금은 관할
            시·군·구청 또는 세무사에게 확인하세요.
          </p>
        </div>
      )}
    </div>
  );
}
