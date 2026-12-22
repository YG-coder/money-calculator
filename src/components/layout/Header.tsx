// src/components/layout/Header.tsx

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

const NAV_GROUPS = [
  {
    label: "대출 계산기",
    baseHref: "/loan",
    items: [
      { href: "/loan-interest-calculator", label: "대출이자 계산기" },
      { href: "/amortization-calculator", label: "원리금상환 계산기" },
      { href: "/jeonse-loan-calculator", label: "전세대출 계산기" },
      { href: "/prepayment-calculator", label: "중도상환 계산기" },
      { href: "/dsr-calculator", label: "DSR 계산기" },
      { href: "/ltv-calculator", label: "LTV 계산기" },
      { href: "/minus-account-calculator", label: "마이너스통장 계산기" },
      { href: "/refinance-calculator", label: "대환대출 계산기" },
      { href: "/rate-change-simulator", label: "금리변동 시뮬레이터" },
      {
        href: "/fixed-vs-variable-calculator",
        label: "고정 vs 변동금리 계산기",
      },
    ],
  },
  {
    label: "부동산 계산기",
    baseHref: "/real-estate",
    items: [
      {
        href: "/real-estate/acquisition-tax-calculator",
        label: "취득세 계산기",
      },
      {
        href: "/real-estate/initial-cost-calculator",
        label: "실투자금 계산기",
      },
      {
        href: "/real-estate/jeonse-vs-wolse-calculator",
        label: "월세 vs 전세 계산기",
      },
      {
        href: "/real-estate/property-yield-calculator",
        label: "부동산 수익률 계산기",
      },
      {
        href: "/real-estate/reconstruction-contribution-calculator",
        label: "재건축 분담금 계산기",
      },
      {
        href: "/real-estate/jeonse-wolse-conversion",
        label: "전월세 전환율 계산기",
      },
      { href: "/real-estate/vacancy-impact", label: "공실률 영향 계산기" },
    ],
  },
  {
    label: "금융 계산기",
    baseHref: "/finance",
    items: [
      { href: "/finance/deposit", label: "예금 이자 계산기" },
      { href: "/finance/installment-savings", label: "적금 이자 계산기" },
      { href: "/finance/compound", label: "복리 계산기" },
      { href: "/finance/deposit-vs-savings", label: "예금 vs 적금 계산기" },
      { href: "/finance/cma-vs-deposit", label: "CMA vs 예금 계산기" },
      { href: "/finance/real-interest-rate", label: "실질금리 계산기" },
      { href: "/finance/inflation", label: "인플레이션 계산기" },
      { href: "/finance/simple-vs-compound", label: "단리 vs 복리 계산기" },
      { href: "/finance/exchange", label: "환전 계산기" },
    ],
  },
  {
    label: "자금계획",
    baseHref: "/funds",
    items: [
      { href: "/funds/goal-savings", label: "목표 저축 계산기" },
      { href: "/funds/emergency-fund", label: "비상자금 계산기" },
      { href: "/funds/moving-cost", label: "이사자금 계산기" },
    ],
  },
  {
    label: "생활비",
    baseHref: "/living",
    // 오른쪽 끝 묶음이라 펼침 목록을 왼쪽에 맞추면 1024px 에서 화면 밖으로 나간다.
    alignRight: true,
    items: [
      { href: "/living/daily-budget", label: "하루 생활비 계산기" },
      { href: "/living/monthly-surplus", label: "월 잉여자금 계산기" },
      { href: "/living/commute-cost", label: "출퇴근비 비교 계산기" },
    ],
  },
  {
    label: "금융 가이드",
    baseHref: "/blog",
    items: [],
  },
];

/**
 * 가로 메뉴를 쓰는 조건. 화면이 1024px 이상이고, 글자 크기에 비해서도 폭이 넉넉할 때만 펼친다.
 * 화면 폭(px)만 보면 글자를 키웠을 때 메뉴가 화면 밖으로 나가므로, 헤더 폭을 현재 글자 크기(rem)로도 잰다.
 * 로고와 메뉴에 필요한 폭은 50~52rem 이고, 넓은 글꼴·자간까지 고려해 54rem 을 요구한다. 못 미치면 접는 메뉴를 쓴다.
 * 기본 글자 크기에서는 54rem = 864px 라 기존 1024px 기준이 그대로 적용된다.
 */
const DESKTOP_ONLY = "hidden lg:[@container_(min-width:54rem)]:flex";
const COLLAPSED_ONLY = "lg:[@container_(min-width:54rem)]:hidden";

const isShown = (element: Element) => element.getClientRects().length > 0;

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);
  /**
   * 헤더 안에서 초점을 가진 요소. 메뉴 형태가 바뀌며 숨겨지면 브라우저가 초점을 지우므로 따로 기억한다.
   * 초점이 빠졌다는 신호만으로는 사용자가 옮긴 것인지 숨겨진 것인지 알 수 없어, 다른 곳에 초점이 가거나 다른 곳을 눌렀을 때만 잊는다.
   */
  const focusedRef = useRef<HTMLElement | null>(null);

  const closeMenus = useCallback(() => {
    setOpenGroup(null);
    setMobileOpen(false);
    setMobileGroup(null);
  }, []);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (!focusedRef.current?.contains(e.target as Node)) focusedRef.current = null;
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        closeMenus();
      }
    }

    function onFocusIn(e: FocusEvent) {
      const inHeader = headerRef.current?.contains(e.target as Node);
      focusedRef.current = inHeader ? (e.target as HTMLElement) : null;
      if (headerRef.current && !inHeader) {
        closeMenus();
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || (!openGroup && !mobileOpen)) return;
      e.preventDefault();
      const trigger = mobileOpen
        ? mobileButtonRef.current
        : navRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
      closeMenus();
      trigger?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeMenus, mobileOpen, openGroup]);

  // 가로 메뉴와 접는 메뉴는 CSS 가 바꾼다. 기준 폭은 글자 크기·확대에 따라 달라지므로 숫자로 다시 계산하지 않고,
  // 메뉴 버튼이 실제로 보이는지를 관찰한다. 형태가 바뀐 때에만 열린 메뉴를 닫고, 숨겨진 초점을 새 메뉴 버튼으로 옮긴다.
  useEffect(() => {
    const header = headerRef.current;
    const nav = navRef.current;
    const button = mobileButtonRef.current;
    if (!header || !nav || !button) return;

    // 본문이나 입력칸에 초점이 있으면 건드리지 않는다.
    function restoreFocus() {
      const focused = focusedRef.current;
      const active = document.activeElement;
      if (!focused?.isConnected || (active !== focused && active !== document.body)) return;

      let target: HTMLElement | null = focused;
      if (!isShown(focused)) {
        const group = focused.closest<HTMLElement>("[data-nav-group]")?.dataset.navGroup;
        target = isShown(button!)
          ? button
          : (nav!.querySelector<HTMLElement>(`[data-nav-group="${group}"] > button`) ??
            nav!.querySelector<HTMLElement>("button"));
      }
      if (target !== active) target?.focus({ preventScroll: true });
    }

    let collapsed = isShown(button);
    const observer = new ResizeObserver(() => {
      if (isShown(button) === collapsed) return;
      collapsed = !collapsed;
      restoreFocus();
      // 화면이 그려지기 전에 닫아, 다시 전환돼도 열린 메뉴가 한순간도 보이지 않게 한다.
      flushSync(closeMenus);
    });
    observer.observe(button);

    // 폭이 아주 빠르게 오가면 관찰자가 알아채기 전에 브라우저가 초점을 지울 수 있다.
    // 주소창 등 브라우저 쪽으로 초점이 나간 경우(hasFocus 가 false)에는 되가져오지 않는다.
    let frame = 0;
    function onFocusOut(e: FocusEvent) {
      if (e.relatedTarget) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.hasFocus()) restoreFocus();
      });
    }
    header.addEventListener("focusout", onFocusOut);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      header.removeEventListener("focusout", onFocusOut);
    };
  }, [closeMenus]);

  // 경로가 바뀌면 렌더 중에 메뉴 상태를 초기화한다.
  // (effect 안에서 setState 하면 불필요한 리렌더가 한 번 더 발생)
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setMobileGroup(null);
    setOpenGroup(null);
  }

  function isGroupActive(group: (typeof NAV_GROUPS)[0]) {
    if (group.items.length === 0) return pathname.startsWith(group.baseHref);

    return (
      group.items.some((i) => pathname === i.href) ||
      pathname === group.baseHref
    );
  }

  return (
    <header
      ref={headerRef}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) closeMenus();
      }}
      className="sticky top-0 z-50 [container-type:inline-size] border-b border-slate-100 bg-white/90 shadow-sm backdrop-blur-sm"
    >
      {/* 휴대폰에서 글자를 키우면 좌우 여백이 먼저 줄어든다(최소 8px). 기본 글자 크기에서는 16px 그대로다. */}
      <div className="mx-auto max-w-6xl px-4 max-sm:px-[max(8px,min(1rem,calc(10vw_-_1rem)))] sm:px-6 lg:px-8">
        <div className="flex min-h-15 items-center justify-between py-3">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2"
            onClick={() => setMobileOpen(false)}
          >
            <span className="text-2xl">💰</span>
            {/* 자리가 모자라면 이름을 줄이지 않고 '머니 / 계산기.kr' 두 줄로 쓴다(두 줄이어도 헤더 높이는 같다). */}
            <span className="break-keep text-lg font-black leading-none tracking-tight text-slate-900">
              머니<wbr /><span className="text-brand-600">계산기.kr</span>
            </span>
          </Link>

          {/* 묶음이 6개가 되면서 md(768px)에서는 한 줄에 들어가지 않는다(글자가 두 줄로 꺾인다).
              가로 메뉴는 lg(1024px)부터 쓰고, 그 아래이거나 글자가 커서 자리가 모자라면 접는 메뉴를 쓴다. */}
          <nav ref={navRef} aria-label="주 메뉴" className={`${DESKTOP_ONLY} items-center gap-1`}>
            {NAV_GROUPS.map((group) => {
              const active = isGroupActive(group);

              if (group.items.length === 0) {
                return (
                  <Link
                    key={group.label}
                    href={group.baseHref}
                    aria-current={pathname === group.baseHref ? "page" : undefined}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {group.label}
                  </Link>
                );
              }

              const isOpen = openGroup === group.label;

              return (
                <div key={group.label} data-nav-group={group.baseHref} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenGroup(isOpen ? null : group.label)}
                    aria-expanded={isOpen}
                    aria-controls={`desktop-nav-${group.baseHref.slice(1)}`}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      active || isOpen
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {group.label}
                    <svg
                      className={`h-3.5 w-3.5 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {isOpen && (
                    <div id={`desktop-nav-${group.baseHref.slice(1)}`} className={`absolute top-full z-50 mt-1.5 w-48 rounded-xl border border-slate-100 bg-white py-1.5 shadow-lg ${
                      "alignRight" in group && group.alignRight ? "right-0" : "left-0"
                    }`}>
                      <Link
                        href={group.baseHref}
                        aria-current={pathname === group.baseHref ? "page" : undefined}
                        className={`block px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors ${
                          pathname === group.baseHref
                            ? "bg-brand-50 text-brand-700"
                            : "text-slate-500 hover:bg-slate-50 hover:text-slate-600"
                        }`}
                      >
                        전체 보기
                      </Link>
                      <div className="my-1 border-t border-slate-100" />
                      {group.items.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={pathname === item.href ? "page" : undefined}
                          className={`block px-4 py-2.5 text-sm font-medium transition-colors ${
                            pathname === item.href
                              ? "bg-brand-50 text-brand-700"
                              : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <button
            ref={mobileButtonRef}
            type="button"
            onClick={() => {
              setMobileOpen(!mobileOpen);
              setMobileGroup(null);
            }}
            aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className={`shrink-0 rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 ${COLLAPSED_ONLY}`}
          >
            {mobileOpen ? (
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            )}
          </button>
        </div>

        {mobileOpen && (
          <nav id="mobile-navigation" aria-label="모바일 주 메뉴" className={`max-h-[calc(100dvh-4rem)] space-y-0.5 overflow-y-auto overscroll-contain border-t border-slate-100 py-2 pb-3 ${COLLAPSED_ONLY}`}>
            {NAV_GROUPS.map((group) => {
              if (group.items.length === 0) {
                return (
                  <Link
                    key={group.label}
                    href={group.baseHref}
                    aria-current={pathname === group.baseHref ? "page" : undefined}
                    className={`block rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                      pathname.startsWith(group.baseHref)
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {group.label}
                  </Link>
                );
              }

              const isExpanded = mobileGroup === group.label;

              return (
                <div key={group.label} data-nav-group={group.baseHref}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`mobile-nav-${group.baseHref.slice(1)}`}
                    onClick={() =>
                      setMobileGroup(isExpanded ? null : group.label)
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isGroupActive(group)
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{group.label}</span>
                    <svg
                      className={`h-3.5 w-3.5 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {isExpanded && (
                    <div id={`mobile-nav-${group.baseHref.slice(1)}`} className="ml-3 mt-0.5 space-y-0.5 border-l-2 border-brand-100 pl-3">
                      <Link
                        href={group.baseHref}
                        aria-current={pathname === group.baseHref ? "page" : undefined}
                        className="block rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-widest text-slate-500 transition-colors hover:text-slate-600"
                      >
                        전체 보기
                      </Link>
                      {group.items.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={pathname === item.href ? "page" : undefined}
                          className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            pathname === item.href
                              ? "bg-brand-50 text-brand-700"
                              : "text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
