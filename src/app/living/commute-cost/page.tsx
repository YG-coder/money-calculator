// src/app/living/commute-cost/page.tsx
import type { Metadata } from "next";
import { buildMetadata, BASE_URL } from "@/lib/metadata";
import CalcShell, { type CalcExample } from "@/components/calculator/CalcShell";
import CommuteCostCalc from "@/components/calculator/CommuteCostCalc";

export const metadata: Metadata = buildMetadata({
  slug: "living/commute-cost",
  title: "자가용·대중교통 출퇴근비 비교 계산기 — 한 달 교통비 차이",
  description:
    "편도 거리·연비·유가·통행료·주차비와 대중교통 요금으로 한 달 출퇴근비를 계산합니다. 전부 자가용, 전부 대중교통, 며칠만 대중교통인 경우를 나란히 비교하고, 월 주차권을 유지할 때와 사지 않을 때의 차이도 계산합니다.",
  keywords: [
    "출퇴근비계산기",
    "자가용대중교통비교",
    "출퇴근교통비계산",
    "유류비계산기",
    "월주차비계산",
  ],
});

const crumbs = [
  { name: "홈", url: BASE_URL },
  { name: "생활비 계산기", url: `${BASE_URL}/living` },
  {
    name: "자가용·대중교통 출퇴근비 비교 계산기",
    url: `${BASE_URL}/living/commute-cost`,
  },
];

// 아래 예시의 유가 1,700원/L 와 편도 요금 1,600원은 계산 방법을 보이기 위한 값이다.
// 실제 가격을 뜻하지 않는다.
const EXAMPLES: CalcExample[] = [
  {
    title: "5일만 대중교통, 월 주차권 유지",
    desc: "편도 20km · 월 20일 · 연비 10km/L · 유가 1,700원/L · 통행료 하루 1,000원 · 월 주차권 6만원 · 편도 요금 1,600원",
    inputs: [
      { label: "자가용", value: "15일" },
      { label: "대중교통", value: "5일" },
    ],
    results: [
      { label: "전부 자가용", value: "216,000원" },
      { label: "5일만 대중교통", value: "193,000원", highlight: true },
      { label: "차이", value: "23,000원 절약" },
    ],
    note: "월 주차권 6만원은 차를 5일 덜 타도 그대로 듭니다.",
  },
  {
    title: "5일만 대중교통, 주차권 대신 일일 주차",
    desc: "위와 같은 조건에서 월 주차권을 사지 않고 차를 탄 날만 하루 3,000원을 내는 경우",
    inputs: [
      { label: "자가용", value: "15일" },
      { label: "대중교통", value: "5일" },
    ],
    results: [
      { label: "전부 자가용", value: "216,000원" },
      { label: "5일만 대중교통", value: "178,000원", highlight: true },
      { label: "차이", value: "38,000원 절약" },
    ],
    note: "주차비가 6만원에서 4만 5천원(3,000원 × 15일)으로 줄어듭니다.",
  },
];

const FAQ = [
  {
    q: "월 주차권 유지와 사지 않음은 무엇이 다른가요?",
    a: "월 주차권은 차를 며칠 덜 타도 한 달 요금이 그대로 듭니다. 유지를 고르면 대중교통만 타는 달에도 주차권 값이 비용에 남고, 사지 않음을 고르면 주차권 값은 빠지고 차를 타는 날에만 일일 주차 요금을 계산합니다. 이미 결제했거나 해지할 수 없다면 유지를 고르세요.",
  },
  {
    q: "유가와 대중교통 요금에 처음 들어 있는 값은 무엇인가요?",
    a: "계산 방법을 바로 볼 수 있도록 넣어 둔 예시값입니다. 실제 가격이 아니므로 주유소 가격과 본인이 내는 교통 요금으로 바꿔 입력하세요. 대중교통 요금은 환승을 포함해 한 번 가는 데 드는 금액을 넣습니다.",
  },
  {
    q: "자동차세와 보험료는 왜 빠져 있나요?",
    a: "차를 계속 갖고 있으면 출퇴근 수단을 바꿔도 그대로 나가는 돈이라 비교 결과를 바꾸지 않기 때문입니다. 소모품·정비비처럼 주행거리에 따라 달라지는 비용도 이 계산에는 넣지 않았습니다.",
  },
  {
    q: "통행료와 대중교통 요금의 단위가 다른 이유는 무엇인가요?",
    a: "통행료는 하루에 오가며 내는 금액의 합(왕복)으로, 대중교통 요금은 한 번 가는 금액(편도)으로 받습니다. 대중교통 요금은 계산할 때 2를 곱해 하루 왕복으로 바꿉니다. 입력란 옆에 단위를 표시해 두었습니다.",
  },
  {
    q: "실연비는 어떤 값을 넣나요?",
    a: "공인연비가 아니라 실제로 나오는 연비를 넣습니다. 계기판의 평균 연비나, 주유한 양과 그 사이 달린 거리로 계산한 값을 쓰면 됩니다. 입력란의 단위는 주유하는 차량 기준(km/L, 원/L)이며, 전기차는 충전 단위가 달라 이 표기와 맞지 않습니다.",
  },
];

export default function Page() {
  return (
    <CalcShell
      title="자가용·대중교통 출퇴근비 비교 계산기"
      description="자가용과 대중교통의 한 달 출퇴근비를 계산하고, 며칠만 바꿨을 때 달라지는 금액을 비교합니다."
      icon="🚗"
      slug="living/commute-cost"
      breadcrumb={crumbs}
      calculator={<CommuteCostCalc />}
      examples={EXAMPLES}
      faq={FAQ}
      guide={
        <>
          <h2 className="text-xl font-bold text-slate-900">계산식</h2>
          <p>
            이 계산기는 사칙연산만 사용합니다. 유가와 교통 요금은 사용자가
            입력한 값을 그대로 쓰며, 사이트가 시세를 불러오지 않습니다.
          </p>

          <div className="my-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[460px] text-sm">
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
                    연료비
                  </td>
                  <td className="px-4 py-3">
                    편도 거리 × 2 × 자가용을 탄 날 수 ÷ 연비 × 유가
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    통행료
                  </td>
                  <td className="px-4 py-3">
                    하루 왕복 통행료 × 자가용을 탄 날 수
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    주차비
                  </td>
                  <td className="px-4 py-3">
                    월 주차권은 한 달 요금 그대로, 일일 주차는 요금 × 자가용을
                    탄 날 수
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    대중교통
                  </td>
                  <td className="px-4 py-3">
                    편도 요금 × 2 × 대중교통을 탄 날 수
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            월 주차권이 결과를 가릅니다
          </h2>
          <p>
            연료비와 통행료는 차를 덜 탄 만큼 줄어들지만,{" "}
            <strong>월 주차권은 며칠을 덜 타도 전액이 남습니다.</strong> 그래서
            며칠만 대중교통으로 바꿀 때는 주차권을 해지할 수 있는지에 따라
            줄어드는 금액이 달라집니다.
          </p>
          <p>
            계산기는 이 차이를 선택으로 받습니다. 주차권을 그대로 두면 한 달
            요금을 모든 경우에 넣고, 사지 않으면 차를 타는 날에만 일일 주차
            요금을 넣습니다. 전부 자가용으로 다니는 달은 어느 쪽을 고르든 월
            주차권 요금으로 계산합니다.
          </p>

          <h2 className="text-xl font-bold text-slate-900">
            이 계산기가 하지 않는 것
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              어느 수단이 낫다고 판단하거나 권하지 않습니다. 이동 시간이나
              편의는 금액으로 바꾸지 않습니다.
            </li>
            <li>
              자동차세·보험료와, 소모품·정비비처럼 주행거리에 따라 달라지는
              비용은 넣지 않습니다.
            </li>
            <li>
              정기권·환급형 교통카드처럼 이용 횟수에 따라 요금이 달라지는
              할인은 계산하지 않습니다. 할인을 반영하려면 할인된 뒤의 편도
              요금을 직접 넣으세요.
            </li>
            <li>
              차이는 한 달 기준이며, 전부 자가용으로 다닐 때와 비교한
              금액입니다.
            </li>
          </ul>
        </>
      }
      relatedCalcs={[
        {
          label: "월급날까지 하루 생활비 계산기",
          href: "/living/daily-budget",
          icon: "📅",
        },
        {
          label: "월 잉여자금 계산기",
          href: "/living/monthly-surplus",
          icon: "🧮",
        },
        { label: "목표 저축 계산기", href: "/funds/goal-savings", icon: "🎯" },
        { label: "비상자금 계산기", href: "/funds/emergency-fund", icon: "🛟" },
      ]}
      relatedGuides={[]}
    />
  );
}
