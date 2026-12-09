// 옮긴 계산기 두 개의 주소 처리가 설정·사이트맵·허브 화면에 빠짐없이 반영되었는지 본다.
//
//   목표 저축    /finance/goal-savings  → /funds/goal-savings
//   월 잉여자금  /funds/monthly-surplus → /living/monthly-surplus
//
// 2026-12-09 결정: 옛 주소는 새 주소로 넘기지 않고 404 로 둔다. (그 전에는 308 영구 이동이었다.)
// 실제 응답 코드(404·200)는 빌드한 서버에서 따로 확인한다. 여기서는 그 응답을 만드는 조건,
// 곧 "이동 규칙이 없고, 옛 경로에 페이지가 없고, 새 경로에 페이지가 있다"를 본다.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config.mjs";
import sitemap from "@/app/sitemap";
import { BASE_URL } from "@/lib/metadata";
import { CALC, CATEGORY_HUBS, PURPOSE_GROUPS } from "@/data/homeNav";

const MOVED = [
  { name: "목표 저축", oldPath: "/finance/goal-savings", newPath: "/funds/goal-savings", oldHub: "finance", newHub: "funds" },
  { name: "월 잉여자금", oldPath: "/funds/monthly-surplus", newPath: "/living/monthly-surplus", oldHub: "funds", newHub: "living" },
] as const;

/** 사이트맵 전체 주소 수와 그 가운데 계산기 수. 계산기를 더하거나 빼면 이 숫자를 함께 고친다. */
const SITEMAP_URLS = 49;
const PUBLIC_CALCULATORS = 32;

const pageFile = (path: string) => join("src", "app", ...path.split("/").filter(Boolean), "page.tsx");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|mjs|json)$/.test(name) ? [path] : [];
  });
}

describe("옮긴 계산기의 옛 주소는 404", () => {
  it("이동 규칙이 하나도 없다", async () => {
    // redirects 를 다시 넣으면 옛 주소의 첫 응답이 404 가 아니라 308 이 된다.
    const config = nextConfig as { redirects?: () => Promise<{ source: string }[]> };
    const redirects = config.redirects ? await config.redirects() : [];
    expect(redirects).toEqual([]);
    expect(readFileSync("next.config.mjs", "utf8")).not.toMatch(/^\s*(async\s+)?redirects\s*\(/m);
  });

  it.each(MOVED)("$name — 옛 경로에는 페이지가 없고 새 경로에는 있다", ({ oldPath, newPath }) => {
    expect(existsSync(pageFile(oldPath)), oldPath).toBe(false);
    expect(existsSync(pageFile(newPath)), newPath).toBe(true);
    // 옛 경로 폴더가 남아 route.ts 나 다른 파일로 응답하는 일도 없어야 한다.
    expect(existsSync(join("src", "app", ...oldPath.split("/").filter(Boolean))), oldPath).toBe(false);
  });

  it.each(MOVED)("$name — 새 페이지의 canonical 은 자기 주소다", ({ newPath }) => {
    const source = readFileSync(pageFile(newPath), "utf8");
    const slug = newPath.slice(1);
    // buildMetadata 의 slug 가 canonical·og:url 이 되고, CalcShell 의 slug 가 구조화 데이터 주소가 된다.
    expect(source).toContain(`slug: "${slug}"`);
    expect(source).toContain(`slug="${slug}"`);
  });

  it.each(MOVED)("$name — 사이트맵에 옛 주소 0개, 새 주소 1개", ({ oldPath, newPath }) => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.filter((url) => url === `${BASE_URL}${oldPath}`)).toHaveLength(0);
    expect(urls.filter((url) => url === `${BASE_URL}${newPath}`)).toHaveLength(1);
  });

  it("사이트맵 전체 주소와 공개 계산기 수", () => {
    const paths = sitemap().map((entry) => entry.url.slice(BASE_URL.length));
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toHaveLength(SITEMAP_URLS);

    const notCalculator =
      /^$|^\/(loan|real-estate|finance|funds|living|blog|about|contact|disclaimer|privacy-policy|terms)$|^\/blog\//;
    expect(paths.filter((path) => !notCalculator.test(path))).toHaveLength(PUBLIC_CALCULATORS);
    for (const path of ["/living", "/living/daily-budget", "/living/commute-cost"]) {
      expect(paths, path).toContain(path);
    }
  });

  it.each(MOVED)("$name — 화면 소스에 옛 주소가 남아 있지 않다", ({ oldPath }) => {
    const left = sourceFiles("src")
      .filter((path) => !path.endsWith("livingRoutes.test.ts"))
      .filter((path) => readFileSync(path, "utf8").includes(oldPath))
      // sitemap.ts 는 옛 주소를 넣지 않는 이유를 주석으로만 적는다.
      .filter((path) => !path.endsWith(join("app", "sitemap.ts")));
    expect(left).toEqual([]);
    expect(readFileSync("src/app/sitemap.ts", "utf8")).not.toContain(`path: "${oldPath.slice(1)}"`);
  });
});

describe("옮긴 계산기는 현재 소속 허브에서만 찾는다", () => {
  it.each(MOVED)("$name — 옮기기 전 허브 본문에 안내 링크가 없다", ({ name, newPath, oldHub }) => {
    const source = readFileSync(pageFile(`/${oldHub}`), "utf8");
    expect(source).not.toContain(newPath);
    expect(source).not.toContain(`${name} 계산기`);
  });

  it.each(MOVED)("$name — 현재 허브에 카드가 있다", ({ name, newPath, newHub }) => {
    const source = readFileSync(pageFile(`/${newHub}`), "utf8");
    expect(source).toContain(`href: "${newPath}"`);
    expect(source).toContain(`title: "${name} 계산기"`);
  });
});

describe("홈 탐색", () => {
  it("'이번 달 생활비와 고정비 줄이기'의 첫 링크는 하루 생활비 계산기다", () => {
    const group = PURPOSE_GROUPS.find((g) => g.title === "이번 달 생활비와 고정비 줄이기");
    expect(group).toBeDefined();
    expect(CALC[group!.primary].href).toBe("/living/daily-budget");
    expect(group!.secondary.map((key) => CALC[key].href)).toEqual([
      "/living/monthly-surplus",
      "/living/commute-cost",
    ]);
    expect(group!.hub.href).toBe("/living");
  });

  it("자금계획의 대표 링크는 자금계획에 남은 계산기다", () => {
    const plan = PURPOSE_GROUPS.find((g) => g.hub.href === "/funds")!;
    for (const key of [plan.primary, ...plan.secondary]) {
      expect(CALC[key].href, key).toMatch(/^\/funds\//);
    }
    expect(CALC[plan.primary].href).toBe("/funds/goal-savings");
  });

  it("전체 계산기 목록에 생활비 허브가 있다", () => {
    expect(CATEGORY_HUBS.map((h) => h.href)).toContain("/living");
  });

  it("보조 링크는 묶음마다 3개까지다", () => {
    for (const group of PURPOSE_GROUPS) expect(group.secondary.length, group.id).toBeLessThanOrEqual(3);
  });
});
