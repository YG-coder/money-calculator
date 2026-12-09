// src/app/living/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/metadata";

export const metadata: Metadata = buildMetadata({
  slug: "living",
  title: "생활비 계산기 — 하루 생활비·월 잉여자금·출퇴근비",
  description:
    "오늘 잔액으로 월급날까지 하루에 쓸 금액, 한 달 소득에서 지출을 빼고 남는 금액, 자가용과 대중교통의 출퇴근비 차이를 계산합니다. 소비 수준을 평가하거나 권하지 않고 금액만 계산합니다.",
  keywords: [
    "생활비계산기",
    "하루생활비계산기",
    "월잉여자금계산기",
    "출퇴근비계산기",
    "고정비계산",
  ],
});

// 허브 첫 화면에는 이 세 계산기만 둔다.
const LIVING_CALCS = [
  {
    title: "월급날까지 하루 생활비 계산기",
    question: "오늘 잔액으로 월급날까지 버틸 금액",
    desc: "통장 잔액에서 월급 전에 빠져나갈 돈과 남겨 둘 돈을 빼고, 남은 날 수로 나눠 하루 예산을 계산합니다.",
    href: "/living/daily-budget",
    icon: "📅",
  },
  {
    title: "월 잉여자금 계산기",
    question: "한 달 소득에서 지출을 빼고 남는 금액",
    desc: "월 소득과 7개 지출 항목으로 매달 남는 금액과 연간 환산 금액을 계산합니다.",
    href: "/living/monthly-surplus",
    icon: "🧮",
  },
  {
    title: "자가용·대중교통 출퇴근비 비교 계산기",
    question: "출퇴근 수단을 바꿨을 때 달라지는 금액",
    desc: "연료비·주차비·통행료와 대중교통 요금으로 한 달 출퇴근비를 비교합니다. 며칠만 바꾸는 경우도 계산합니다.",
    href: "/living/commute-cost",
    icon: "🚗",
  },
];

export default function Page() {
  return (
    <>
      <section className="bg-gradient-to-br from-brand-600 via-brand-600 to-brand-700 px-4 py-14 text-white">
        <div className="mx-auto max-w-4xl">
          <nav className="mb-4 flex items-center gap-1.5 text-xs text-brand-300">
            <Link href="/" className="transition-colors hover:text-white">
              홈
            </Link>
            <span>›</span>
            <span className="font-semibold text-white">생활비</span>
          </nav>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-200">
            무료 생활비 계산기
          </p>
          <h1 className="mb-3 text-3xl font-black leading-tight md:text-4xl">
            생활비 계산기
          </h1>
          <p className="max-w-xl text-base text-brand-100">
            이번 달에 쓸 수 있는 돈과 매달 나가는 돈을 계산합니다. 금액만
            계산하며 소비 수준을 평가하거나 권하지 않습니다.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="mb-6 text-xl font-black text-slate-800">
          전체 생활비 계산기
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LIVING_CALCS.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-200 hover:border-brand-200 hover:shadow-md"
            >
              <div className="mb-3 flex items-start justify-between">
                <span className="text-3xl">{c.icon}</span>
              </div>
              <p className="mb-1 text-xs font-bold text-brand-700">
                {c.question}
              </p>
              <h3 className="mb-1.5 font-black text-slate-900 transition-colors group-hover:text-brand-600">
                {c.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-500">{c.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-slate-100 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-14 text-[15px] leading-relaxed text-slate-600 sm:px-6">
          <h2 className="mb-4 text-2xl font-black text-slate-900">
            세 계산기는 서로 다른 질문에 답합니다
          </h2>
          <p className="mb-4">
            세 계산기 모두 생활비를 다루지만 보는 기간과 넣는 값이 다릅니다.
            지금 궁금한 것이 어느 쪽인지에 따라 고르세요.
          </p>

          <div className="mb-8 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-slate-200 p-3 text-left">
                    계산기
                  </th>
                  <th className="border border-slate-200 p-3 text-left">
                    답하는 질문
                  </th>
                  <th className="border border-slate-200 p-3 text-left">
                    넣는 값
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-200 p-3 font-semibold text-slate-800">
                    하루 생활비
                  </td>
                  <td className="border border-slate-200 p-3">
                    오늘 잔액으로 월급날까지 버틸 금액
                  </td>
                  <td className="border border-slate-200 p-3">
                    통장 잔액, 월급일, 월급 전에 빠져나갈 돈
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-200 p-3 font-semibold text-slate-800">
                    월 잉여자금
                  </td>
                  <td className="border border-slate-200 p-3">
                    한 달 소득에서 지출을 빼고 남는 금액
                  </td>
                  <td className="border border-slate-200 p-3">
                    월 소득과 한 달 지출 7개 항목
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-200 p-3 font-semibold text-slate-800">
                    출퇴근비 비교
                  </td>
                  <td className="border border-slate-200 p-3">
                    출퇴근 수단을 바꿨을 때 달라지는 금액
                  </td>
                  <td className="border border-slate-200 p-3">
                    거리·연비·유가·주차비와 대중교통 요금
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 className="mb-4 text-2xl font-black text-slate-900">
            같은 돈을 두 번 세지 않으려면
          </h2>
          <p className="mb-4">
            하루 생활비 계산기는 <strong className="text-slate-900">통장에
            실제로 남아 있는 금액</strong>에서 출발합니다. 이미 빠져나간 돈은
            잔액에 반영되어 있으므로 다시 빼지 않습니다. 월 잉여자금 계산기는{" "}
            <strong className="text-slate-900">한 달 전체의 소득과 지출</strong>
            을 넣으므로, 두 계산기의 결과는 서로 다른 값이고 한쪽 결과를 다른
            쪽에 그대로 옮겨 쓰지 않습니다.
          </p>

          <h2 className="mb-4 text-2xl font-black text-slate-900">
            결과를 어떻게 읽어야 하나
          </h2>
          <p className="mb-4">
            계산 결과는 입력한 금액으로만 만든 참고값입니다. 이 사이트는 얼마를
            쓰라거나 어떤 지출을 줄이라고 권하지 않습니다. 금액과 그 금액이
            나온 계산식만 보여 주고, 판단은 이용자에게 맡깁니다.
          </p>
          <p className="mb-4">
            목표 금액을 정해 두고 모으는 계획이나 비상자금·이사자금처럼 앞으로
            필요한 돈은{" "}
            <Link
              href="/funds"
              className="font-semibold text-brand-600 underline underline-offset-2"
            >
              자금계획 계산기
            </Link>
            에서 계산합니다.
          </p>
        </div>
      </section>
    </>
  );
}
