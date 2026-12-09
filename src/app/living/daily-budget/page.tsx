// src/app/living/daily-budget/page.tsx
import type { Metadata } from "next";
import { buildMetadata, BASE_URL } from "@/lib/metadata";
import CalcShell, { type CalcExample } from "@/components/calculator/CalcShell";
import DailyBudgetCalc from "@/components/calculator/DailyBudgetCalc";

export const metadata: Metadata = buildMetadata({
  slug: "living/daily-budget",
  title: "월급날까지 하루 생활비 계산기 — 남은 잔액을 남은 날로 나누기",
  description:
    "현재 통장 잔액에서 월급 전에 빠져나갈 카드값·자동이체와 남겨 둘 돈을 빼고, 월급날까지 남은 일수로 나눠 하루 예산을 계산합니다. 기준일은 포함하고 월급일은 빼며, 하루 예산은 원 미만을 버립니다.",
  keywords: [
    "하루생활비계산기",
    "월급날까지생활비",
    "하루예산계산기",
    "남은생활비계산",
    "일일생활비",
  ],
});

const crumbs = [
  { name: "홈", url: BASE_URL },
  { name: "생활비 계산기", url: `${BASE_URL}/living` },
  {
    name: "월급날까지 하루 생활비 계산기",
    url: `${BASE_URL}/living/daily-budget`,
  },
];

const EXAMPLES: CalcExample[] = [
  {
    title: "12월 9일 기준, 월급일 12월 21일",
    desc: "잔액 36만원 · 아직 빠져나갈 카드값 12만원 · 남겨 둘 돈 0원",
    inputs: [
      { label: "통장 잔액", value: "360,000원" },
      { label: "예정 출금", value: "120,000원" },
    ],
    results: [
      { label: "쓸 수 있는 총액", value: "240,000원" },
      { label: "남은 일수", value: "12일" },
      { label: "하루 예산", value: "20,000원", highlight: true },
    ],
    note: "12월 9일부터 20일까지 12일입니다. 월급일인 21일은 세지 않습니다.",
  },
  {
    title: "12월 16일 기준, 월급일 12월 21일",
    desc: "잔액 20만원 · 카드값 12만원이 아직 빠져나가지 않은 경우",
    inputs: [
      { label: "통장 잔액", value: "200,000원" },
      { label: "예정 출금", value: "120,000원" },
    ],
    results: [
      { label: "쓸 수 있는 총액", value: "80,000원" },
      { label: "남은 일수", value: "5일" },
      { label: "하루 예산", value: "16,000원", highlight: true },
    ],
    note: "카드값이 이미 빠져나갔다면 잔액에 반영되어 있으므로 예정 출금에 0을 넣습니다.",
  },
];

const FAQ = [
  {
    q: "이미 빠져나간 카드값도 예정 출금에 넣나요?",
    a: "넣지 않습니다. 이미 빠져나간 금액은 현재 통장 잔액에 반영되어 있어서, 다시 넣으면 같은 돈을 두 번 빼게 됩니다. 기준일부터 월급일 전날까지 아직 빠져나가지 않은 카드값·자동이체만 넣으세요. 남은 출금이 없으면 0을 입력합니다.",
  },
  {
    q: "남은 일수는 어떻게 세나요?",
    a: "기준일을 포함하고 월급일을 뺍니다. 기준일이 12월 9일이고 월급일이 12월 21일이면 9일부터 20일까지 12일입니다. 월급일 당일은 새로 들어온 월급으로 쓰는 날로 보기 때문입니다.",
  },
  {
    q: "하루 예산은 왜 원 미만을 버리나요?",
    a: "반올림해서 올리면 매일 예산대로 써도 월급일 전에 돈이 조금 모자랄 수 있기 때문입니다. 버린 금액은 월급일 전날까지 남는 자투리로 따로 알려 드립니다.",
  },
  {
    q: "기준일을 오늘이 아닌 날짜로 바꿔도 되나요?",
    a: "바꿀 수 있습니다. 기준일은 처음에 오늘로 채워지지만, 잔액을 확인한 날이 다르거나 지난 날짜의 계산을 다시 해 보려면 날짜를 직접 고르면 됩니다. 이때 통장 잔액도 그 날짜의 금액을 넣어야 합니다.",
  },
  {
    q: "쓸 수 있는 돈이 모자라면 어떻게 표시되나요?",
    a: "월급 전 예정 출금과 남겨 둘 돈의 합이 잔액보다 크면 하루 예산을 계산하지 않고 부족액을 표시합니다. 계산기는 금액만 보여 주며, 부족한 돈을 어떻게 마련할지는 안내하지 않습니다.",
  },
];

export default function Page() {
  return (
    <CalcShell
      title="월급날까지 하루 생활비 계산기"
      description="통장 잔액에서 월급 전에 빠져나갈 돈을 빼고, 월급날까지 남은 날로 나눠 하루 예산을 계산합니다."
      icon="📅"
      slug="living/daily-budget"
      breadcrumb={crumbs}
      calculator={<DailyBudgetCalc />}
      examples={EXAMPLES}
      faq={FAQ}
      guide={
        <>
          <h2 className="text-xl font-bold text-slate-900">계산식</h2>
          <p>
            이 계산기는 뺄셈과 나눗셈, 날짜 차이만 사용합니다. 세율·요율 같은
            제도 수치를 쓰지 않으므로 제도가 바뀌어도 결과가 달라지지 않습니다.
          </p>

          <div className="my-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">항목</th>
                  <th className="px-4 py-3 text-left font-semibold">
                    계산식
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    쓸 수 있는 총액
                  </td>
                  <td className="px-4 py-3">
                    현재 통장 잔액 − 월급 전 예정 출금 − 남겨 둘 돈
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    남은 일수
                  </td>
                  <td className="px-4 py-3">
                    다음 월급일 − 기준일 (기준일 포함, 월급일 제외)
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    하루 예산
                  </td>
                  <td className="px-4 py-3">
                    쓸 수 있는 총액 ÷ 남은 일수 (원 미만 버림)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            같은 돈을 두 번 빼지 않으려면
          </h2>
          <p>
            가장 흔한 오차는 이미 빠져나간 돈을 예정 출금에 또 넣는 것입니다.
            기준은 출금 예정일이 아니라{" "}
            <strong>그 돈이 지금 잔액에서 이미 빠졌는지</strong>입니다. 통장
            거래 내역에 출금으로 찍혀 있으면 넣지 않고, 아직 찍히지 않았으면
            넣습니다.
          </p>
          <p>
            같은 달이라도 잔액을 확인한 날에 따라 값이 달라집니다. 카드값
            12만원이 빠져나가기 전에는 예정 출금에 12만원을 넣고, 빠져나간
            뒤에는 줄어든 잔액을 넣고 예정 출금은 0으로 둡니다.
          </p>

          <h2 className="text-xl font-bold text-slate-900">
            이 계산기가 하지 않는 것
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              하루 예산이 많다·적다를 평가하지 않습니다. 적정 생활비나 지출
              비율도 제시하지 않습니다.
            </li>
            <li>
              남은 기간에 똑같이 나눈 금액만 계산합니다. 주말이나 약속처럼 날에
              따라 달라지는 지출은 반영하지 않습니다.
            </li>
            <li>
              월급일 전에 들어올 다른 수입은 계산에 넣지 않습니다. 들어올 돈이
              확실하면 잔액에 더해 입력할 수 있습니다.
            </li>
          </ul>
        </>
      }
      relatedCalcs={[
        {
          label: "월 잉여자금 계산기",
          href: "/living/monthly-surplus",
          icon: "🧮",
        },
        {
          label: "출퇴근비 비교 계산기",
          href: "/living/commute-cost",
          icon: "🚗",
        },
        { label: "비상자금 계산기", href: "/funds/emergency-fund", icon: "🛟" },
        { label: "목표 저축 계산기", href: "/funds/goal-savings", icon: "🎯" },
      ]}
      relatedGuides={[]}
    />
  );
}
