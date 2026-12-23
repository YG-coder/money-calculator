"use client";

import { useCalcState, type FieldDef } from "@/hooks/useCalcState";
import {
  hasFieldErrorIn,
  hasMissingInput,
  isFilled,
  readNum,
} from "@/lib/calcInput";
import { formatKRW } from "@/lib/loan";
import {
  calcCommuteCost,
  type CommuteScenario,
  type ParkingPlan,
} from "@/lib/living";
import InputField from "@/components/calculator/InputField";
import ToggleGroup from "@/components/calculator/ToggleGroup";
import WonAmount from "@/components/calculator/WonAmount";
import { BOX_X_4 } from "@/components/calculator/zoomLayout";

/** 원 단위 입력의 상식적인 상한. 초과하면 오타로 보고 안내한다. */
const MAX_WON = 10_000_000; // 1,000만원

/**
 * 유가와 대중교통 요금은 계산 방법을 바로 볼 수 있도록 넣어 둔 예시값이다.
 * 실제 가격을 뜻하지 않으며, 화면에서도 예시값이라고 밝히고 고쳐 쓰게 한다.
 */
const EXAMPLE_FUEL_PRICE = "1700";
const EXAMPLE_TRANSIT_FARE = "1600";

const overLimit = (v: string) =>
  v && Number(v) > MAX_WON ? "금액을 다시 확인해주세요" : undefined;

const SELECTIONS = {
  parking: ["monthly", "daily", "none"],
  pass: ["keep", "cancel"],
} as const;
type SelectionKey = keyof typeof SELECTIONS;
type SelectionValue<K extends SelectionKey> = (typeof SELECTIONS)[K][number];
const SELECTION_KEYS = Object.keys(SELECTIONS) as SelectionKey[];

const FIELDS: FieldDef[] = [
  ...SELECTION_KEYS.map((key) => ({
    key,
    kind: "integer" as const,
    defaultValue: "0",
    preserveInvalidUrl: true,
    validate: (v: string) =>
      /^\d+$/.test(v) && Number(v) < SELECTIONS[key].length
        ? undefined
        : "선택 조건이 유효하지 않습니다. 해당 조건을 다시 선택해 주세요.",
  })),
  {
    key: "distance",
    kind: "decimal",
    defaultValue: "",
    validate: (v) =>
      v && Number(v) > 500 ? "편도 거리를 다시 확인해주세요" : undefined,
  },
  {
    key: "workDays",
    kind: "integer",
    defaultValue: "",
    validate: (v) => {
      if (!v) return undefined;
      if (Number(v) === 0) return "월 출근일은 1일 이상이어야 합니다";
      if (Number(v) > 31) return "월 출근일은 31일까지 입력할 수 있습니다";
      return undefined;
    },
  },
  {
    key: "efficiency",
    kind: "decimal",
    defaultValue: "",
    validate: (v) => {
      if (!v) return undefined;
      if (Number(v) === 0) return "연비는 0보다 커야 합니다";
      if (Number(v) > 100) return "연비를 다시 확인해주세요";
      return undefined;
    },
  },
  { key: "fuelPrice", kind: "integer", defaultValue: EXAMPLE_FUEL_PRICE, validate: overLimit },
  { key: "toll", kind: "integer", defaultValue: "", validate: overLimit },
  { key: "parkingMonthly", kind: "integer", defaultValue: "", validate: overLimit },
  { key: "parkingDaily", kind: "integer", defaultValue: "", validate: overLimit },
  { key: "fare", kind: "integer", defaultValue: EXAMPLE_TRANSIT_FARE, validate: overLimit },
  {
    key: "switchDays",
    kind: "integer",
    defaultValue: "",
    validate: (v) =>
      v && Number(v) > 31 ? "31일까지 입력할 수 있습니다" : undefined,
  },
];

const PARKING_OPTIONS = [
  { value: "monthly" as const, label: "월 주차권" },
  { value: "daily" as const, label: "일일 주차" },
  { value: "none" as const, label: "주차비 없음" },
];

const PASS_OPTIONS = [
  { value: "keep" as const, label: "그대로 유지" },
  { value: "cancel" as const, label: "사지 않음" },
];

const days = (n: number) => `${n.toLocaleString("ko-KR")}일`;

export default function CommuteCostCalc() {
  const { state, setValue } = useCalcState(FIELDS);

  function selection<K extends SelectionKey>(
    key: K,
  ): [SelectionValue<K>, (v: SelectionValue<K>) => void] {
    const values = SELECTIONS[key] as readonly SelectionValue<K>[];
    return [
      values[readNum(state, key)] ?? values[0],
      (v) => setValue(key, String(values.indexOf(v))),
    ];
  }
  const [parkingKind, setParkingKind] = selection("parking");
  const [passPlan, setPassPlan] = selection("pass");

  // 주소로 들어온 잘못된 선택값은 그 선택을 고칠 때까지 계산을 막는다.
  const selectionError = SELECTION_KEYS.map((key) => state[key]?.error).find(Boolean);

  const usesMonthlyFee = parkingKind === "monthly";
  const usesDailyFee =
    parkingKind === "daily" || (parkingKind === "monthly" && passPlan === "cancel");

  // 지금 화면에 보이는 입력만 필수다. 다른 주차 방식에 남은 값은 계산도 차단도 하지 않는다.
  const activeKeys = [
    "distance",
    "workDays",
    "efficiency",
    "fuelPrice",
    "toll",
    ...(usesMonthlyFee ? ["parkingMonthly"] : []),
    ...(usesDailyFee ? ["parkingDaily"] : []),
    "fare",
    "switchDays",
  ];

  const workDays = readNum(state, "workDays");
  const switchDays = readNum(state, "switchDays");
  const switchOver =
    isFilled(state, "workDays") &&
    isFilled(state, "switchDays") &&
    !state.workDays?.error &&
    switchDays > workDays;

  const hasInputError = hasFieldErrorIn(state, activeKeys) || switchOver;
  const missing = hasMissingInput(state, activeKeys);

  const parking: ParkingPlan =
    parkingKind === "none"
      ? { kind: "none" }
      : parkingKind === "daily"
        ? { kind: "daily", dailyFeeWon: readNum(state, "parkingDaily") }
        : {
            kind: "monthly",
            monthlyFeeWon: readNum(state, "parkingMonthly"),
            whenLessDriving:
              passPlan === "keep"
                ? { kind: "keep" }
                : { kind: "cancel", dailyFeeWon: readNum(state, "parkingDaily") },
          };

  // 곱셈과 나눗셈 몇 번이라 렌더마다 다시 계산한다.
  const outcome =
    missing || hasInputError || selectionError
      ? null
      : calcCommuteCost({
          oneWayKm: readNum(state, "distance"),
          workDays,
          kmPerLiter: readNum(state, "efficiency"),
          fuelPriceWon: readNum(state, "fuelPrice"),
          tollPerDayWon: readNum(state, "toll"),
          parking,
          transitOneWayWon: readNum(state, "fare"),
          transitDays: switchDays,
        });
  const result = outcome?.status === "ok" ? outcome.result : null;

  const passNote =
    parkingKind !== "monthly"
      ? null
      : passPlan === "keep"
        ? "월 주차권을 그대로 낸 경우"
        : "월 주차권을 사지 않은 경우";

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">
        계산에 사용하는 값을 모두 입력하세요. 해당 금액이 없으면 0을 직접 입력해야 합니다.
      </p>

      <div>
        <p className="mb-3 text-sm font-bold text-slate-800">출퇴근 조건</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="편도 거리"
            name="distance"
            value={state.distance?.value ?? ""}
            onChange={(v) => setValue("distance", v)}
            suffix="km"
            hint="집에서 직장까지 한 번 가는 거리"
            error={state.distance?.error}
          />
          <InputField
            label="월 출근일"
            name="workDays"
            value={state.workDays?.value ?? ""}
            onChange={(v) => setValue("workDays", v)}
            suffix="일"
            hint="한 달에 출근하는 날 수"
            error={state.workDays?.error}
          />
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-bold text-slate-800">자가용</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="실연비"
            name="efficiency"
            value={state.efficiency?.value ?? ""}
            onChange={(v) => setValue("efficiency", v)}
            suffix="km/L"
            wideSuffix
            hint="계기판이나 주유 기록으로 확인한 실제 연비"
            error={state.efficiency?.error}
          />
          <InputField
            label="유가"
            name="fuelPrice"
            value={state.fuelPrice?.value ?? ""}
            onChange={(v) => setValue("fuelPrice", v)}
            suffix="원/L"
            wideSuffix
            inputMode="numeric"
            hint="처음 값은 예시입니다. 실제 주유 가격으로 바꾸세요"
            error={state.fuelPrice?.error}
          />
          <InputField
            label="하루 왕복 통행료"
            name="toll"
            value={state.toll?.value ?? ""}
            onChange={(v) => setValue("toll", v)}
            suffix="원/왕복"
            wideSuffix
            inputMode="numeric"
            hint="하루에 오가며 내는 통행료의 합"
            error={state.toll?.error}
          />
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <ToggleGroup
          label="주차 방식"
          value={parkingKind}
          options={PARKING_OPTIONS}
          onChange={setParkingKind}
          gridClass="grid-cols-1 sm:grid-cols-3"
        />

        {usesMonthlyFee && (
          <>
            <InputField
              label="월 주차권 요금"
              name="parkingMonthly"
              value={state.parkingMonthly?.value ?? ""}
              onChange={(v) => setValue("parkingMonthly", v)}
              suffix="원/월"
              wideSuffix
              inputMode="numeric"
              error={state.parkingMonthly?.error}
            />
            <ToggleGroup
              label="차를 덜 타는 달의 월 주차권"
              value={passPlan}
              options={PASS_OPTIONS}
              onChange={setPassPlan}
              hint="월 주차권은 차를 며칠 덜 타도 전액을 냅니다. 해지할 수 있는지에 따라 결과가 달라집니다."
            />
          </>
        )}

        {usesDailyFee && (
          <InputField
            label={
              parkingKind === "monthly"
                ? "주차권 대신 내는 일일 주차 요금"
                : "일일 주차 요금"
            }
            name="parkingDaily"
            value={state.parkingDaily?.value ?? ""}
            onChange={(v) => setValue("parkingDaily", v)}
            suffix="원/일"
            wideSuffix
            inputMode="numeric"
            hint="차를 탄 날에만 내는 금액"
            error={state.parkingDaily?.error}
          />
        )}
      </div>

      <div>
        <p className="mb-3 text-sm font-bold text-slate-800">대중교통</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="편도 대중교통 요금"
            name="fare"
            value={state.fare?.value ?? ""}
            onChange={(v) => setValue("fare", v)}
            suffix="원/편도"
            wideSuffix
            inputMode="numeric"
            hint="환승을 포함해 한 번 가는 요금. 처음 값은 예시입니다"
            error={state.fare?.error}
          />
          <InputField
            label="대중교통으로 바꿀 출근일"
            name="switchDays"
            value={state.switchDays?.value ?? ""}
            onChange={(v) => setValue("switchDays", v)}
            suffix="일"
            hint="월 출근일 가운데 대중교통을 탈 날 수"
            error={
              state.switchDays?.error ||
              (switchOver
                ? `월 출근일(${days(workDays)})보다 많습니다`
                : undefined)
            }
          />
        </div>
      </div>

      {selectionError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {selectionError}
        </p>
      )}

      {hasInputError && !selectionError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          입력값에 확인이 필요한 항목이 있어 결과를 표시하지 않았습니다. 위에
          표시된 항목을 수정해 주세요.
        </p>
      )}

      {result && (
        <div className="space-y-4">
          <p className="text-sm font-bold text-slate-800">한 달 출퇴근비</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
            <ScenarioCard title="전부 자가용" scenario={result.allCar} baseline />
            <ScenarioCard
              title="전부 대중교통"
              scenario={result.allTransit}
              note={passNote}
            />
            <ScenarioCard
              title="일부만 대중교통"
              scenario={result.partial}
              note={result.partial.carDays === workDays ? null : passNote}
            />
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500">
            <p>
              · 차이는 모두 <strong>전부 자가용</strong>일 때와 비교한
              금액입니다.
            </p>
            <p>
              · 연료비는 왕복 거리 × 자가용을 탄 날 수 ÷ 연비 × 유가로
              계산하고 원 단위로 반올림합니다.
            </p>
            <p>
              · 자동차세·보험료는 넣지 않습니다. 차를 계속 갖고 있으면
              출퇴근 수단을 바꿔도 그대로 나가는 돈이기 때문입니다.
              소모품·정비비처럼 주행거리에 따라 달라지는 비용도 이 계산에는
              없습니다.
            </p>
            <p>
              · 입력한 값만으로 계산한 참고용 결과입니다. 어느 수단이 나은지
              판단하거나 권하지 않습니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** 전부 자가용일 때와의 차이를 절약·추가 지출·같음 가운데 하나로 적는다. */
function differenceText(savingWon: number): {
  lead: string;
  text: string;
  tone: string;
} {
  if (savingWon > 0) {
    return {
      lead: "전부 자가용보다",
      text: `${formatKRW(savingWon)} 절약`,
      tone: "text-emerald-700",
    };
  }
  if (savingWon < 0) {
    return {
      lead: "전부 자가용보다",
      text: `${formatKRW(-savingWon)} 추가 지출`,
      tone: "text-red-600",
    };
  }
  return { lead: "전부 자가용과", text: "같음", tone: "text-slate-700" };
}

function ScenarioCard({
  title,
  scenario,
  note,
  baseline,
}: {
  title: string;
  scenario: CommuteScenario;
  note?: string | null;
  baseline?: boolean;
}) {
  const difference = differenceText(scenario.savingWon);
  const rows = [
    { label: "연료비", value: scenario.fuelWon },
    { label: "주차비", value: scenario.parkingWon },
    { label: "통행료", value: scenario.tollWon },
    { label: "대중교통", value: scenario.transitWon },
  ];

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-4 ${BOX_X_4} ${
        baseline ? "border-slate-200 bg-slate-50" : "border-brand-200 bg-white"
      }`}
    >
      <div>
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          자가용 {days(scenario.carDays)} · 대중교통 {days(scenario.transitDays)}
        </p>
      </div>

      <div>
        <p className="text-2xl font-black leading-tight tabular-nums text-slate-900">
          <WonAmount won={scenario.totalWon} />
        </p>
        {baseline ? (
          <p className="mt-1 text-sm font-bold text-slate-500">비교 기준</p>
        ) : (
          <p className="mt-1 text-sm">
            {/* 카드마다 줄 수가 달라지지 않도록 금액은 늘 다음 줄에 둔다. */}
            <span className="block text-slate-500">{difference.lead}</span>{" "}
            <strong className={`whitespace-nowrap ${difference.tone}`}>
              {difference.text}
            </strong>
          </p>
        )}
        {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
      </div>

      <dl className="space-y-1 border-t border-slate-200 pt-3 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-2">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-slate-800">
              {formatKRW(row.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
