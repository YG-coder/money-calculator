// 상단 메뉴가 접는 메뉴 ↔ 가로 메뉴로 바뀔 때의 열림 상태와 키보드 초점.
// 실제 전환 폭과 화면은 브라우저에서 확인하고, 여기서는 형태가 바뀌었다는 신호에 헤더가 어떻게 반응하는지 고정한다.
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/dsr-calculator" }));
import { Header } from "@/components/layout/Header";

type Node = { type: unknown; props: Record<string, unknown> };
type Listener = (event: unknown) => void;
const internal = (React as unknown as Record<string, { H: unknown }>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

/** 화면에 보이는지와 초점만 흉내 내는 요소 */
class FakeElement {
  isConnected = true;
  parent: FakeElement | null = null;
  dataset: Record<string, string> = {};
  constructor(readonly name: string, private readonly shown: () => boolean) {}
  getClientRects() { return this.shown() ? [{}] : []; }
  contains(other: FakeElement | null): boolean { for (let x = other; x; x = x.parent) if (x === this) return true; return false; }
  closest() { let x: FakeElement | null = this; while (x && !x.dataset.navGroup) x = x.parent; return x; }
  focus() { page.focus(this); }
  addEventListener() {}
  removeEventListener() {}
  querySelector(_selector: string): FakeElement | null { return null; }
}

let page: ReturnType<typeof open>;

function open(start: "접이식" | "가로") {
  let layout = start;
  const slots: unknown[] = [];
  let cursor = 0;
  const effects: { deps?: unknown[]; cleanup?: () => void }[] = [];
  let effectCursor = 0;
  let pending: (() => void)[] = [];
  const listeners = new Map<string, Set<Listener>>();
  const observers: { fire: () => void; active: boolean }[] = [];
  const useSlot = (init: unknown) => { const i = cursor++; if (i >= slots.length) slots.push(typeof init === "function" ? (init as () => unknown)() : init); return i; };
  const same = (a?: unknown[], b?: unknown[]) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const dispatcher = {
    useState: (init: unknown) => { const i = useSlot(init); return [slots[i], (v: unknown) => { slots[i] = typeof v === "function" ? (v as (p: unknown) => unknown)(slots[i]) : v; }]; },
    useRef: (value: unknown) => slots[useSlot({ current: value })],
    useCallback: (fn: unknown) => slots[useSlot(() => fn)],
    useEffect: (run: () => void | (() => void), deps?: unknown[]) => {
      const i = effectCursor++;
      if (effects[i] && same(effects[i].deps, deps)) return;
      const previous = effects[i];
      effects[i] = { deps };
      pending.push(() => { previous?.cleanup?.(); effects[i].cleanup = run() || undefined; });
    },
  };

  const header = new FakeElement("header", () => true);
  const nav = new FakeElement("nav", () => layout === "가로");
  const toggle = new FakeElement("메뉴 버튼", () => layout === "접이식");
  const body = new FakeElement("본문", () => true);
  const input = new FakeElement("입력칸", () => true);
  nav.parent = toggle.parent = header;
  const desktop = Object.fromEntries(["/loan", "/real-estate", "/finance", "/funds", "/living"].map((href) => {
    const group = new FakeElement(href, () => layout === "가로"); group.dataset.navGroup = href; group.parent = nav;
    const button = new FakeElement(`가로 ${href}`, () => layout === "가로"); button.parent = group;
    return [href, button];
  }));

  const nodes = () => {
    cursor = 0; effectCursor = 0;
    const previous = internal.H; internal.H = dispatcher;
    let tree: unknown;
    try { tree = Header(); } finally { internal.H = previous; }
    const out: Node[] = [];
    const walk = (x: unknown) => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== "object") return; const n = x as Node; if (n.type) { out.push(n); walk(n.props?.children); } };
    walk(tree);
    const ref = (n: Node | undefined, el: FakeElement) => { if (n?.props.ref) (n.props.ref as { current: unknown }).current = el; };
    ref(out[0], header);
    ref(out.find((n) => n.props["aria-label"] === "주 메뉴"), nav);
    ref(out.find((n) => n.props["aria-controls"] === "mobile-navigation"), toggle);
    const run = pending; pending = []; run.forEach((f) => f());
    return out;
  };
  const buttons = (prefix: string) => nodes().filter((n) => n.type === "button" && String(n.props["aria-controls"]).startsWith(prefix));
  const expanded = () => nodes().filter((n) => n.props["aria-expanded"] === true).map((n) => String(n.props["aria-controls"]));
  nav.querySelector = (selector) => {
    const group = /data-nav-group="([^"]*)"/.exec(selector)?.[1];
    if (group !== undefined) return desktop[group] ?? null;
    if (!selector.includes("aria-expanded")) return desktop["/loan"];
    const id = expanded().find((x) => x.startsWith("desktop-nav-"));
    return id ? desktop[`/${id.slice("desktop-nav-".length)}`] : null;
  };
  const emit = (type: string, event: unknown) => [...(listeners.get(type) ?? [])].forEach((f) => f(event));
  const documentStub = {
    body, activeElement: body as FakeElement, hasFocus: () => true,
    addEventListener: (type: string, f: Listener) => { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type)!.add(f); },
    removeEventListener: (type: string, f: Listener) => listeners.get(type)?.delete(f),
  };
  vi.stubGlobal("document", documentStub);
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("ResizeObserver", class { record; constructor(f: () => void) { this.record = { fire: f, active: false }; observers.push(this.record); } observe() { this.record.active = true; } disconnect() { this.record.active = false; } });

  return {
    header, toggle, input, desktop, observers, nodes, expanded,
    active: () => documentStub.activeElement.name,
    listening: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
    focus: (el: FakeElement) => { documentStub.activeElement = el; emit("focusin", { target: el }); nodes(); },
    /** 접는 메뉴 안의 항목. 메뉴가 닫히면 문서에서 빠진다. */
    mobileItem: (href: string) => { const el = new FakeElement(`접이식 ${href}`, () => layout === "접이식"); el.dataset.navGroup = href; el.parent = header; return el; },
    clickToggle: () => { (nodes().find((n) => n.props["aria-controls"] === "mobile-navigation")!.props.onClick as () => void)(); nodes(); },
    clickGroup: (prefix: "mobile-nav-" | "desktop-nav-", group: string) => { (buttons(prefix).find((n) => n.props["aria-controls"] === prefix + group)!.props.onClick as () => void)(); nodes(); },
    escape: () => { emit("keydown", { key: "Escape", preventDefault() {} }); nodes(); },
    /** 화면 폭이나 글자 크기가 바뀜. 숨겨진 요소의 초점은 브라우저가 지운다. */
    resize: (next: "접이식" | "가로", browserClearsFocus = true) => {
      layout = next;
      if (browserClearsFocus && documentStub.activeElement.getClientRects().length === 0) documentStub.activeElement = body;
      observers.filter((o) => o.active).forEach((o) => o.fire());
      nodes();
    },
    unmount: () => effects.forEach((e) => e.cleanup?.()),
  };
}

const start = (layout: "접이식" | "가로") => { page = open(layout); page.nodes(); return page; };
beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("메뉴 형태가 바뀌면 열림 상태를 초기화한다", () => {
  it("접는 메뉴와 하위 메뉴를 연 채 가로 메뉴로 바뀌면 모두 닫히고, 되돌아와도 저절로 열리지 않는다", () => {
    const p = start("접이식");
    p.clickToggle();
    p.clickGroup("mobile-nav-", "real-estate");
    expect(p.expanded()).toEqual(["mobile-navigation", "mobile-nav-real-estate"]);
    p.resize("가로");
    expect(p.expanded()).toEqual([]);
    p.resize("접이식");
    expect(p.expanded()).toEqual([]);
    expect(p.nodes().some((n) => n.props.id === "mobile-navigation")).toBe(false);
  });

  it("가로 하위 메뉴를 연 채 접는 메뉴로 바뀌어도 닫힌다", () => {
    const p = start("가로");
    p.clickGroup("desktop-nav-", "finance");
    expect(p.expanded()).toEqual(["desktop-nav-finance"]);
    p.resize("접이식");
    expect(p.expanded()).toEqual([]);
    p.resize("가로");
    expect(p.expanded()).toEqual([]);
  });

  it("형태가 그대로인 폭 변경에서는 열어 둔 메뉴를 닫지 않는다", () => {
    const p = start("접이식");
    p.clickToggle();
    p.clickGroup("mobile-nav-", "loan");
    p.resize("접이식");
    p.resize("접이식");
    expect(p.expanded()).toEqual(["mobile-navigation", "mobile-nav-loan"]);
  });
});

describe("키보드 초점", () => {
  it("접는 메뉴를 연 채 가로 메뉴로 바뀐 뒤에도 Escape 는 묶음을 연 버튼으로 초점을 돌려준다", () => {
    const p = start("접이식");
    p.focus(p.toggle);
    p.clickToggle();
    p.resize("가로");
    p.focus(p.desktop["/real-estate"]);
    p.clickGroup("desktop-nav-", "real-estate");
    p.escape();
    expect(p.expanded()).toEqual([]);
    expect(p.active()).toBe("가로 /real-estate");
  });

  it("접는 메뉴의 Escape 는 메뉴 버튼으로 초점을 돌려준다", () => {
    const p = start("접이식");
    p.clickToggle();
    p.focus(p.mobileItem("/loan"));
    p.escape();
    expect(p.active()).toBe("메뉴 버튼");
  });

  it.each([true, false])("초점이 숨겨지면 새 메뉴 버튼으로 옮긴다(브라우저가 초점을 지움: %s)", (clears) => {
    const p = start("접이식");
    p.clickToggle();
    p.focus(p.mobileItem("/funds"));
    p.resize("가로", clears);
    expect(p.active()).toBe("가로 /funds");
    p.resize("접이식", clears);
    expect(p.active()).toBe("메뉴 버튼");
    p.resize("가로", clears);
    expect(p.active()).toBe("가로 /loan");
  });

  it("입력칸에 초점이 있으면 형태가 바뀌어도 빼앗지 않는다", () => {
    const p = start("접이식");
    p.clickToggle();
    p.focus(p.input);
    for (const next of ["가로", "접이식"] as const) {
      p.resize(next);
      expect(p.active()).toBe("입력칸");
    }
  });
});

it("관찰자와 문서 이벤트는 한 번만 등록하고, 헤더가 사라지면 모두 해제한다", () => {
  const p = start("접이식");
  const before = p.listening();
  for (let i = 0; i < 5; i++) { p.clickToggle(); p.resize("가로"); p.resize("접이식"); }
  expect(p.listening()).toBe(before);
  expect(p.observers.map((o) => o.active)).toEqual([true]);
  p.unmount();
  expect(p.listening()).toBe(0);
  expect(p.observers.map((o) => o.active)).toEqual([false]);
});
