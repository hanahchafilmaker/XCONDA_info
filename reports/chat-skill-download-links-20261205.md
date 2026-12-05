# 챗봇이 스킬 다운로드 링크를 못 주던 문제 — 2026-12-05

**질문(2026-12-05):** "스킬은 어디서 받을 수 있나요?" → **"다운받게 링크 줘"**
→ 챗봇: *"참고 문서에는 다운로드 링크 URL이 없어서, 정확한 주소를 제가 직접 드릴 수는 없습니다."*

**결론 먼저:** 링크는 **이미 허브 글에 있었는데, 챗봇 색인에 그 글이 없었습니다.**
그래서 다운로드를 묻는 Q&A 답변에 공식 링크를 붙이고, 워커가 그 URL 을 그대로 읽도록 고쳤습니다.

---

## 1. 왜 못 줬나 (원인 3개, 코드로 확인)

| # | 원인 | 근거 |
|---|---|---|
| ① | Q&A `where-to-get-skills` 의 답변(Summary)에 URL 이 한 개도 없다 | `notion-content.json` → `qna/where-to-get-skills` 페이지 본문 `content: []`, 요약은 "허브에서 내려받으실 수 있습니다" 뿐 |
| ② | 실제 파일 링크는 **블로그 글**(`post/xconda-skill-set`, `post/ai-video-9-cut-curse-fix`)에만 있다 | 두 글 본문에 드라이브 링크 9개 |
| ③ | 챗봇 색인은 **faq · notice · guide · tool 만** 담는다 → 블로그 글은 처음부터 검색 대상이 아니다 | `src/components/ChatBot.tsx` 의 `buildChatIndex([...faqs, ...notices, ...guides, ...toolDocs])` |

즉 ②의 링크가 아무리 멀쩡해도 ③ 때문에 답변 근거로 올 수 없었고, ① 때문에
"문서에 URL 이 없다" 는 답이 **정직하게** 나온 것입니다. (모델이 지어내지 않은 것은 정상 동작)

## 2. 고친 것

**a. 링크를 한 곳에 모음 — `src/content/skillDownloads.js` (+ `.d.ts`)**
`post/xconda-skill-set` 이 실제로 걸고 있는 파일만 옮겼습니다.

| 파일 | 주소 |
|---|---|
| `flexboard-script-prompt-v1.3.0.zip` (FLEXBOARD 스킬) | `drive.google.com/uc?export=download&id=1CD4BmMVTtOK9nhBOJkD1CttBO4MGcix1` |
| `Xconda_prompt_guide_html_v5.4.txt` (프로젝트 지침) | `drive.google.com/uc?export=download&id=1w5Mr8cE45xL0hoeUx-PKuSZN4t1sbNzR` |
| 세트 전체 (드라이브 폴더) | `drive.google.com/drive/folders/1Q134OnfFaTzv4ngOGPyl9khE_xVFW05r` |
| 안내 글 | `hub.xconda.ai/post/xconda-skill-set/` |

**b. 답변에 링크를 붙임 — `ChatBot.tsx` `toEntryDoc()`**
`where-to-get-skills` 문서의 요약 뒤에 위 링크를 덧붙입니다(ko 는 한국어, 그 밖은 영어 문장).
덧붙인 문장은 색인 텍스트에도 들어가므로 **"다운로드 링크"·"다운받기"·"zip"** 으로도 이 문서가 1등입니다.
다른 문서의 답변은 바뀌지 않습니다(테스트로 고정).

**c. 검색 힌트 — `src/content/chatSearch.js`**
`where-to-get-skills` / `how-to-install-skills` 에 링크·설치 관련 단어를 추가.

**d. 워커 규칙 9 — `qna-bot-worker/worker.js`**
"다운로드 링크를 요청하면 참고 문서의 공식 URL 을 **줄이거나 바꾸지 말고 한 줄에 하나씩 그대로** 제시.
문서에 URL 이 없을 때만 안내 글·고객센터로 보낸다." (ko / 그 외 언어 두 벌)

## 3. 검증

```
npx tsc --noEmit                      # 통과
npx vite build                        # 통과 (dist/ 는 .gitignore)
npm run test:unit                     # 542 통과 / 0 실패
```

추가한 테스트
- `scripts/chatSearch.test.mjs`
  - "스킬 다운로드 링크 줘" · "클로드 스킬 zip 파일 어디서 받아요?" · "flexboard 스킬 다운받게 링크 주세요" · "skill download link" → `where-to-get-skills` (SCORE_GOOD 이상)
  - 답변 문장에 세 개 URL + 파일 이름이 그대로 실리는지
  - 다른 문서(`credit-packs-and-price`)의 답변은 그대로인지
- `scripts/qna-bot-worker.test.mjs`
  - ko/en/ja/zh-CN 프롬프트에 링크 규칙이 들어가는지
  - 참고 문서에 실린 드라이브 URL 이 프롬프트에서 잘리지 않는지

## 4. 배포

1. 사이트: 이 브랜치 머지 → `npm run build` (GitHub Actions `build-site.yml`)
2. 워커: `cd hub-redirect-worker` 가 아니라 **`cd qna-bot-worker && npx wrangler deploy`**
   (규칙 9 는 워커에 있으므로 재배포해야 반영됩니다)

## 5. 남은 일 (권장 — 이번에 손대지 않음)

- **Q&A 페이지 자체**(`hub.xconda.ai/qna/where-to-get-skills/`)에는 여전히 링크가 없습니다.
  페이지 본문은 노션 `XCONDA 허브 Q&A` 표의 요약에서 오므로, **노션에서 그 문항의 답변에
  위 링크를 넣는 것이 근본 수정**입니다. (표를 고치면 동기화 후 페이지·챗봇 양쪽에 반영)
- 파일 버전이 올라가면 `src/content/skillDownloads.js` 와 두 블로그 글을 **함께** 고쳐야 합니다.
  (테스트가 링크 누락을 잡지만, 실제 파일 교체 여부는 사람이 확인)
