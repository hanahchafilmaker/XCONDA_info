import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./scripts/ui",
  outputDir: "./.playwright-results",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  // CI 에서는 실패한 테스트를 GitHub Actions 주석으로도 남깁니다 (scripts/ui/ci-annotations-reporter.mjs).
  // 로그·아티팩트를 받을 수 없는 환경에서도 check-run 주석 API 로 실패 원인을 읽을 수 있게 합니다.
  reporter: process.env.CI ? [["list"], ["./scripts/ui/ci-annotations-reporter.mjs"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:5173",
    locale: "ko-KR",
    // Exercise the human UI, not the deliberate HeadlessChrome crawler fallback.
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_EXECUTABLE_PATH ? {
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
      args: ["--no-sandbox", "--disable-gpu", "--no-zygote"],
    } : undefined,
  },
  webServer: {
    command: "npm run dev -- --host 0.0.0.0 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173/dev.html",
    reuseExistingServer: !process.env.CI,
  },
});
