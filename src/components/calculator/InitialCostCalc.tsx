'use client'

import { Fragment, useMemo, useState } from "react";
import { useCalcState } from "@/hooks/useCalcState";
import { hasMissingInput, readWon, hasRejectedInput, hasFieldErrorIn } from "@/lib/calcInput";
import { formatKRW } from "@/lib/loan";
import { formatUnitApprox } from "@/lib/unitApprox";
import { splitJoEok } from "@/lib/joEokUnit";
import type { OwnershipType } from "@/lib/realEstate";
import type { FirstHomeReduction } from "@/lib/policy/acquisitionTax";
import {
  calcInitialCost,
  type BrokerageChoice,
  type CostChoice,
} from "@/lib/initialCost";
import { VERIFIED_LOCAL_ORDINANCES } from "@/lib/policy/brokerage";
import InputField from "@/components/calculator/InputField";
import ResultCard from "@/components/calculator/ResultCard";
import ToggleGroup from "@/components/calculator/ToggleGroup";
import WonAmount, { WonText } from "@/components/calculator/WonAmount";
import { CARD_PX, CARD_ROW } from "@/components/calculator/zoomLayout";
import Link from "next/link";
import { initialCostToYieldUrl } from "@/lib/handoff";
import { housingAmountError } from "@/lib/housingAmountLimit";
import PolicyNote from "@/components/calculator/PolicyNote";

/** 금액 칸은 모두 만원 단위 정수, 100조원 이하. 주소로 들어온 잘못된 값도 버리지 않고 오류로 보여 준다. */
const amountField = (key: string, label: string) => ({
  key,
  kind: "money" as const,
  defaultValue: "",
  validate: (v: string) => housingAmountError(label, v),
  preserveInvalidUrl: true,
});

const FIELDS = [
  amountField("price", "매매가"),
  amountField("officialPrice", "주택 시가표준액"),
  amountField("brokerageManual", "중개보수"),
  amountField("registration", "등기·법무 비용"),
  amountField("other", "기타 비용"),
  amountField("loan", "대출금"),
  amountField("deposit", "승계 임대보증금"),
];

/** "" = 아직 고르지 않음. 조용히 0원으로 계산하지 않기 위해 기본값을 비워 둔다. */
type RegMode = "" | "amount" | "excluded";

/**
 * 부대비용 내역 한 줄. 금액은 줄이 갈라지지 않고, 자리가 모자라면 왼쪽 항목 이름이 먼저 줄바꿈된다.
 * 그래도 모자라면 금액이 항목 이름 아래 줄로 내려가 오른쪽에 맞춰진다.
 */
const COST_ROW = "flex flex-wrap items-center justify-between gap-x-2";
const COST_LABEL = "grow basis-0 break-keep";
const COST_AMOUNT = "ml-auto text-right tabular-nums";

/** 줄여 쓴 금액. 1조원 이상은 "약 114조 1,695.9억"처럼 쓰고, 줄은 조와 억 사이에서만 바뀐다. */
function UnitAmount({ won }: { won: number }) {
  const parts = splitJoEok(formatUnitApprox(won));
  return parts.map((part, i) => (
    <Fragment key={part}>
      {i > 0 && " "}
      <span className="whitespace-nowrap">{part}</span>
    </Fragment>
  ));
}

const CARD_TONE = {
  plain: { box: "border-slate-200 bg-slate-50 text-slate-800", muted: "text-slate-500", value: "text-slate-900" },
  highlight: { box: "border-brand-700 bg-brand-600 text-white", muted: "text-brand-200", value: "text-white" },
  danger: { box: "border-red-200 bg-red-50 text-slate-800", muted: "text-slate-500", value: "text-red-600" },
};

/** 결과 카드. 1조원 미만은 공용 ResultCard, 그 이상은 모양이 같고 조·억 사이에서만 줄이 바뀌는 카드로 그린다. */
function unitCard(label: string, won: number, sub: string, tone: keyof typeof CARD_TONE = "plain") {
  const text = formatUnitApprox(won);
  if (splitJoEok(text)[0] === text)
    return <ResultCard label={label} value={text} sub={sub} highlight={tone === "highlight"} danger={tone === "danger"} />;

  const { box, muted, value } = CARD_TONE[tone];
  return (
    <div className={`flex flex-col gap-1 rounded-2xl border p-5 ${box}`}>
      <p className={`text-xs font-semibold uppercase tracking-widest ${muted}`}>{label}</p>
      <p className={`text-2xl font-black leading-tight tabular-nums ${value}`}>
        <UnitAmount won={won} />
      </p>
      <p className={`mt-0.5 text-xs ${muted}`}>{sub}</p>
    </div>
  );
}

export default function InitialCostCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  const [ownership, setOwnership] = useState<OwnershipType>("first");
  const [isAdjustedArea, setIsAdjustedArea] = useState(false);
  const [isOver85, setIsOver85] = useState(false);
  const [firstHomeReduction, setFirstHomeReduction] =
    useState<FirstHomeReduction>("none");
  const [isTemporaryTwoHouse, setIsTemporaryTwoHouse] = useState(false);
  const [isMetroArea, setIsMetroArea] = useState<boolean | undefined>(
    undefined,
  );
  const [isRedevelopmentZone, setIsRedevelopmentZone] = useState(false);

  const [brokerageMode, setBrokerageMode] = useState<"auto" | "amount">("auto");
  const [includeVat, setIncludeVat] = useState(true);
  const [regMode, setRegMode] = useState<RegMode>("");

  // 시가표준액 칸은 2주택 이상에서 비수도권을 골랐을 때만 보인다.
  const usesOfficialPrice = ownership !== "first" && isMetroArea === false;

  // 비었거나 오류가 있는 입력(허용되지 않은 문자·상한 초과)이 있으면 계산하지 않는다.
  // 화면에 보이는 입력만 본다. 중개보수 직접 입력·등기비용 직접 입력·
  // 시가표준액은 각 선택을 고른 경우에만 쓴다.
  const rejected = hasMissingInput(state, [
    "price", "other", "loan", "deposit",
    ...(usesOfficialPrice ? ["officialPrice"] : []),
    ...(brokerageMode === "amount" ? ["brokerageManual"] : []),
    ...(regMode === "amount" ? ["registration"] : []),
  ]) || hasFieldErrorIn(state, [
    "price",
    "other",
    "loan",
    "deposit",
    ...(usesOfficialPrice ? ["officialPrice"] : []),
    ...(brokerageMode === "amount" ? ["brokerageManual"] : []),
    ...(regMode === "amount" ? ["registration"] : []),
  ]);

  const outcome = useMemo(() => {
    if (rejected) return null;

    const brokerage: BrokerageChoice =
      brokerageMode === "amount"
        ? {
            kind: "amount",
            amountWon: readWon(state, "brokerageManual"),
            includeVat,
          }
        : { kind: "auto", includeVat };

    const registrationCost: CostChoice =
      regMode === "excluded"
        ? { kind: "excluded" }
        : regMode === "amount"
          ? { kind: "amount", amountWon: readWon(state, "registration") }
          : { kind: "unselected" };

    return calcInitialCost({
      housePriceWon: readWon(state, "price"),
      acquisition: {
        ownership,
        isAdjustedArea,
        isOver85,
        firstHomeReduction,
        isTemporaryTwoHouse,
        isMetroArea,
        officialPriceMan:
          usesOfficialPrice
            ? readWon(state, "officialPrice") / 10_000
            : undefined,
        isRedevelopmentZone,
      },
      brokerage,
      registrationCost,
      otherCostWon: readWon(state, "other"),
      loanWon: readWon(state, "loan"),
      rentDepositWon: readWon(state, "deposit"),
    });
  }, [
    rejected,
    state,
    ownership,
    isAdjustedArea,
    isOver85,
    firstHomeReduction,
    isTemporaryTwoHouse,
    isMetroArea,
    usesOfficialPrice,
    isRedevelopmentZone,
    brokerageMode,
    includeVat,
    regMode,
  ]);

  const result = outcome?.status === "ok" ? outcome.result : null;

  // 인계 링크용 — 엔진에 넘긴 값과 같은 출처를 쓴다
  const priceWon = readWon(state, "price");
  const loanWon = readWon(state, "loan");
  const rentDepositWon = readWon(state, "deposit");

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">선택한 방식에 필요한 금액을 모두 입력하세요. 기타비용·대출·보증금이 없으면 0을 직접 입력하세요.</p>
      <InputField
        label="매매가"
        name="price"
        suffix="만원"
        placeholder="예: 50,000"
        hint="단위: 만원 (5억 → 50,000)"
        value={state.price?.value ?? ""}
        onChange={(v) => setValue("price", v)}
        error={state.price?.error}
      />

      {/* ── 취득세 조건 ── */}
      <ToggleGroup<OwnershipType>
        label="취득 후 주택 보유 수"
        value={ownership}
        onChange={(v) => {
          setOwnership(v);
          if (v !== "first") setFirstHomeReduction("none");
          if (v !== "second") setIsTemporaryTwoHouse(false);
        }}
        gridClass="grid-cols-2 sm:grid-cols-4"
        options={[
          { value: "first", label: "1주택" },
          { value: "second", label: "2주택" },
          { value: "third", label: "3주택" },
          { value: "fourth_plus", label: "4주택+" },
        ]}
        hint="비수도권 시가표준액 2억원 이하 주택은 주택 수 산정에서 제외됩니다. 해당 주택은 빼고 세어주세요."
      />

      <ToggleGroup<string>
        label="전용면적"
        value={isOver85 ? "over" : "under"}
        onChange={(v) => setIsOver85(v === "over")}
        options={[
          { value: "under", label: "85㎡ 이하" },
          { value: "over", label: "85㎡ 초과" },
        ]}
        hint="농어촌특별세 과세 기준입니다."
      />

      {(ownership === "second" || ownership === "third") && (
        <ToggleGroup<string>
          label="조정대상지역"
          value={isAdjustedArea ? "yes" : "no"}
          onChange={(v) => setIsAdjustedArea(v === "yes")}
          options={[
            { value: "no", label: "비조정" },
            { value: "yes", label: "조정대상지역" },
          ]}
        />
      )}

      {ownership === "first" && (
        <div className="space-y-2 rounded-2xl border border-slate-200 p-4">
          <p className="text-sm font-bold text-slate-700">
            생애최초 취득세 감면
          </p>
          {[
            { value: "none" as const, label: "해당 없음" },
            { value: "standard" as const, label: "200만원 한도 요건 확인" },
            { value: "expanded" as const, label: "300만원 한도 요건 확인" },
          ].map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 text-sm text-slate-600"
            >
              <input
                type="radio"
                name="icFirstHome"
                checked={firstHomeReduction === opt.value}
                onChange={() => setFirstHomeReduction(opt.value)}
                className="accent-brand-600"
              />
              {opt.label}
            </label>
          ))}
          <p className="text-xs leading-relaxed text-slate-500">
            취득가액 12억원 이하에 적용되고, 2028년 12월 31일까지 취득하는 주택이
            대상입니다. 자격을 자동 판정하지 않으므로
            관할 시·군·구청에서 확인하세요.
          </p>
        </div>
      )}

      {ownership === "second" && (
        <div className="space-y-2 rounded-2xl border border-slate-200 p-4">
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={isTemporaryTwoHouse}
              onChange={(e) => setIsTemporaryTwoHouse(e.target.checked)}
              aria-describedby="ic-temporary-two-house-help"
              className="mt-0.5 accent-brand-600"
            />
            <span>
              일시적 2주택 — 해당되는 법정 처분기한 안에 종전 주택등을 처분할
              예정입니다.
            </span>
          </label>
          <div
            id="ic-temporary-two-house-help"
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

      {ownership !== "first" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
          <p className="text-sm font-bold text-slate-700">
            비수도권 저가주택 중과 배제
          </p>
          <ToggleGroup<string>
            label=""
            value={
              isMetroArea === undefined ? "" : isMetroArea ? "metro" : "non"
            }
            onChange={(v) => setIsMetroArea(v === "metro")}
            options={[
              { value: "metro", label: "수도권" },
              { value: "non", label: "비수도권" },
            ]}
          />
          {isMetroArea && (
            <p className="text-xs leading-relaxed text-slate-500">
              수도권은 시가표준액 1억원 이하 주택이 중과에서 제외되지만(지방세법 시행령 제28조의2 제1호 가목) 이 계산기는 반영하지 않습니다. 해당하면 관할 시·군·구청에서 확인하세요.
            </p>
          )}
          {isMetroArea === false && (
            <>
              <InputField
                label="주택 시가표준액"
                name="officialPrice"
                suffix="만원"
                placeholder="예: 15,000"
                hint="매매가가 아닌 지방세법상 시가표준액입니다."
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

      {/* ── 중개보수 ── */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <ToggleGroup<"auto" | "amount">
          label="중개보수"
          value={brokerageMode}
          onChange={setBrokerageMode}
          options={[
            { value: "auto", label: "상한요율로 계산" },
            { value: "amount", label: "금액 직접 입력" },
          ]}
          hint={`요율표는 상한이며 실제 보수는 그 범위 안에서 협의로 정합니다. 조례가 국토교통부 상한과 일치함을 확인한 지역: ${VERIFIED_LOCAL_ORDINANCES.join("·")}.`}
        />

        {brokerageMode === "amount" && (
          <InputField
            label="협의한 중개보수"
            name="brokerageManual"
            suffix="만원"
            placeholder="예: 200"
            hint="부가가치세 제외 금액을 입력하세요."
            value={state.brokerageManual?.value ?? ""}
            onChange={(v) => setValue("brokerageManual", v)}
            error={state.brokerageManual?.error}
          />
        )}

        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={includeVat}
            onChange={(e) => setIncludeVat(e.target.checked)}
            className="mt-0.5 accent-brand-600"
          />
          <span>
            부가가치세 10% 포함 (일반과세 중개사 기준). 간이과세 중개사는 다를
            수 있으니 확인이 필요합니다.
          </span>
        </label>
      </div>

      {/* ── 등기·법무 비용 — 명시 선택 ── */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <ToggleGroup<RegMode>
          label="등기·법무 비용"
          value={regMode}
          onChange={setRegMode}
          options={[
            { value: "amount", label: "금액 직접 입력" },
            { value: "excluded", label: "포함하지 않음" },
          ]}
          hint="국민주택채권 할인율이 매일 바뀌어 자동 계산하지 않습니다. 법무사 견적 금액을 넣거나, 별도로 확인할 경우 '포함하지 않음'을 고르세요."
        />

        {regMode === "amount" && (
          <InputField
            label="등기·법무 비용"
            name="registration"
            suffix="만원"
            placeholder="예: 150"
            hint="등록면허세·지방교육세·국민주택채권·법무사 수수료 등 합계"
            value={state.registration?.value ?? ""}
            onChange={(v) => setValue("registration", v)}
            error={state.registration?.error}
          />
        )}
      </div>

      <InputField
        label="기타 비용 (없으면 0 입력)"
        name="other"
        suffix="만원"
        placeholder="예: 0"
        hint="이사비·수리비·가전 구입비 등. 없으면 0을 직접 입력하세요."
        value={state.other?.value ?? ""}
        onChange={(v) => setValue("other", v)}
        error={state.other?.error}
      />

      {/* ── 자금 조달 ── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InputField
          label="대출금 (없으면 0 입력)"
          name="loan"
          suffix="만원"
          placeholder="예: 30,000"
          hint="LTV 계산기 결과를 넣어보세요."
          value={state.loan?.value ?? ""}
          onChange={(v) => setValue("loan", v)}
          error={state.loan?.error}
        />
        <InputField
          label="승계 임대보증금 (없으면 0 입력)"
          name="deposit"
          suffix="만원"
          placeholder="예: 0"
          hint="갭투자 등 임대차를 승계하는 경우"
          value={state.deposit?.value ?? ""}
          onChange={(v) => setValue("deposit", v)}
          error={state.deposit?.error}
        />
      </div>

      {/* ── 결과 ── */}
      {outcome?.status === "needsInput" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-bold">입력이 더 필요합니다</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {outcome.missing.includes("housePrice") && (
              <li>매매가를 입력하세요.</li>
            )}
            {outcome.missing.includes("registrationCost") && (
              <li>
                등기·법무 비용을 <strong>금액 직접 입력</strong> 또는{" "}
                <strong>포함하지 않음</strong> 중 하나로 선택하세요. 실제로는
                항상 발생하는 비용이므로 기본값 0원을 적용하지 않습니다.
              </li>
            )}
          </ul>
        </div>
      )}

      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 pt-2 duration-300">
          <div className={CARD_ROW}>
            {unitCard(
              "실투자금 (필요한 자기자금)",
              result.equityWon,
              result.isEquityNegative
                ? "대출금과 보증금 합이 총 필요자금을 넘습니다 — 입력을 확인하세요"
                : "총 필요자금 − 대출금 − 승계 보증금",
              result.isEquityNegative ? "danger" : "highlight",
            )}
          </div>

          <div className={CARD_ROW}>
            {unitCard("총 필요자금", result.totalRequiredWon, "매매가 + 부대비용")}
            {unitCard("총 부대비용", result.totalExtraCostWon, `매매가의 ${result.extraCostRatioPct.toFixed(2)}%`)}
          </div>

          <div className={`rounded-2xl border border-slate-200 bg-white p-5 text-sm ${CARD_PX}`}>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">
              부대비용 내역
            </p>
            <dl className="space-y-1.5">
              <div className={COST_ROW}>
                <dt className={`${COST_LABEL} text-slate-500`}>
                  취득세 합계{" "}
                  {result.acquisitionDetail.reductionWon > 0 && (
                    <span className="inline-block text-xs text-brand-600">
                      (감면 {formatKRW(result.acquisitionDetail.reductionWon)})
                    </span>
                  )}
                </dt>
                <dd className={`${COST_AMOUNT} font-semibold text-slate-800`}>
                  <WonAmount won={result.acquisitionTaxWon} />
                </dd>
              </div>
              <div className={COST_ROW}>
                <dt className={`${COST_LABEL} text-slate-500`}>
                  {result.brokerageBandLabel ? (
                    <>
                      최대 중개보수{" "}
                      <span className="inline-block">({result.brokerageBandLabel})</span>
                    </>
                  ) : (
                    "중개보수 (직접 입력)"
                  )}
                </dt>
                <dd className={`${COST_AMOUNT} text-slate-700`}>
                  <WonAmount won={result.brokerageFeeWon} />
                </dd>
              </div>
              {result.brokerageVatWon > 0 && (
                <div className={COST_ROW}>
                  <dt className={`${COST_LABEL} text-slate-500`}>중개보수 부가가치세</dt>
                  <dd className={`${COST_AMOUNT} text-slate-700`}>
                    <WonAmount won={result.brokerageVatWon} />
                  </dd>
                </div>
              )}
              <div className={COST_ROW}>
                <dt className={`${COST_LABEL} text-slate-500`}>등기·법무 비용</dt>
                <dd className={`${COST_AMOUNT} text-slate-700`}>
                  <WonAmount won={result.registrationCostWon} />
                </dd>
              </div>
              <div className={COST_ROW}>
                <dt className={`${COST_LABEL} text-slate-500`}>기타 비용</dt>
                <dd className={`${COST_AMOUNT} text-slate-700`}>
                  <WonAmount won={result.otherCostWon} />
                </dd>
              </div>
              <div className={`${COST_ROW} border-t border-slate-100 pt-1.5`}>
                <dt className={`${COST_LABEL} font-bold text-slate-700`}>= 총 부대비용</dt>
                <dd className={`${COST_AMOUNT} font-black text-brand-700`}>
                  <WonAmount won={result.totalExtraCostWon} />
                </dd>
              </div>
            </dl>
          </div>

          {/* 다음 단계 — 값 인계 */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
            <p className="font-bold text-slate-900">
              이 매물의 임대수익률도 확인해 보세요
            </p>
            <p className="mt-2 leading-relaxed">
              매입가·대출금·보증금이 그대로 채워집니다. 월세와 대출 금리를
              입력하면 수익률이 계산되며, 옮겨진 값은 수정할 수 있습니다.
            </p>
            <Link
              // 화면에 보이기만 해도 미리 가져오기(prefetch) 요청이 입력값 쿼리를 서버로 보낸다. 클릭할 때만 요청한다.
              prefetch={false}
              href={initialCostToYieldUrl({
                purchasePriceWon: priceWon,
                loanWon,
                depositWon: rentDepositWon,
                extraCostWon: result.totalExtraCostWon,
              })}
              className="mt-3 inline-flex items-center gap-1 font-bold text-brand-700 underline underline-offset-2 hover:text-brand-900"
            >
              임대수익률 계산기로 이어서 계산 →
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              취득 부대비용 <UnitAmount won={result.totalExtraCostWon} />도 함께
              전달되어, 수익률 계산기의 실투자금이 이 화면의 실투자금(
              <UnitAmount won={result.equityWon} />)과 같은 정의로 계산됩니다.
            </p>
          </div>

          {result.notes.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              <ul className="list-disc space-y-1 pl-5">
                {result.notes.map((n, i) => (
                  <li key={i}><WonText>{n}</WonText></li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
            <p className="font-bold">대출 한도도 함께 확인하세요</p>
            <p className="mt-2 leading-relaxed">
              대출금은 담보 기준(LTV)과 소득 기준(DSR)을 모두 충족해야 하며,
              실제 승인 한도는 금융회사 심사·담보평가·상품별 한도 등에 따라 두
              계산 결과보다 낮을 수 있습니다. 두 계산기에서 확인한 금액을 위
              대출금 칸에 넣어보세요.
            </p>
          </div>

          <PolicyNote
            metas={result.metas}
            extra={[
              "취득세는 세목마다 원 단위까지 계산합니다. 실제로 낼 때는 일의 자리 끝수를 버리므로(지방세기본법 제59조) 몇십 원 안쪽의 차이가 날 수 있습니다.",
              "중개보수는 상한요율 기준 예상 최대 금액입니다. 실제 보수는 그 범위 안에서 협의로 정해지므로 이보다 낮을 수 있습니다.",
              `주택 중개보수는 시·도 조례로 정해집니다. 조례가 국토교통부 상한과 일치함을 확인한 지역은 ${VERIFIED_LOCAL_ORDINANCES.join("·")}이며, 그 외 지역은 해당 시·도 조례를 확인해야 합니다. 이 결과는 국토교통부 상한 기준 참고값입니다.`,
              "등기·법무 비용은 입력하신 금액으로 계산합니다. 국민주택채권 할인율이 매일 달라져 자동 계산하지 않습니다.",
            ]}
          />
        </div>
      )}
    </div>
  );
}
