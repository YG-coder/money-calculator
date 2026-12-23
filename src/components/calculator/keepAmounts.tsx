/**
 * 문장 속 금액·기간·면적("15,000만원", "360개월", "84㎡")이 숫자와 단위 사이에서 갈라지지 않게 한 덩어리로 묶는다. 단위가 없는 숫자는 건드리지 않는다.
 * 글자는 바꾸지 않고 줄바꿈 위치만 정한다. 갈라질 일이 없던 문장의 모양은 그대로다.
 */
export function keepAmounts(text: string) {
  return text
    .split(/([-+]?\d[\d,.]*(?:(?:조|억|만|천)+원?|원|%p|%|개월|년|배|㎡))/)
    .map((part, i) =>
      i % 2 ? (
        <span key={i} className="whitespace-nowrap">
          {part}
        </span>
      ) : (
        part
      ),
    );
}

/** 예시 항목 이름 중 "금리·기간"처럼 짧게 이어진 말과 "− 방공제"처럼 부호가 앞에 붙은 말이 갈라지지 않게 묶는다. */
export function keepLabel(label: string) {
  return label.split(/([−+=] [가-힣]+|[가-힣]{1,2}·[가-힣]{1,2}(?![가-힣]))/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
