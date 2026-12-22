// 계산 함수를 직접 부를 때 원 미만 금액이 반올림으로 통과하지 않는지, 정상적인 원 단위 금액은 그대로 받는지 확인한다.
import { describe, expect, it } from "vitest";
import { housingManToWon } from "./housingAmountLimit";
import { calcInitialCost, type InitialCostInput } from "./initialCost";
import { calcAcquisitionTax, type AcquisitionTaxInput } from "./realEstate";

const MAX_WON = 100_000_000_000_000;
const NOT_WON = "0원 이상의 정수여야 합니다";
const OVER = "100조원 이하로 입력해주세요";

/** x 보다 큰, 자바스크립트가 표현할 수 있는 가장 작은 수 */
function nextUp(x: number): number {
  const f = new Float64Array([x]);
  new BigUint64Array(f.buffer)[0] += BigInt(1);
  return f[0];
}

// [이름, 원, 만원]
const REJECTED: [string, number, number][] = [
  ["-1원", -1, -0.0001],
  ["-0.01원", -0.01, -0.000001],
  ["0.01원", 0.01, 0.000001],
  ["0.1원", 0.1, 0.00001],
  ["0.5원", 0.5, 0.00005],
  ["0.99원", 0.99, 0.000099],
  ["1.01원", 1.01, 0.000101],
  ["730,000,000.01원", 730_000_000.01, 73_000.000001],
  ["100조원 + 0.02원", 100_000_000_000_000.02, 10_000_000_000.000002],
  ["100조원 + 최소 초과값", nextUp(MAX_WON), nextUp(MAX_WON / 10_000)],
  ["100조원 + 1원", MAX_WON + 1, 10_000_000_000.0001],
  ["100조원 + 1만원", MAX_WON + 10_000, 10_000_000_001],
  ["20자리 정수", Number("90071992547409930000"), Number("90071992547409930000")],
  ["NaN", NaN, NaN],
  ["Infinity", Infinity, Infinity],
  ["-Infinity", -Infinity, -Infinity],
];
const ACCEPTED = [0, 1, 2, 9_999, 10_001, 200_000_000, 200_000_001, 599_999_999, 600_000_001, 730_000_000, 899_999_999, 99_999_999_999_999, MAX_WON];

const tax = (over: Partial<AcquisitionTaxInput>) =>
  calcAcquisitionTax({ priceMan: 73_000, ownership: "second", isAdjustedArea: true, isOver85: true, isMetroArea: false, ...over });
const cost = (over: Partial<InitialCostInput>) =>
  calcInitialCost({
    housePriceWon: 730_000_000,
    acquisition: { ownership: "second", isAdjustedArea: true, isOver85: true, isMetroArea: false, officialPriceMan: 30_000 },
    brokerage: { kind: "auto", includeVat: true },
    registrationCost: { kind: "excluded" },
    otherCostWon: 0,
    loanWon: 0,
    rentDepositWon: 0,
    ...over,
  });
const official = (o: Partial<AcquisitionTaxInput>): Partial<InitialCostInput> => ({
  acquisition: { ownership: "second", isAdjustedArea: true, isOver85: true, isMetroArea: false, ...o },
});

const WON_FIELDS: [string, (won: number) => Partial<InitialCostInput>][] = [
  ["매매가", (won) => ({ housePriceWon: won })],
  ["시가표준액", (won) => official({ officialPriceWon: won })],
  ["중개보수", (won) => ({ brokerage: { kind: "amount", amountWon: won, includeVat: true } })],
  ["등기·법무 비용", (won) => ({ registrationCost: { kind: "amount", amountWon: won } })],
  ["기타 비용", (won) => ({ otherCostWon: won })],
  ["대출금", (won) => ({ loanWon: won })],
  ["승계 임대보증금", (won) => ({ rentDepositWon: won })],
];

describe("받을 수 없는 금액은 바로잡지 않고 거부한다", () => {
  it.each(REJECTED)("취득세: %s", (_, won, man) => {
    expect(() => tax({ priceMan: man, officialPriceMan: 30_000 }), "취득가액").toThrow(RangeError);
    expect(() => tax({ officialPriceMan: man }), "시가표준액(만원)").toThrow(RangeError);
    expect(() => tax({ officialPriceWon: won }), "시가표준액(원)").toThrow(RangeError);
  });

  it.each(REJECTED)("실투자금: %s", (_, won, man) => {
    for (const [name, over] of WON_FIELDS) expect(cost(over(won)).status, name).toBe("invalid");
    expect(cost(official({ officialPriceMan: man })).status, "시가표준액(만원)").toBe("invalid");
  });

  it("변환 함수는 받을 수 없는 금액을 0원이나 상한이 아니라 NaN 으로 돌려준다", () => {
    for (const [name, , man] of REJECTED) expect(housingManToWon(man), name).toBeNaN();
  });

  it("시가표준액 2억원을 1전이라도 넘기면 2억원 이하 제외 규정을 적용하지 않고 거부한다", () => {
    expect(tax({ officialPriceMan: 20_000 }).totalTax).not.toBe(tax({ officialPriceMan: 20_000.0001 }).totalTax);
    expect(() => tax({ officialPriceMan: 20_000.000001 })).toThrow(NOT_WON);
  });

  it("이유를 기존 문구로 알려 주고, 여러 칸이 틀리면 앞 칸부터 알려 준다", () => {
    expect(() => tax({ priceMan: 73_000.000001 })).toThrow(`취득가액은 ${NOT_WON}`);
    expect(() => tax({ priceMan: 10_000_000_000.000002 })).toThrow(`취득가액은 ${OVER}`);
    expect(cost({ ...official({ officialPriceMan: 0.000001 }), loanWon: -1 })).toEqual({ status: "invalid", reason: `주택 시가표준액은 ${NOT_WON}` });
    expect(cost({ ...official({ officialPriceMan: 0.000001 }), housePriceWon: MAX_WON + 1 })).toEqual({ status: "invalid", reason: `매매가는 ${OVER}` });
  });
});

describe("원 단위로 떨어지는 금액은 그대로 받는다", () => {
  it.each(ACCEPTED)("%s원", (won) => {
    const man = won / 10_000;
    expect(housingManToWon(man)).toBe(won);
    expect(() => tax({ priceMan: man, officialPriceMan: man })).not.toThrow();
    expect(tax({ officialPriceMan: man })).toEqual(tax({ officialPriceWon: won }));
    for (const [name, over] of WON_FIELDS) expect(cost(over(won)).status, name).toBe(name === "매매가" && won === 0 ? "needsInput" : "ok");
  });

  it("0.0001만원은 1원이다", () => expect(housingManToWon(0.0001)).toBe(1));

  it("원 → 만원 → 원 변환에서 정상 금액을 하나도 잃지 않고, 바로 옆 숫자는 받지 않는다", () => {
    // 고정된 씨앗의 의사난수: 크기별로 고르게 뽑는다
    let seed = 20261222;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    let lost = 0;
    let leaked = 0;
    for (let i = 0; i < 200_000; i++) {
      const won = Math.floor(random() * 10 ** (1 + (i % 14))) + 1;
      if (housingManToWon(won / 10_000) !== won) lost++;
      if (Number.isInteger(housingManToWon(nextUp(won / 10_000)))) leaked++;
    }
    expect({ lost, leaked }).toEqual({ lost: 0, leaked: 0 });
  });
});
