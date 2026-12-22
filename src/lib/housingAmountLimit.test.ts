import { describe, expect, it } from "vitest";
import { housingAmountError, housingManToWon, housingWonError, MAX_HOUSING_AMOUNT_WON } from "./housingAmountLimit";

const OVER = "취득가액은 100조원 이하로 입력해주세요";
const FORMAT = "숫자만 입력할 수 있습니다";

describe("만원 입력 문자열", () => {
  it.each([
    ["", undefined],
    ["0", undefined],
    ["9999999999", undefined],
    ["10000000000", undefined],
    ["10,000,000,000", undefined],
    [" 10000000000 ", undefined],
    ["00010000000000", undefined],
    ["10000000001", OVER],
    ["10,000,000,001", OVER],
    ["900719925474", OVER],
    ["90071992547409930000", OVER],
    ["9".repeat(100), OVER],
    ["1" + "0".repeat(400), OVER], // Number 로 바꾸면 Infinity 가 되는 길이
    ["-5000", FORMAT],
    ["NaN", FORMAT],
    ["Infinity", FORMAT],
    ["1e5", FORMAT],
    ["12.5", FORMAT],
  ])("%s", (input, expected) => {
    expect(housingAmountError("취득가액", input)).toBe(expected);
  });

  it("숫자로 바꾸면 같아지는 초과값도 문자열로 구분한다", () => {
    const over = "10000000000" + "0".repeat(10) + "1";
    expect(Number(over)).toBe(Number(over.slice(0, -1) + "0"));
    expect(housingAmountError("대출금", over)).toBe("대출금은 100조원 이하로 입력해주세요");
  });
});

describe("원 단위 금액", () => {
  it("0원부터 100조원까지의 정수만 받는다", () => {
    for (const won of [0, 1, MAX_HOUSING_AMOUNT_WON]) expect(housingWonError("매매가", won)).toBeNull();
    for (const won of [-1, 0.5, NaN, Infinity, -Infinity]) expect(housingWonError("매매가", won)).toBe("매매가는 0원 이상의 정수여야 합니다");
    expect(housingWonError("매매가", MAX_HOUSING_AMOUNT_WON + 1)).toBe("매매가는 100조원 이하로 입력해주세요");
  });

  it("원 단위 금액을 만원으로 나눠 넘겨도 원래 금액으로 돌아온다", () => {
    for (const won of [1, 599_999_999, 600_000_001, 899_999_999, 99_999_999_999_999, 33_333_333_333_333, MAX_HOUSING_AMOUNT_WON])
      expect(housingManToWon(won / 10_000)).toBe(won);
    expect(Number.isInteger(housingManToWon(0.00005))).toBe(false); // 0.5원은 바로잡지 않는다
  });
});
