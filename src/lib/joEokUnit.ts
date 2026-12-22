/**
 * 억 단위로 줄여 쓴 금액을 조와 억으로 나눈다. 실투자금 결과 화면의 표시 전용이다.
 *
 *   "약 1141695.9억" → ["약 114조", "1,695.9억"]
 *   "-2000000억"     → ["-200조"]
 *   "약 4.5억"       → ["약 4.5억"]   (1조원 미만은 그대로)
 *
 * 이미 반올림된 글자를 나누기만 하므로 자릿수와 '약' 표시가 바뀌지 않는다. 다시 계산하거나 반올림하지 않는다.
 */
export function splitJoEok(text: string): string[] {
  const match = /^(약 )?(-?)(\d+)(\d{4})(\.\d)?억$/.exec(text);
  if (!match) return [text];

  const [, approx = "", sign, jo, eokDigits, fraction = ""] = match;
  const eok = Number(eokDigits);
  const head = `${approx}${sign}${Number(jo).toLocaleString("ko-KR")}조`;
  return eok === 0 && !fraction ? [head] : [head, `${eok.toLocaleString("ko-KR")}${fraction}억`];
}
