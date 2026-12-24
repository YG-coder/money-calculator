"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { formatKRW } from "@/lib/loan";

/** 좁은 화면에서 한 줄에 못 들어갈 수 있는 크기. 여기부터는 항상 줄바꿈 위치를 넣는다. */
const WRAPPABLE_FROM_WON = 1_000_000_000;

/** 글자를 크게 확대해 어디서도 줄을 바꿀 수 없을 때만 상자 안에서 접힌다(밖으로 넘치지 않게). */
const AMOUNT = "break-keep [overflow-wrap:anywhere]";

/**
 * 원 단위 금액 한 덩어리. 숫자 중간이나 '원' 앞에서는 줄이 바뀌지 않고, 한 줄에 들어가지 않을 때만 천 단위 쉼표 뒤에서 바뀐다.
 *
 * 10억원 미만은 문자열 그대로 두었다가, 글자 확대 등으로 실제로 한 줄에 들어가지 않을 때만 줄바꿈 위치를 넣는다.
 * 쉼표마다 나뉜 글자는 화면 낭독기가 조각으로 읽을 수 있어 가리고, 한 덩어리로 된 금액을 따로 읽어 준다.
 * 낭독용 금액은 선택되지 않으므로 복사하면 화면의 금액만 한 번 들어간다.
 */
export default function WonAmount({ won }: { won: number }) {
  const alwaysWrappable = Math.abs(won) >= WRAPPABLE_FROM_WON;
  const shown = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const box = shown.current?.parentElement;
    if (alwaysWrappable || !box) return;

    // 줄 수는 줄바꿈 위치를 넣기 전후가 같다(한 줄 길이가 같으므로). 그래서 두 상태를 오가지 않는다.
    const observer = new ResizeObserver(() => {
      const lines = new Set(
        Array.from(shown.current?.getClientRects() ?? [], (r) => Math.round(r.top)),
      );
      setOverflows(lines.size > 1);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [alwaysWrappable]);

  const text = formatKRW(won);
  if (!alwaysWrappable && !overflows) return <span ref={shown} className={AMOUNT}>{text}</span>;

  const groups = text.split(",");
  return (
    <>
      <span className="sr-only select-none">{text}</span>
      <span ref={shown} aria-hidden="true" className={AMOUNT}>
        {groups.map((group, i) => (
          <Fragment key={i}>
            {i > 0 && <wbr />}
            {i < groups.length - 1 ? `${group},` : group}
          </Fragment>
        ))}
      </span>
    </>
  );
}

/** 문장 속 금액("3,500,000원")이 줄 끝에서 둘로 나뉘지 않게 묶는다. 글자 내용은 바꾸지 않는다. */
export function WonText({ children }: { children: string }) {
  return children.split(/(\d[\d,]*원)/).map((part, i) =>
    i % 2 === 0 ? part : (
      <span key={i} className="whitespace-nowrap">{part}</span>
    ),
  );
}
