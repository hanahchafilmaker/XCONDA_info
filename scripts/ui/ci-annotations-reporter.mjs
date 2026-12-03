// CI 전용 보조 리포터 — 실패한 테스트를 GitHub Actions 주석(::error)으로 남깁니다.
//
// 왜 필요한가: 실행 로그는 저장소 권한과 무관하게 별도 호스트에서 내려받기 때문에,
// 로그·아티팩트를 받을 수 없는 환경에서는 "몇 번 테스트 중 몇 개 실패"만 보이고
// 어떤 테스트가 왜 깨졌는지 알 수 없습니다. 주석은 check-run API 로 읽을 수 있습니다.
// (playwright.config.ts 가 CI 에서만 이 리포터를 함께 씁니다. 로컬 실행에는 영향이 없습니다.)

const MAX_ANNOTATIONS = 10; // GitHub 는 스텝당 오류 주석을 10개까지만 만듭니다.
const MAX_MESSAGE_LINES = 12;

const stripAnsi = (text) => String(text ?? "").replace(/\u001B\[[0-9;]*m/g, "");
const oneLine = (text) => stripAnsi(text).replace(/\s+/g, " ").trim();

// 워크플로 명령의 값 이스케이프: % → %25, \r → %0D, \n → %0A
const escapeData = (text) => String(text).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
// 속성값 이스케이프: 위 + : → %3A, , → %2C
const escapeProperty = (text) => escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");

export default class CiAnnotationsReporter {
  constructor() {
    this.failed = 0;
  }

  onTestEnd(test, result) {
    if (result.status !== "failed" && result.status !== "timedOut") return;
    this.failed += 1;
    if (this.failed > MAX_ANNOTATIONS) return;

    const file = String(test.location?.file ?? "").replace(/^.*?(?=scripts\/ui\/)/, "");
    const line = test.location?.line ?? 1;
    const error = result.error ?? result.errors?.[0] ?? {};
    const at = error.location;
    const where = at?.file ? `${String(at.file).replace(/^.*?(?=scripts\/ui\/)/, "")}:${at.line}:${at.column} — ` : "";
    const message = stripAnsi(error.message ?? "오류 메시지가 없습니다.")
      .split("\n")
      .slice(0, MAX_MESSAGE_LINES)
      .join("\n");
    const title = `UI test failed: ${oneLine(test.title)}`;

    process.stdout.write(
      `::error file=${escapeProperty(file)},line=${line},title=${escapeProperty(title)}::${escapeData(where + message)}\n`,
    );
  }

  onEnd(result) {
    if (this.failed === 0) return;
    process.stdout.write(`::error title=UI check failed::${this.failed} test(s) failed (${oneLine(result?.status ?? "unknown")})\n`);
  }
}
