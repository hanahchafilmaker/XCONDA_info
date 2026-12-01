#!/usr/bin/env python3
"""XCONDA Worker 전달용 zip 생성 — 파일명 인코딩 사고 방지용.

왜 필요한가:
  zip(1) 로 만들면 한글 파일명(README-태윤용.md)이 로캘에 따라 깨져
  다른 PC 에서 "φâ£∞£ñ∞Ü⌐" 같은 이름으로 보인다. (2026-12-01 실제 발생)

사용:
  python3 scripts/build-handoff-zip.py [출력경로]
"""
import os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = ["qna-bot-worker", "hub-redirect-worker"]
SKIP = {".wrangler", "node_modules", "__pycache__"}
DEFAULT = "deliveries/xconda-workers-20261201.zip"


def build(out):
    out = out if os.path.isabs(out) else os.path.join(ROOT, out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    entries = []
    for d in DIRS:
        base = os.path.join(ROOT, d)
        for name in sorted(os.listdir(base)):
            p = os.path.join(base, name)
            if not os.path.isfile(p) or name.startswith("."):
                continue
            entries.append((p, f"{d}/{name}"))

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for path, arc in entries:
            info = zipfile.ZipInfo(arc)          # Python str -> UTF-8 그대로
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, open(path, "rb").read())

    # 검증: 이름이 UTF-8 로 정확히 왕복하는지
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None, "zip 손상"
        names = z.namelist()
        for _, arc in entries:
            assert arc in names, f"이름 깨짐: {arc!r} -> {[n for n in names if 'README-' in n]}"
    return out, [arc for _, arc in entries]


if __name__ == "__main__":
    out, arcs = build(sys.argv[1] if len(sys.argv) > 1 else DEFAULT)
    import hashlib
    print(f"✔ {os.path.relpath(out, ROOT)}  ({len(arcs)} files)")
    for a in arcs:
        print("   ", a, "->", a.encode("utf-8"))
    print("sha256", hashlib.sha256(open(out, "rb").read()).hexdigest())
