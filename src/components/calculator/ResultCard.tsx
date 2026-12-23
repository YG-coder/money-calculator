import { formatKRW } from "@/lib/loan";
import { keepAmounts } from "./keepAmounts";
import WonAmount from "./WonAmount";
import { BOX_X_5 } from "./zoomLayout";

interface ResultCardProps {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
  danger?: boolean;
}

/** 값 속의 원 단위 금액은 글자를 크게 키워 한 줄에 안 들어갈 때 쉼표 뒤에서만 줄이 바뀐다. 글자는 바뀌지 않는다. */
function cardValue(value: string) {
  return value.split(/(-?\d{1,3}(?:,\d{3})*원)/).map((part, i) => {
    const won = Number(part.replace(/[,원]/g, ""));
    return i % 2 && Number.isSafeInteger(won) && formatKRW(won) === part ? <WonAmount key={i} won={won} /> : part;
  });
}

export default function ResultCard({ label, value, sub, highlight, danger }: ResultCardProps) {
  return (
    <div className={`result-card rounded-2xl p-5 ${BOX_X_5} flex flex-col gap-1 border
      ${highlight ? "bg-brand-600 border-brand-700 text-white"
        : danger   ? "bg-red-50 border-red-200 text-slate-800"
        : "bg-slate-50 border-slate-200 text-slate-800"}`}>
      <p className={`text-xs font-semibold tracking-widest uppercase
        ${highlight ? "text-brand-200" : "text-slate-500"}`}>{label}</p>
      <p className={`text-2xl font-black tabular-nums leading-tight
        ${highlight ? "text-white" : danger ? "text-red-600" : "text-slate-900"}`}>{cardValue(value)}</p>
      {sub && (
        <p className={`text-xs mt-0.5 ${highlight ? "text-brand-200" : "text-slate-500"}`}>{keepAmounts(sub)}</p>
      )}
    </div>
  );
}
