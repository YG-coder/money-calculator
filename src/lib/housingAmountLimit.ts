// src/lib/housingAmountLimit.ts
// 취득세·실투자금 계산기의 금액 입력 범위. 화면 입력과 계산 함수가 같은 상한을 쓴다.
//
// 상한 100조원은 이 두 계산기가 지원하는 범위일 뿐, 거래금액에 관한 법정 기준이 아니다.
// 모든 금액을 동시에 상한으로 넣어도 합계는 약 423조원으로, JS 숫자가 1원까지 정확한 범위
// (Number.MAX_SAFE_INTEGER, 약 9,007조)의 20분의 1 아래다.
// 상한이 없으면 총 필요자금이 약 9,007조원을 넘는 입력부터 원 단위 금액이 조용히 틀린다.
//
// 다른 계산기에는 적용하지 않는다.

import { droppedCharsMessage, stripFormatting } from "@/lib/calcInput";
import { withParticle } from "@/lib/korean";

export const MAX_HOUSING_AMOUNT_WON = 100_000_000_000_000;
const MAX_HOUSING_AMOUNT_MAN = MAX_HOUSING_AMOUNT_WON / 10_000;
const MAX_MAN_DIGITS = String(MAX_HOUSING_AMOUNT_MAN);

const overLimitMessage = (label: string) =>
  `${withParticle(label, "은/는")} 100조원 이하로 입력해주세요`;
const notWholeWonMessage = (label: string) =>
  `${withParticle(label, "은/는")} 0원 이상의 정수여야 합니다`;

/**
 * 만원 단위 입력 문자열을 검사한다. 숫자로 바꾸면 긴 값의 끝자리가 달라지므로 문자열 그대로 비교한다.
 * 빈 값은 통과시킨다(필수 여부는 각 화면이 정한다).
 */
export function housingAmountError(label: string, input: string): string | undefined {
  const text = stripFormatting(input);
  if (!text) return undefined;
  if (!/^\d+$/.test(text)) return droppedCharsMessage("money");

  const digits = text.replace(/^0+(?=\d)/, "");
  const over =
    digits.length > MAX_MAN_DIGITS.length ||
    (digits.length === MAX_MAN_DIGITS.length && digits > MAX_MAN_DIGITS);
  return over ? overLimitMessage(label) : undefined;
}

/** 원 단위 금액이 0원 이상 100조원 이하의 정수가 아니면 이유를, 맞으면 null 을 돌려준다. */
export function housingWonError(label: string, won: number): string | null {
  if (!Number.isInteger(won) || won < 0) return notWholeWonMessage(label);
  return won > MAX_HOUSING_AMOUNT_WON ? overLimitMessage(label) : null;
}

/**
 * 만원 단위 숫자를 원으로 바꾸기 **전에** 검사한다. 유한한 수·범위·원 단위 여부 순서로 보고, 어긋나면 이유를 돌려준다.
 * 0.0001만원(=1원)처럼 원 단위로 떨어지는 소수는 받는다. 원으로 반올림한 값을 다시 만원으로 나눴을 때 받은 숫자와
 * 똑같아야만 원 단위로 인정하므로, 허용 오차 때문에 원 미만 금액이 통과하는 일이 없다.
 */
export function housingManError(label: string, man: number): string | null {
  if (!Number.isFinite(man) || man < 0) return notWholeWonMessage(label);
  if (man > MAX_HOUSING_AMOUNT_MAN) return overLimitMessage(label);
  return Math.round(man * 10_000) / 10_000 === man ? null : notWholeWonMessage(label);
}

/** 만원 → 원. 받을 수 없는 금액은 0원이나 상한으로 바꾸지 않고 NaN 을 돌려준다. */
export function housingManToWon(man: number): number {
  return housingManError("금액", man) === null ? Math.round(man * 10_000) : NaN;
}

/** 계산 함수용. 범위를 벗어나면 RangeError 를 던진다. */
export function assertHousingWon(label: string, won: number): number {
  const error = housingWonError(label, won);
  if (error) throw new RangeError(error);
  return won;
}

/** 계산 함수용. 만원 단위 금액을 검사해 원으로 돌려준다. 받을 수 없으면 RangeError 를 던진다. */
export function assertHousingMan(label: string, man: number): number {
  const error = housingManError(label, man);
  if (error) throw new RangeError(error);
  return housingManToWon(man);
}
