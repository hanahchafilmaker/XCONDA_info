# 드라이브 전달물 정리 결과 (2026-12-01)

폴더: `qna-bot-worker` (id `1Qy8L9YYRzrWmu1hwKif1T85U1aN6umty`, 소유 `wjwn93@gmail.com`)

## 전 → 후

| 이전 (4개) | 처리 |
|---|---|
| `qna-bot-worker.zip` (12,979 B, 10:29) | 🗑 휴지통 — 저장소 어느 커밋과도 불일치하는 구버전 |
| `qna-bot-worker (1).zip` (12,979 B, 12:23) | 🗑 휴지통 — 위와 바이트 동일한 중복 |
| `qna-bot-worker-20261130.zip` (16,759 B, 10:43) | 🗑 휴지통 — `aa736184` 판, 최신본에 포함 |
| `hub-redirect-worker-20261130.zip` (6,117 B) | 🗑 휴지통 — `worker.js`/`wrangler.toml` 동일, README 만 구판 |

| 이후 (1개) | |
|---|---|
| **`xconda-workers-20261201.zip`** (27,220 B) | qna-bot-worker 3 + hub-redirect-worker 4 = 7 파일 |

전부 **휴지통 이동**(영구 삭제 아님) — 필요하면 복원 가능.

## 새 zip 검증

```
integrity: OK
sha256: afb9e771f45915b02fb64c4515c5afb4fd5a9d797037df84399557738b403027
```

7개 파일 모두 저장소 HEAD 와 **바이트 단위 동일**:

| 파일 | 크기 |
|---|---|
| qna-bot-worker/README.md | 17,006 B |
| qna-bot-worker/worker.js | 27,157 B |
| qna-bot-worker/wrangler.toml | 2,987 B |
| hub-redirect-worker/README-태윤용.md | 4,360 B |
| hub-redirect-worker/check-301.sh | 3,197 B |
| hub-redirect-worker/worker.js | 6,158 B |
| hub-redirect-worker/wrangler.toml | 1,224 B |

## 작업 중 발견한 함정 — 한글 파일명 깨짐

`zip -r` 로 묶었더니 zip 안의 `README-태윤용.md` 가
`README-φâ£∞£ñ∞Ü⌐.md` 로 저장됐습니다(로캘 때문). Windows 에서 열면 이름이 깨집니다.
첫 업로드분을 휴지통으로 보내고, **`scripts/build-handoff-zip.py`** 로 다시 만들어
UTF-8 이름이 왕복하는지 assert 하도록 고정했습니다.

```bash
python3 scripts/build-handoff-zip.py     # deliveries/xconda-workers-20261201.zip
```

(앞서 대조한 구 zip 2개는 파일명이 모두 ASCII 라 **이전 진단에는 영향 없음**.)
