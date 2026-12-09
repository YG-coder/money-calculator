/** @type {import('next').NextConfig} */
const nextConfig = {
  // 옮긴 계산기의 옛 주소는 새 주소로 넘기지 않는다(2026-12-09 결정).
  //   /finance/goal-savings   → 현재 /funds/goal-savings
  //   /funds/monthly-surplus  → 현재 /living/monthly-surplus
  // 두 옛 주소는 해당 경로에 페이지가 없으므로 404 로 응답한다. redirects() 를 다시 넣지 말 것.
  // (이전에는 두 주소 모두 308 영구 이동이었다. src/lib/livingRoutes.test.ts 가 이 결정을 고정한다.)
  // 애드센스 승인을 위한 설정
  // images: { domains: [] },
};

export default nextConfig;
