"use client";

/**
 * 오늘 날짜(한국시간, YYYY-MM-DD)를 구독한다.
 *
 * 왜 필요한가
 *   기간별 정책을 쓰는 계산기는 화면을 켜 둔 채 반기가 바뀔 수 있다. 입력이 그대로면
 *   useMemo 가 이전 기간의 결과를 계속 들고 있으므로, 날짜 자체를 상태로 구독해
 *   날짜가 바뀌면 다시 계산하게 한다.
 *
 * 언제 다시 확인하나
 *   한국시간 자정 · 길어도 30초마다 · 탭이 다시 보일 때 · 창에 초점이 올 때 · 뒤로 가기로 복원될 때.
 *   절전 중에는 타이머가 멈추므로 복귀 시점 확인이 함께 필요하다.
 *
 * 서버 HTML 은 빌드한 날에 만들어지므로 날짜를 넣지 않는다("" 를 돌려준다).
 */

import { useSyncExternalStore } from "react";
import { todayKst } from "@/lib/dsr";

/** 절전·백그라운드로 타이머가 늦어질 수 있어 길어도 이 간격마다 날짜를 다시 확인한다. */
const MAX_WAIT_MS = 30_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const KST_OFFSET = 9 * HOUR;

/** 다음 한국시간 자정까지 남은 시간(ms). 항상 1 이상 */
export function msUntilNextKstDay(now: number): number {
  return DAY - ((now + KST_OFFSET) % DAY);
}

export function subscribeKstDate(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    onChange();
    clearTimeout(timer);
    timer = setTimeout(check, Math.min(msUntilNextKstDay(Date.now()), MAX_WAIT_MS));
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") check();
  };

  timer = setTimeout(check, Math.min(msUntilNextKstDay(Date.now()), MAX_WAIT_MS));
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
  };
}

const serverSnapshot = () => "";

export function useKstDate(): string {
  return useSyncExternalStore(subscribeKstDate, todayKst, serverSnapshot);
}
