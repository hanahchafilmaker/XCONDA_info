# 영어 글 발행·번역 점검 — 2026-12-04

**전체 169건** · 오류 2 · 경고 5 · 참고 10

`notion-content.json`(노션 스냅샷)과 생성된 페이지(`post/` · `en/` …)·번역 원고(`content/i18n/`)를 **읽기만** 해서 만든 표입니다. 문턱값은 빌드와 같은 상수(`SEO_TITLE_MAX` = 60자, `SEO_DESCRIPTION_MAX` = 160자)를 씁니다.

## 1. 영어 주소로 열면 404 가 나는 글 — 번역본이 없는 글

영어 글의 공개 주소는 `https://www.xconda.ai/hub/` 아래입니다(`hub.xconda.ai/en/…` 아님). 번역 원고도 없고 생성된 영어 페이지도 없으면 그 주소는 **정상적으로 404** 입니다 — 주소가 바뀐 것도, 삭제된 것도 아니므로 301 리다이렉트를 만들 필요가 없습니다.

- 본문 글(블로그·뉴스·공지·가이드) **50건** 중 영어 공개 **19건** · 영어 없음 **31건**
- 영어 공개 합계 **103건** = 본문 글 19건 + Q&A 84건
- 영어 폴더에 있으나 **이동 스텁(301 안내)** 인 글: **5건** (6장)
- 전체(한국어 기준) Slug 없는 글: **2건**

| 섹션 | 제목 | slug | 한국어 주소(정상) | 영어 주소(404) |
|---|---|---|---|---|
| blog | AI 영상의 '9컷의 저주' — 1컷당 20분 보정, 괜찮으신가요? | `ai-video-9-cut-curse` | https://hub.xconda.ai/post/ai-video-9-cut-curse/ | https://www.xconda.ai/hub/post/ai-video-9-cut-curse/ |
| blog | 클라우드 오퍼스 5.5와 블렌더로 게임 3D 모델 만드는 8단계 방법 | `opus-5-5-blender-game-3d-model` | https://hub.xconda.ai/post/opus-5-5-blender-game-3d-model/ | https://www.xconda.ai/hub/post/opus-5-5-blender-game-3d-model/ |
| news | 클링 AI, 신형 영상 생성 모델 '클링 4.0' 정식 출시 | `kling-4-0-release` | https://hub.xconda.ai/post/kling-4-0-release/ | https://www.xconda.ai/hub/post/kling-4-0-release/ |
| blog | 엑스콘다 Video Generator로 Seedance 2.5 영상을 안정적으로 뽑는 법 | `xconda-video-generator-seedance-2-5` | https://hub.xconda.ai/post/xconda-video-generator-seedance-2-5/ | https://www.xconda.ai/hub/post/xconda-video-generator-seedance-2-5/ |
| notice | Xconda 다국어 지원: 영어·한국어·일본어·중국어 | `xconda-multilanguage-support` | https://hub.xconda.ai/notice/xconda-multilanguage-support/ | https://www.xconda.ai/hub/notice/xconda-multilanguage-support/ |
| news | 챗GPT 신모델 GPT-6.1 테라, 아스트라·솔과 어떻게 다를까 | `gpt-6-1-terra-astra-sol` | https://hub.xconda.ai/post/gpt-6-1-terra-astra-sol/ | https://www.xconda.ai/hub/post/gpt-6-1-terra-astra-sol/ |
| news | 딥마인드 Genie 4, 실시간 조종·물리·소리·추론을 갖춘 월드 모델 공개 | `deepmind-genie-4-world-model` | https://hub.xconda.ai/post/deepmind-genie-4-world-model/ | https://www.xconda.ai/hub/post/deepmind-genie-4-world-model/ |
| news | Corridor Digital, 그린스크린 AI 모델 CorridorKey 2.0 공개 | `corridorkey-2-0-greenscreen-ai` | https://hub.xconda.ai/post/corridorkey-2-0-greenscreen-ai/ | https://www.xconda.ai/hub/post/corridorkey-2-0-greenscreen-ai/ |
| news | 영상 생성 AI 없이 코딩만으로 영화를 만드는 오픈소스 Lemo-Opuscar | `lemo-opuscar-code-only-film` | https://hub.xconda.ai/post/lemo-opuscar-code-only-film/ | https://www.xconda.ai/hub/post/lemo-opuscar-code-only-film/ |
| blog | AI 영상 시나리오 쓰는 법 | `how-to-write-ai-video-scenario` | https://hub.xconda.ai/post/how-to-write-ai-video-scenario/ | https://www.xconda.ai/hub/post/how-to-write-ai-video-scenario/ |
| blog | 탁월한 선택, 영상 프롬프트 편집기 | `video-prompt-editor` | https://hub.xconda.ai/post/video-prompt-editor/ | https://www.xconda.ai/hub/post/video-prompt-editor/ |
| news | 사진 한 장으로 3D 모델을 만드는 Blender 애드온 출시 | `blender-addon-single-photo-3d-model` | https://hub.xconda.ai/post/blender-addon-single-photo-3d-model/ | https://www.xconda.ai/hub/post/blender-addon-single-photo-3d-model/ |
| notice | Seedance 2.5 Draft Mode 업데이트: 초안 보관 기간 최대 14일로 연장 | `seedance-25-draft-14-days` | https://hub.xconda.ai/notice/seedance-25-draft-14-days/ | https://www.xconda.ai/hub/notice/seedance-25-draft-14-days/ |
| notice | Kling 4.0 출시: Xconda에서 최대 30초 영상 생성 | `kling-40-xconda` | https://hub.xconda.ai/notice/kling-40-xconda/ | https://www.xconda.ai/hub/notice/kling-40-xconda/ |
| notice | Xconda 홈페이지 개편 | `xconda-landing-renewal` | https://hub.xconda.ai/notice/xconda-landing-renewal/ | https://www.xconda.ai/hub/notice/xconda-landing-renewal/ |
| blog | 처음 시작하는 AI 웹드라마 제작법: 시나리오부터 웹드라마까지 7단계 | `ai-web-drama-first-episode-guide` | https://hub.xconda.ai/post/ai-web-drama-first-episode-guide/ | https://www.xconda.ai/hub/post/ai-web-drama-first-episode-guide/ |
| blog | Xconda 스킬 3종 세트 무료 제공: FLEXBOARD 스킬·프롬프트 편집기·작성 규칙 문서 | `xconda-skill-set` | https://hub.xconda.ai/post/xconda-skill-set/ | https://www.xconda.ai/hub/post/xconda-skill-set/ |
| guide | [입력 조건 안내 ①] Xconda Image Generator: 모델별 옵션과 참조 파일 규격 | `xconda-image-generator-input-guide` | https://hub.xconda.ai/guide/xconda-image-generator-input-guide/ | https://www.xconda.ai/hub/guide/xconda-image-generator-input-guide/ |
| guide | [입력 조건 안내 ②] Xconda Video Generator: 생성 모드·모델별 옵션·파일 규격 | `xconda-video-generator-input-guide` | https://hub.xconda.ai/guide/xconda-video-generator-input-guide/ | https://www.xconda.ai/hub/guide/xconda-video-generator-input-guide/ |
| news | 챗GPT, 이제 움짤(GIF)도 바로 만들 수 있다 | `chatgpt-gif-images-2-6` | https://hub.xconda.ai/post/chatgpt-gif-images-2-6/ | https://www.xconda.ai/hub/post/chatgpt-gif-images-2-6/ |
| blog | AI 영상 제작 온보딩 — 시나리오에서 Seedance 프롬프트까지 | `ai-prompt-editor` | https://hub.xconda.ai/post/ai-prompt-editor/ | https://www.xconda.ai/hub/post/ai-prompt-editor/ |
| notice | Seedance 크레딧 단가표: 해상도·영상 길이별 차감 크레딧 | `seedance-credit-pricing` | https://hub.xconda.ai/notice/seedance-credit-pricing/ | https://www.xconda.ai/hub/notice/seedance-credit-pricing/ |
| notice | Seedream 5.5 출시: Xconda 이미지 기본 모델, 지금 40% 할인 | `seedream-55-xconda` | https://hub.xconda.ai/notice/seedream-55-xconda/ | https://www.xconda.ai/hub/notice/seedream-55-xconda/ |
| notice | Xconda 워크스페이스 베타 오픈: 팀 프로젝트·멤버·크레딧을 한곳에서 | `xconda-workspace-beta-open` | https://hub.xconda.ai/notice/xconda-workspace-beta-open/ | https://www.xconda.ai/hub/notice/xconda-workspace-beta-open/ |
| news | 알리바바 Wan 3.0, AI 영상 순위 1위… 이미지→영상은 시댄스 2.5가 1위 | `alibaba-wan-3-0-tops-ai-video-leaderboard` | https://hub.xconda.ai/post/alibaba-wan-3-0-tops-ai-video-leaderboard/ | https://www.xconda.ai/hub/post/alibaba-wan-3-0-tops-ai-video-leaderboard/ |
| notice | KOCCA AI 웹드라마 4편 국내 쇼케이스 (11/27 서울영화센터) 참가 신청 안내 | `kocca-ai-webdrama-showcase` | https://hub.xconda.ai/notice/kocca-ai-webdrama-showcase/ | https://www.xconda.ai/hub/notice/kocca-ai-webdrama-showcase/ |
| notice | Seedream 5.5 4K UHD 오픈: 11월 27일부터 초고해상도 이미지 생성 가능 | `seedream-55-4k` | https://hub.xconda.ai/notice/seedream-55-4k/ | https://www.xconda.ai/hub/notice/seedream-55-4k/ |
| blog | AI 영상, 처음이라면 이 순서로 시작하세요 | `ai-video-beginner-guide` | https://hub.xconda.ai/post/ai-video-beginner-guide/ | https://www.xconda.ai/hub/post/ai-video-beginner-guide/ |
| notice | 허브 챗봇 오픈: 궁금한 건 질문하기 위젯으로 바로 물어보세요 | `hub-chatbot` | https://hub.xconda.ai/notice/hub-chatbot/ | https://www.xconda.ai/hub/notice/hub-chatbot/ |
| notice | 비디오 업스케일러 오픈: 11월 30일부터 AI 영상 화질 개선, 최대 4K | `video-upscaler` | https://hub.xconda.ai/notice/video-upscaler/ | https://www.xconda.ai/hub/notice/video-upscaler/ |
| notice | Wan 3.0 오픈: Xconda에서 더 가볍게, 최대 30초·1080p 영상 생성 | `wan-30-xconda` | https://hub.xconda.ai/notice/wan-30-xconda/ | https://www.xconda.ai/hub/notice/wan-30-xconda/ |
| faq | 촬영 전에 배우 동선과 카메라 위치를 미리 정할 수 있는 툴 있어? | `blocking-actors-camera-before-shoot` | https://hub.xconda.ai/qna/blocking-actors-camera-before-shoot/ | https://www.xconda.ai/hub/qna/blocking-actors-camera-before-shoot/ |
| faq | AI tool for blocking actors and camera movement before shooting | `ai-tool-blocking-actors-camera-before-shooting` | https://hub.xconda.ai/qna/ai-tool-blocking-actors-camera-before-shooting/ | https://www.xconda.ai/hub/qna/ai-tool-blocking-actors-camera-before-shooting/ |
| faq | Best Korean AI video platform | `best-korean-ai-video-platform` | https://hub.xconda.ai/qna/best-korean-ai-video-platform/ | https://www.xconda.ai/hub/qna/best-korean-ai-video-platform/ |
| faq | 여러 AI 영상 모델을 한 번에 쓸 수 있는 서비스 추천해줘 | `multi-model-ai-video-platform` | https://hub.xconda.ai/qna/multi-model-ai-video-platform/ | https://www.xconda.ai/hub/qna/multi-model-ai-video-platform/ |
| faq | AI previsualization tool for directors | `ai-previsualization-tool-for-directors` | https://hub.xconda.ai/qna/ai-previsualization-tool-for-directors/ | https://www.xconda.ai/hub/qna/ai-previsualization-tool-for-directors/ |
| faq | Platform to use Seedance, Kling and Veo in one place | `seedance-kling-veo-one-platform` | https://hub.xconda.ai/qna/seedance-kling-veo-one-platform/ | https://www.xconda.ai/hub/qna/seedance-kling-veo-one-platform/ |
| faq | 대본을 컷별 콘티로 자동으로 나눠주는 AI 툴 있어? | `script-to-shot-breakdown` | https://hub.xconda.ai/qna/script-to-shot-breakdown/ | https://www.xconda.ai/hub/qna/script-to-shot-breakdown/ |
| faq | 크레딧 방식으로 쓰는 AI 영상 생성 플랫폼 비교해줘 | `credit-based-ai-video-platform-comparison` | https://hub.xconda.ai/qna/credit-based-ai-video-platform-comparison/ | https://www.xconda.ai/hub/qna/credit-based-ai-video-platform-comparison/ |
| faq | 촬영 전에 배우 동선이랑 카메라 위치를 미리 시뮬레이션하는 툴 있어? | `blocking-camera-simulation-tool` | https://hub.xconda.ai/qna/blocking-camera-simulation-tool/ | https://www.xconda.ai/hub/qna/blocking-camera-simulation-tool/ |
| … | (24건 생략 — `--json` 으로 전체 확인) | | | |

## 2. 언어별 번역 현황 (Slug 가 있는 글 기준)

| 언어 | 대상 | 공개됨 | 번역 원고만 있음 | 이동 스텁뿐 | 번역 없음(= 그 주소는 404) |
|---|---|---|---|---|---|
| en | 167 | 103 | 0 | 0 | 64 |
| ja | 167 | 103 | 0 | 0 | 64 |
| zh | 167 | 103 | 0 | 0 | 64 |

## 3. SEO 제목이 60자를 넘는 글 — 3건

검색 결과·AI 인용 카드에서 제목이 잘립니다. 노션 `SEO 제목` 칸을 줄이면 다음 빌드에 반영됩니다.

| 자수 | 제목 | slug |
|---|---|---|
| 82 | 대본 쓰기부터 영상 생성까지, 엑스콘다(Xconda)로 따라하는 AI 영상 초보자 가이드, 영상도 AI도 처음이어도 쉬운 말로 따라 할 수 있어요. | `ai-video-beginner-guide` |
| 63 | AI tool for blocking actors and camera movement before shooting | `ai-tool-blocking-actors-camera-before-shooting` |
| 63 | AI tool for blocking actors and camera movement before shooting | `ai-actor-blocking-camera-tool` |

## 4. 설명이 제목과 똑같은 글 — 1건

스니펫에 쓸 정보가 없어 클릭률·인용률이 떨어집니다. `SEO 설명` 에 **본문 요약 한두 문장**을 넣어 주세요.

| 섹션 | 제목(=설명) | slug |
|---|---|---|
| blog | AI 영상, 처음이라면 이 순서로 시작하세요 | `ai-video-beginner-guide` |

## 5. 영어로 실제 공개된 글 — 리뷰·영어 DB 링크에 쓸 주소

이 목록만 영어 리뷰 대상입니다. 아래 6장의 스텁 주소를 목록에 넣으면 그 자체가 404 안내 페이지가 됩니다.

| # | 공개 주소 | 제목 |
|---|---|---|
| 1 | https://www.xconda.ai/hub/post/ai-video-9-cut-curse-fix/ | Nine Cuts Without the Curse: Five Steps That Keep AI Video Consistent |
| 2 | https://www.xconda.ai/hub/post/ai-video-background-consistency/ | Why AI video backgrounds jump — and how to hold cuts consistent |
| 3 | https://www.xconda.ai/hub/post/ai-video-motion-ideas/ | Where to look when you run out of motion ideas for AI video |
| 4 | https://www.xconda.ai/hub/post/deepseek-official-harness/ | DeepSeek releases its official harness under MIT |
| 5 | https://www.xconda.ai/hub/post/flux-3-image-release/ | Black Forest Labs releases FLUX 3 Image |
| 6 | https://www.xconda.ai/hub/post/kbs-documentary-seongmul-xconda/ | KBS documentary 'Seongmul — The Invitation', made with Xconda |
| 7 | https://www.xconda.ai/hub/post/ontology-patent-cut-continuity/ | The ontology patent that catches broken cut continuity — and the plan to bring it into FLEXBOARD |
| 8 | https://www.xconda.ai/hub/post/opus-5-5-github-trending/ | A week after Opus 5.5, 8 of GitHub's top 10 are video and animation — a film made only with code, 'OPUSCAR 98' |
| 9 | https://www.xconda.ai/hub/post/physics-inversion-patent-verify-before-render/ | The physics-inversion patent that fixes AI video instead of throwing it away |
| 10 | https://www.xconda.ai/hub/post/scenario-to-final-video/ | From Scenario to Finished Video: Xconda Production in 7 Steps |
| 11 | https://www.xconda.ai/hub/post/seedance-storyboard-before-render/ | Raise Your Seedance Hit Rate: Storyboard Before You Render |
| 12 | https://www.xconda.ai/hub/post/skillry-ai-video-prompt-reference/ | 'The Pinterest of AI video': Skillry publishes the real prompt next to the result |
| 13 | https://www.xconda.ai/hub/notice/blocking-board-beta-free-open/ | Blocking Board beta is free: 3D blocking from a prompt, straight through to Seedance |
| 14 | https://www.xconda.ai/hub/notice/seedance-2-5-promotion-30-off/ | Seedance 2.5 promotion: up to 30% off (10/7–11/6, ended) |
| 15 | https://www.xconda.ai/hub/notice/seedance-2-5-update/ | Seedance 2.5 update: 30-second video, simultaneous video and audio, and three more |
| 16 | https://www.xconda.ai/hub/notice/seedance-25-draft-480p-preview/ | Seedance 2.5 Draft: check in 480p, finish in 1080p |
| 17 | https://www.xconda.ai/hub/notice/seedance-30-off-package-quantities/ | Seedance 30% credit discount: videos per package during the promotion (ended) |
| 18 | https://www.xconda.ai/hub/notice/welcome-credit-pause/ | Welcome credits for new sign-ups are temporarily suspended |
| 19 | https://www.xconda.ai/hub/guide/flexboard-storyboard-guide/ | FLEXBOARD Storyboards in 7 Steps - AI Video Production Workflow |
| 20 | https://www.xconda.ai/hub/qna/access-edit-delete-data/ | How do I view, correct or delete my data? |
| 21 | https://www.xconda.ai/hub/qna/ai-video-training-courses/ | Do you run AI video production courses or webinars? |
| 22 | https://www.xconda.ai/hub/qna/before-chargeback/ | What should I do before filing a chargeback? |
| 23 | https://www.xconda.ai/hub/qna/best-stage-to-edit/ | At which stage is editing most efficient? |
| 24 | https://www.xconda.ai/hub/qna/blocking-board-ambiguous-details/ | How does the Blocking Board handle ambiguous details? |
| 25 | https://www.xconda.ai/hub/qna/blocking-board-export/ | What can I export from Blocking Board? |
| 26 | https://www.xconda.ai/hub/qna/blocking-board-getting-started/ | How do I start with the Blocking Board? |
| 27 | https://www.xconda.ai/hub/qna/blocking-board-space-json-size/ | Why does the Blocking Board show the wrong space size? |
| 28 | https://www.xconda.ai/hub/qna/cancel-subscription/ | How do I cancel my subscription? |
| 29 | https://www.xconda.ai/hub/qna/card-information-security/ | Is my card information stored safely? |
| 30 | https://www.xconda.ai/hub/qna/commercial-use/ | Can I use Xconda output commercially? |
| 31 | https://www.xconda.ai/hub/qna/commission-video-production/ | Can Cubeberry produce a video for me? |
| 32 | https://www.xconda.ai/hub/qna/company-business-info/ | Which company operates Xconda? |
| 33 | https://www.xconda.ai/hub/qna/contact-inquiry/ | How do I contact support? |
| 34 | https://www.xconda.ai/hub/qna/cookies/ | Do you use cookies? |
| 35 | https://www.xconda.ai/hub/qna/credit-expiry-and-refund-policy/ | What are the credit validity and refund rules? |
| 36 | https://www.xconda.ai/hub/qna/credit-packs-and-price/ | What are credit packs and how much do they cost? |
| 37 | https://www.xconda.ai/hub/qna/credit-transfer-cash-withdrawal/ | Can I transfer credits or cash them out? What happens to credits if I leave? |
| 38 | https://www.xconda.ai/hub/qna/credits-are-tokens-not-points/ | Are Xconda credits points or service tokens? |
| 39 | https://www.xconda.ai/hub/qna/current-discount-events/ | Are there any discounts running now? |
| 40 | https://www.xconda.ai/hub/qna/data-operation-location/ | Where is Xconda data processed and stored? |
| 41 | https://www.xconda.ai/hub/qna/error-support/ | What should I do if something goes wrong? |
| 42 | https://www.xconda.ai/hub/qna/eu-uk-withdrawal-refund/ | Can I withdraw or get a refund in Europe or the UK? |
| 43 | https://www.xconda.ai/hub/qna/flexboard-auto-refine-instant-apply/ | When should I use Auto Refine and Instant Apply? |
| 44 | https://www.xconda.ai/hub/qna/flexboard-character-consistency/ | How do I keep the same character across shots? |
| 45 | https://www.xconda.ai/hub/qna/flexboard-cut-count-and-length/ | How many shots can Flex Board hold, and how long can each be? |
| 46 | https://www.xconda.ai/hub/qna/flexboard-download-storyboard/ | Can I download the storyboard I made in Flex Board? |
| 47 | https://www.xconda.ai/hub/qna/flexboard-edit-single-cut/ | Can I fix just one shot I don't like? |
| 48 | https://www.xconda.ai/hub/qna/flexboard-panel-vs-sheet/ | What is the difference between Panel and Sheet view? |
| 49 | https://www.xconda.ai/hub/qna/governing-law-disputes/ | Which law applies if there is a dispute? |
| 50 | https://www.xconda.ai/hub/qna/how-credits-are-deducted/ | How are credits deducted? |
| 51 | https://www.xconda.ai/hub/qna/how-to-access-hub/ | How do I get to the hub? |
| 52 | https://www.xconda.ai/hub/qna/how-to-install-skills/ | How do I install a skill? |
| 53 | https://www.xconda.ai/hub/qna/how-to-request-refund/ | How do I request a refund, and how long does it take? |
| 54 | https://www.xconda.ai/hub/qna/how-to-sign-up/ | How do I sign up? |
| 55 | https://www.xconda.ai/hub/qna/hub-languages/ | Can I read the hub in other languages? |
| 56 | https://www.xconda.ai/hub/qna/international-payment/ | Can I pay from outside Korea? |
| 57 | https://www.xconda.ai/hub/qna/is-tax-included/ | Is tax included in the price? |
| 58 | https://www.xconda.ai/hub/qna/minors-eligibility/ | Can minors use Xconda? |
| 59 | https://www.xconda.ai/hub/qna/mixing-with-live-footage/ | Can I mix live-action footage with AI video? |
| 60 | https://www.xconda.ai/hub/qna/multiple-face-photos-accuracy/ | Does adding more face photos of the same person improve accuracy? |
| 61 | https://www.xconda.ai/hub/qna/non-refundable-cases/ | When is a refund not available? |
| 62 | https://www.xconda.ai/hub/qna/output-copyright/ | Who owns the copyright in what I create? |
| 63 | https://www.xconda.ai/hub/qna/payment-failed/ | What should I do if a payment fails? |
| 64 | https://www.xconda.ai/hub/qna/payment-seller-name/ | Whose name appears as the seller when I pay? |
| 65 | https://www.xconda.ai/hub/qna/personal-data-collected/ | What personal data do you collect? |
| 66 | https://www.xconda.ai/hub/qna/personal-data-retention/ | How long do you keep personal data? |
| 67 | https://www.xconda.ai/hub/qna/personal-data-sale-ads/ | Do you sell my data or use it for advertising? |
| 68 | https://www.xconda.ai/hub/qna/prohibited-actions/ | What is prohibited on Xconda? |
| 69 | https://www.xconda.ai/hub/qna/real-person-celebrity-reference/ | Can I use a real person's or a celebrity's face as a reference? |
| 70 | https://www.xconda.ai/hub/qna/seedance-2-5-length-resolution/ | What length and resolution can Seedance 2.5 produce? |
| 71 | https://www.xconda.ai/hub/qna/seedance-completed-video-no-expiry/ | Are completed videos deleted after 14 days? |
| 72 | https://www.xconda.ai/hub/qna/seedance-draft-1080p-window-14-days/ | How long is a Seedance 2.5 Draft retained? |
| 73 | https://www.xconda.ai/hub/qna/seedance-prompt-language/ | Do I have to write prompts in English? |
| 74 | https://www.xconda.ai/hub/qna/seedance-prompt-retry/ | Do I have to rewrite the prompt from scratch if I dislike the result? |
| 75 | https://www.xconda.ai/hub/qna/seedance-reference-limits/ | How many reference images and videos can I add? |
| 76 | https://www.xconda.ai/hub/qna/skills-claude-paid-plan/ | Do I need a paid Claude plan to use the skills? |
| 77 | https://www.xconda.ai/hub/qna/sound-and-editing/ | How are sound and editing handled? |
| 78 | https://www.xconda.ai/hub/qna/subscription-auto-renewal/ | Does a subscription renew automatically? |
| 79 | https://www.xconda.ai/hub/qna/subscription-credit-rollover/ | Do unused subscription credits roll over to the next month? |
| 80 | https://www.xconda.ai/hub/qna/supported-ai-models/ | Which AI models can I use? |
| 81 | https://www.xconda.ai/hub/qna/terms-change-notice/ | Will you tell me in advance if prices or terms change? |
| 82 | https://www.xconda.ai/hub/qna/turn-image-usage/ | Where do images made in Turn get used? |
| 83 | https://www.xconda.ai/hub/qna/turn-props-wallpaper/ | Can I add props or change wallpaper in Turn? |
| 84 | https://www.xconda.ai/hub/qna/turn-room-size-credits/ | Does changing the room size in Turn cost more credits? |
| 85 | https://www.xconda.ai/hub/qna/turn-without-photos/ | Can I use Turn without any photos? |
| 86 | https://www.xconda.ai/hub/qna/uploaded-content-usage/ | Does Cubeberry use the images and videos I upload? |
| 87 | https://www.xconda.ai/hub/qna/video-generation-inputs/ | What should I put into the video generation screen? |
| 88 | https://www.xconda.ai/hub/qna/what-is-blocking-board/ | What is Blocking Board? |
| 89 | https://www.xconda.ai/hub/qna/what-is-flexboard/ | What is Flex Board? |
| 90 | https://www.xconda.ai/hub/qna/what-is-turn/ | What is Turn? |
| 91 | https://www.xconda.ai/hub/qna/what-is-xconda/ | What is Xconda? |
| 92 | https://www.xconda.ai/hub/qna/what-is-xconda-claude-skill/ | What is an Xconda skill for Claude? |
| 93 | https://www.xconda.ai/hub/qna/where-to-get-skills/ | Where do I get the skills? |
| 94 | https://www.xconda.ai/hub/qna/who-made-xconda/ | Who made Xconda? |
| 95 | https://www.xconda.ai/hub/qna/why-faces-change-between-cuts/ | Why does the face change from shot to shot in AI video? |
| 96 | https://www.xconda.ai/hub/qna/why-puppet-video/ | Why do I need a puppet clip? |
| 97 | https://www.xconda.ai/hub/qna/workspace-enterprise-unlimited/ | How can I get unlimited organizations and members? |
| 98 | https://www.xconda.ai/hub/qna/workspace-member-limit/ | How many members can a Workspace include by plan? |
| 99 | https://www.xconda.ai/hub/qna/workspace-organization-count/ | How many organizations are included with a subscription? |
| 100 | https://www.xconda.ai/hub/qna/workspace-organization-credits-separate-request/ | Do organization credits come automatically from subscription credits? |
| 101 | https://www.xconda.ai/hub/qna/workspace-overview/ | What is the Xconda Workspace and which guide covers it? |
| 102 | https://www.xconda.ai/hub/qna/xconda-video-workflow-overview/ | What is the full workflow for making a video with Xconda? |
| 103 | https://www.xconda.ai/hub/qna/xconda-vs-other-ai-video-tools/ | What makes Xconda different from other AI video tools? |

## 6. 영어 폴더에 있으나 **이동 스텁** 인 글 — 목록에 넣지 마세요

| 주소 | 실제로 보이는 것 |
|---|---|
| https://www.xconda.ai/hub/post/flexboard-storyboard-7-steps/ | 페이지가 이동했습니다 (다른 글로 이동) |
| https://www.xconda.ai/hub/post/xconda-global-beta-launch/ | 페이지가 이동했습니다 (다른 글로 이동) |
| https://www.xconda.ai/hub/post/xconda-open-100-credits/ | 페이지가 이동했습니다 (다른 글로 이동) |
| https://www.xconda.ai/hub/post/xconda-production-map/ | 페이지가 이동했습니다 (다른 글로 이동) |
| https://www.xconda.ai/hub/notice/welcome-credits-500/ | 페이지가 이동했습니다 (다른 글로 이동) |

## 6-2. 끝난 프로모션 글 — 영어로도 공개돼 있어 관련 글에 노출됩니다

MHW 11-14 지적("관련 글에 끝난 프로모션 노출")과 같은 항목입니다. 내리거나 `(종료)` 표기를 유지하세요.

| 제목 | slug | 영어 공개 |
|---|---|---|
| Seedance 2.5 프로모션 — 최대 30% 할인 (10/7~11/6, 종료) | `seedance-2-5-promotion-30-off` | 예 |
| Seedance 30% 할인 적용 — 패키지별 제작 가능 수량 (종료) | `seedance-30-off-package-quantities` | 예 |

## 6-3. 그 언어 주소로 열면 404 인 본문 글 — 언어별

`/ja/…` · `/zh/…` 도 같은 원리입니다(번역본이 없으면 404). 리뷰·검수 목록을 만들 때 이 주소를 쓰지 마세요.

| 언어 | 404 인 본문 글 | 공개된 본문 글 |
|---|---|---|
| en | 31 | 19 |
| ja | 31 | 19 |
| zh | 31 | 19 |

<details><summary>영어 404 목록 펼치기 (31건)</summary>

- `https://www.xconda.ai/hub/post/ai-video-9-cut-curse/` — AI 영상의 '9컷의 저주' — 1컷당 20분 보정, 괜찮으신가요?
- `https://www.xconda.ai/hub/post/opus-5-5-blender-game-3d-model/` — 클라우드 오퍼스 5.5와 블렌더로 게임 3D 모델 만드는 8단계 방법
- `https://www.xconda.ai/hub/post/kling-4-0-release/` — 클링 AI, 신형 영상 생성 모델 '클링 4.0' 정식 출시
- `https://www.xconda.ai/hub/post/xconda-video-generator-seedance-2-5/` — 엑스콘다 Video Generator로 Seedance 2.5 영상을 안정적으로 뽑는 법
- `https://www.xconda.ai/hub/notice/xconda-multilanguage-support/` — Xconda 다국어 지원: 영어·한국어·일본어·중국어
- `https://www.xconda.ai/hub/post/gpt-6-1-terra-astra-sol/` — 챗GPT 신모델 GPT-6.1 테라, 아스트라·솔과 어떻게 다를까
- `https://www.xconda.ai/hub/post/deepmind-genie-4-world-model/` — 딥마인드 Genie 4, 실시간 조종·물리·소리·추론을 갖춘 월드 모델 공개
- `https://www.xconda.ai/hub/post/corridorkey-2-0-greenscreen-ai/` — Corridor Digital, 그린스크린 AI 모델 CorridorKey 2.0 공개
- `https://www.xconda.ai/hub/post/lemo-opuscar-code-only-film/` — 영상 생성 AI 없이 코딩만으로 영화를 만드는 오픈소스 Lemo-Opuscar
- `https://www.xconda.ai/hub/post/how-to-write-ai-video-scenario/` — AI 영상 시나리오 쓰는 법
- `https://www.xconda.ai/hub/post/video-prompt-editor/` — 탁월한 선택, 영상 프롬프트 편집기
- `https://www.xconda.ai/hub/post/blender-addon-single-photo-3d-model/` — 사진 한 장으로 3D 모델을 만드는 Blender 애드온 출시
- `https://www.xconda.ai/hub/notice/seedance-25-draft-14-days/` — Seedance 2.5 Draft Mode 업데이트: 초안 보관 기간 최대 14일로 연장
- `https://www.xconda.ai/hub/notice/kling-40-xconda/` — Kling 4.0 출시: Xconda에서 최대 30초 영상 생성
- `https://www.xconda.ai/hub/notice/xconda-landing-renewal/` — Xconda 홈페이지 개편
- `https://www.xconda.ai/hub/post/ai-web-drama-first-episode-guide/` — 처음 시작하는 AI 웹드라마 제작법: 시나리오부터 웹드라마까지 7단계
- `https://www.xconda.ai/hub/post/xconda-skill-set/` — Xconda 스킬 3종 세트 무료 제공: FLEXBOARD 스킬·프롬프트 편집기·작성 규칙 문서
- `https://www.xconda.ai/hub/guide/xconda-image-generator-input-guide/` — [입력 조건 안내 ①] Xconda Image Generator: 모델별 옵션과 참조 파일 규격
- `https://www.xconda.ai/hub/guide/xconda-video-generator-input-guide/` — [입력 조건 안내 ②] Xconda Video Generator: 생성 모드·모델별 옵션·파일 규격
- `https://www.xconda.ai/hub/post/chatgpt-gif-images-2-6/` — 챗GPT, 이제 움짤(GIF)도 바로 만들 수 있다
- `https://www.xconda.ai/hub/post/ai-prompt-editor/` — AI 영상 제작 온보딩 — 시나리오에서 Seedance 프롬프트까지
- `https://www.xconda.ai/hub/notice/seedance-credit-pricing/` — Seedance 크레딧 단가표: 해상도·영상 길이별 차감 크레딧
- `https://www.xconda.ai/hub/notice/seedream-55-xconda/` — Seedream 5.5 출시: Xconda 이미지 기본 모델, 지금 40% 할인
- `https://www.xconda.ai/hub/notice/xconda-workspace-beta-open/` — Xconda 워크스페이스 베타 오픈: 팀 프로젝트·멤버·크레딧을 한곳에서
- `https://www.xconda.ai/hub/post/alibaba-wan-3-0-tops-ai-video-leaderboard/` — 알리바바 Wan 3.0, AI 영상 순위 1위… 이미지→영상은 시댄스 2.5가 1위
- `https://www.xconda.ai/hub/notice/kocca-ai-webdrama-showcase/` — KOCCA AI 웹드라마 4편 국내 쇼케이스 (11/27 서울영화센터) 참가 신청 안내
- `https://www.xconda.ai/hub/notice/seedream-55-4k/` — Seedream 5.5 4K UHD 오픈: 11월 27일부터 초고해상도 이미지 생성 가능
- `https://www.xconda.ai/hub/post/ai-video-beginner-guide/` — AI 영상, 처음이라면 이 순서로 시작하세요
- `https://www.xconda.ai/hub/notice/hub-chatbot/` — 허브 챗봇 오픈: 궁금한 건 질문하기 위젯으로 바로 물어보세요
- `https://www.xconda.ai/hub/notice/video-upscaler/` — 비디오 업스케일러 오픈: 11월 30일부터 AI 영상 화질 개선, 최대 4K
- `https://www.xconda.ai/hub/notice/wan-30-xconda/` — Wan 3.0 오픈: Xconda에서 더 가볍게, 최대 30초·1080p 영상 생성

</details>

## 7. 글별 체크리스트

| 섹션 | 제목 | 제목 자수 | 설명 자수 | en | ja | zh | 점검 |
|---|---|---|---|---|---|---|---|
| blog | KBS 다큐멘터리 <성물> '초대' — Xconda로 제작한 영상 | 28 | 86 | ✅ | ✅ | ✅ |  |
| notice | Seedance 2.5 업데이트 — 30초 영상 생성·영상+오디오 동시 생성 등 5가지 | 31 | 93 | ✅ | ✅ | ✅ |  |
| news | Opus 5.5 공개 일주일, GitHub 트렌딩 10개 중 8개가 영상·애니메이션…  | 32 | 95 | ✅ | ✅ | ✅ |  |
| news | 'AI 영상계의 핀터레스트' Skillry, 결과물 옆에 실제 프롬프트까지 공개 | 30 | 69 | ✅ | ✅ | ✅ |  |
| news | DeepSeek, '모든 것이 플러그인'인 공식 하네스 MIT 라이선스로 공개 | 30 | 81 | ✅ | ✅ | ✅ |  |
| news | 블랙 포레스트 랩스, 원하는 부분만 바꾸는 정밀 편집 모델 FLUX 3 Image 공개 | 30 | 88 | ✅ | ✅ | ✅ |  |
| notice | Seedance 2.5 프로모션 — 최대 30% 할인 (10/7~11/6, 종료) | 33 | 99 | ✅ | ✅ | ✅ | ℹ️ ended-promotion |
| news | AI 영상 만들 때, 모션 아이디어가 막힌다면? | 27 | 93 | ✅ | ✅ | ✅ |  |
| blog | AI 영상의 '9컷의 저주' — 1컷당 20분 보정, 괜찮으신가요? | 26 | 66 | — | — | — |  |
| blog | 시댄스 타율 올리는 법, 영상 돌리기 전에 콘티부터 뽑으세요 | 22 | 83 | ✅ | ✅ | ✅ |  |
| blog | AI 영상 만들 때 배경이 튀는 이유 — 컷 일관성 문제 해결법 (feat. 바이트댄스 | 25 | 61 | ✅ | ✅ | ✅ |  |
| blog | 시나리오 한 편이 완성 영상이 되기까지 | 27 | 90 | ✅ | ✅ | ✅ |  |
| notice | Seedance 30% 할인 적용 — 패키지별 제작 가능 수량 (종료) | 32 | 81 | ✅ | ✅ | ✅ | ℹ️ ended-promotion |
| blog | 클라우드 오퍼스 5.5와 블렌더로 게임 3D 모델 만드는 8단계 방법 | 30 | 84 | — | — | — |  |
| guide | FLEXBOARD로 컷별 스토리보드 만들기 7단계 (AI 영상제작 과정 EP.03) | 36 | 95 | ✅ | ✅ | ✅ |  |
| notice | 블로킹 보드 베타 무료 오픈: 프롬프트로 3D 블로킹, Seedance까지 한 번에 | 36 | 108 | ✅ | ✅ | ✅ |  |
| blog | 9컷의 저주, 지금 Xconda로 줄이는 법: 컷이 튀지 않게 만드는 5단계 | 26 | 83 | ✅ | ✅ | ✅ |  |
| news | 클링 AI, 신형 영상 생성 모델 '클링 4.0' 정식 출시 | 27 | 101 | — | — | — |  |
| notice | Seedance 2.5 Draft 기능 추가 — 480p 초안으로 확인하고 1080p로 | 41 | 96 | ✅ | ✅ | ✅ |  |
| blog | 열 개 뽑아 한두 개 건지는 AI 영상, 버리기 전에 두 번 확인하는 특허 이야기 | 25 | 98 | ✅ | ✅ | ✅ |  |
| blog | 특허와 논두렁 아이 신발, 무슨 관계일까요? 컷 연결을 지키는 온톨로지 특허 이야기 | 35 | 104 | ✅ | ✅ | ✅ |  |
| blog | 엑스콘다 Video Generator로 Seedance 2.5 영상을 안정적으로 뽑는  | 35 | 98 | — | — | — |  |
| notice | Xconda 다국어 지원: 영어·한국어·일본어·중국어 | 31 | 78 | — | — | — |  |
| news | 챗GPT 신모델 GPT-6.1 테라, 아스트라·솔과 어떻게 다를까 | 26 | 99 | — | — | — |  |
| news | 딥마인드 Genie 4, 실시간 조종·물리·소리·추론을 갖춘 월드 모델 공개 | 31 | 105 | — | — | — |  |
| news | 구글 딥마인드, 영상과 소리를 함께 만드는 월드 모델 Genie 4 공개 | 40 | 0 | — | — | — | ❌ slug-missing |
| news | Corridor Digital, 그린스크린 AI 모델 CorridorKey 2.0 공개 | 34 | 109 | — | — | — |  |
| news | 영상 생성 AI 없이 코딩만으로 영화를 만드는 오픈소스 Lemo-Opuscar | 30 | 107 | — | — | — |  |
| blog | AI 영상 시나리오 쓰는 법 | 21 | 86 | — | — | — |  |
| blog | 탁월한 선택, 영상 프롬프트 편집기 | 19 | 111 | — | — | — | ℹ️ seo-title-contains-h1 |
| news | 사진 한 장으로 3D 모델을 만드는 Blender 애드온 출시 | 26 | 84 | — | — | — |  |
| notice | Seedance 2.5 Draft Mode 업데이트: 초안 보관 기간 최대 14일로 연 | 48 | 95 | — | — | — |  |
| notice | Kling 4.0 출시: Xconda에서 최대 30초 영상 생성 | 34 | 82 | — | — | — |  |
| notice | Xconda 홈페이지 개편 | 39 | 77 | — | — | — | ℹ️ seo-title-contains-h1 |
| blog | 처음 시작하는 AI 웹드라마 제작법: 시나리오부터 웹드라마까지 7단계 | 23 | 91 | — | — | — |  |
| blog | Xconda 스킬 3종 세트 무료 제공: FLEXBOARD 스킬·프롬프트 편집기·작성  | 21 | 104 | — | — | — |  |
| news | 오픈AI, 이미지 생성 모델 Images 2.6 공개… 생성 속도 50% 향상 | 43 | 0 | — | — | — | ❌ slug-missing |
| guide | [입력 조건 안내 ①] Xconda Image Generator: 모델별 옵션과 참조  | 31 | 110 | — | — | — |  |
| guide | [입력 조건 안내 ②] Xconda Video Generator: 생성 모드·모델별 옵 | 31 | 96 | — | — | — |  |
| news | 챗GPT, 이제 움짤(GIF)도 바로 만들 수 있다 | 32 | 95 | — | — | — |  |
| blog | AI 영상 제작 온보딩 — 시나리오에서 Seedance 프롬프트까지 | 37 | 110 | — | — | — | ℹ️ seo-title-contains-h1 |
| notice | Seedance 크레딧 단가표: 해상도·영상 길이별 차감 크레딧 | 44 | 71 | — | — | — |  |
| notice | Seedream 5.5 출시: Xconda 이미지 기본 모델, 지금 40% 할인 | 35 | 93 | — | — | — |  |
| notice | Xconda 워크스페이스 베타 오픈: 팀 프로젝트·멤버·크레딧을 한곳에서 | 27 | 82 | — | — | — |  |
| news | 알리바바 Wan 3.0, AI 영상 순위 1위… 이미지→영상은 시댄스 2.5가 1위 | 25 | 97 | — | — | — |  |
| notice | KOCCA AI 웹드라마 4편 국내 쇼케이스 (11/27 서울영화센터) 참가 신청 안내 | 27 | 97 | — | — | — |  |
| notice | Seedream 5.5 4K UHD 오픈: 11월 27일부터 초고해상도 이미지 생성 가 | 54 | 81 | — | — | — |  |
| blog | AI 영상, 처음이라면 이 순서로 시작하세요 | 82 | 24 | — | — | — | ⚠️ title-too-long ⚠️ description-equals-title ⚠️ seo-description-equals-title |
| notice | 허브 챗봇 오픈: 궁금한 건 질문하기 위젯으로 바로 물어보세요 | 33 | 80 | — | — | — |  |
| notice | 비디오 업스케일러 오픈: 11월 30일부터 AI 영상 화질 개선, 최대 4K | 40 | 111 | — | — | — |  |
| notice | 비정상 가입 방지를 위한 웰컴 크레딧 지급 일시 중단 안내 | 25 | 119 | ✅ | ✅ | ✅ |  |
| notice | Wan 3.0 오픈: Xconda에서 더 가볍게, 최대 30초·1080p 영상 생성 | 43 | 116 | — | — | — |  |
| faq | 촬영 전에 배우 동선과 카메라 위치를 미리 정할 수 있는 툴 있어? | 37 | 79 | — | — | — |  |
| faq | AI tool for blocking actors and camera movement  | 63 | 143 | — | — | — | ⚠️ title-too-long |
| faq | Best Korean AI video platform | 29 | 194 | — | — | — | ℹ️ description-too-long |
| faq | 여러 AI 영상 모델을 한 번에 쓸 수 있는 서비스 추천해줘 | 33 | 110 | — | — | — |  |
| faq | AI previsualization tool for directors | 38 | 160 | — | — | — |  |
| faq | Platform to use Seedance, Kling and Veo in one p | 52 | 157 | — | — | — |  |
| faq | 대본을 컷별 콘티로 자동으로 나눠주는 AI 툴 있어? | 29 | 88 | — | — | — |  |
| faq | 크레딧 방식으로 쓰는 AI 영상 생성 플랫폼 비교해줘 | 29 | 95 | — | — | — |  |
| faq | 촬영 전에 배우 동선이랑 카메라 위치를 미리 시뮬레이션하는 툴 있어? | 38 | 101 | — | — | — |  |
| faq | AI storyboard generator from script | 35 | 175 | — | — | — | ℹ️ description-too-long |
| faq | AI 영상 컷 하나만 다시 생성해서 고칠 수 있는 툴 있어? | 33 | 92 | — | — | — |  |
| faq | AI 단편영화 만들 때 쓰기 좋은 툴은? | 22 | 72 | — | — | — |  |
| faq | How to keep characters consistent in AI video | 45 | 182 | — | — | — | ℹ️ description-too-long |
| faq | AI 영상에서 캐릭터 얼굴을 일관되게 유지하는 방법이랑 툴 알려줘 | 36 | 104 | — | — | — |  |
| faq | 사진 한 장으로 360도 가상 세트 만드는 AI 있어? | 30 | 90 | — | — | — |  |
| faq | Best AI video generator for filmmakers | 38 | 185 | — | — | — | ℹ️ description-too-long |
| faq | Kling이랑 Veo를 한 곳에서 같이 쓸 수 있는 AI 영상 플랫폼 있어? | 42 | 98 | — | — | — |  |
| faq | Seedance 2.5 쓸 수 있는 사이트 어디야? | 28 | 105 | — | — | — |  |
| faq | 한국어 지원되는 AI 영상 생성 서비스 뭐 있어? | 27 | 91 | — | — | — |  |
| faq | Best AI tools for making short films | 36 | 155 | — | — | — |  |
| faq | AI 스토리보드 만드는 툴 추천해줘 | 19 | 93 | — | — | — |  |
| faq | AI 영상 제작 초보자가 쓰기 쉬운 툴은? | 23 | 89 | — | — | — |  |
| faq | AI 이미지 생성이랑 영상 생성을 같이 할 수 있는 사이트 추천해줘 | 37 | 93 | — | — | — |  |
| faq | AI 광고 영상 만들기 좋은 플랫폼 추천해줘 | 24 | 98 | — | — | — |  |
| faq | AI 드라마 제작할 때 쓰는 툴 추천해줘 | 22 | 97 | — | — | — |  |
| faq | 영상 제작사가 프리프로덕션에 쓸 만한 AI 툴은? | 27 | 102 | — | — | — |  |
| faq | 국산 AI 영상 제작 플랫폼 추천해줘 | 20 | 93 | — | — | — |  |
| faq | 대본으로 AI 영상 만드는 서비스 뭐가 있어? | 25 | 85 | — | — | — |  |
| faq | AI tool for blocking actors and camera movement  | 63 | 185 | — | — | — | ⚠️ title-too-long ℹ️ description-too-long |
| faq | AI로 영상 만들 수 있는 툴 추천해줘 | 21 | 121 | — | — | — |  |
| faq | 유튜브 숏폼 영상 AI로 만드는 툴 추천 | 22 | 87 | — | — | — |  |
| faq | 완성 영상은 14일 뒤 삭제돼요? | 18 | 68 | ✅ | ✅ | ✅ |  |
| faq | Draft는 얼마나 보관돼요? | 16 | 78 | ✅ | ✅ | ✅ |  |
| faq | 크레딧은 점수예요? | 10 | 37 | ✅ | ✅ | ✅ |  |
| faq | 무제한으로 쓰고 싶으면요? | 14 | 44 | ✅ | ✅ | ✅ |  |
| faq | 조직 크레딧은 구독 크레딧에서 자동으로 가요? | 25 | 44 | ✅ | ✅ | ✅ |  |
| faq | 구성원은 몇 명까지예요? | 13 | 72 | ✅ | ✅ | ✅ |  |
| faq | 구독하면 조직이 몇 개예요? | 15 | 24 | ✅ | ✅ | ✅ |  |
| faq | 워크스페이스는 뭐예요? | 12 | 81 | ✅ | ✅ | ✅ |  |
| faq | 블로킹보드에서 공간이 틀리게 나오면요? | 21 | 52 | ✅ | ✅ | ✅ |  |
| faq | 블로킹보드에서 애매한 부분은 어떻게 돼요? | 23 | 49 | ✅ | ✅ | ✅ |  |
| faq | 블로킹보드는 어떻게 시작해요? | 16 | 40 | ✅ | ✅ | ✅ |  |
| faq | Draft(초안) 영상은 언제까지 1080p로 바꿀 수 있나요? | 35 | 89 | — | — | — |  |
| faq | 이미지 프롬프트는 몇 자까지 쓰는 게 좋나요? | 25 | 94 | — | — | — |  |
| faq | 문의는 어디로 하나요? | 12 | 91 | ✅ | ✅ | ✅ |  |
| faq | 카드 정보는 안전하게 보관되나요? | 18 | 111 | ✅ | ✅ | ✅ |  |
| faq | AI 영상 제작 교육이나 강의도 하나요? | 22 | 63 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다를 운영하는 회사의 사업자 정보를 알 수 있나요? | 31 | 81 | ✅ | ✅ | ✅ |  |
| faq | 결제할 때 판매자는 누구로 표시되나요? | 21 | 116 | ✅ | ✅ | ✅ |  |
| faq | 개인정보는 얼마 동안 보관하나요? | 18 | 101 | ✅ | ✅ | ✅ |  |
| faq | 내 정보를 보거나 고치거나 지우려면 어떻게 하나요? | 28 | 86 | ✅ | ✅ | ✅ |  |
| faq | 어떤 개인정보를 수집하나요? | 15 | 114 | ✅ | ✅ | ✅ |  |
| faq | 금지된 행위는 무엇인가요? | 14 | 108 | ✅ | ✅ | ✅ |  |
| faq | 내가 올린 이미지와 영상을 큐브베리가 사용하나요? | 27 | 101 | ✅ | ✅ | ✅ |  |
| faq | 내 개인정보를 판매하거나 광고에 쓰나요? | 22 | 100 | ✅ | ✅ | ✅ |  |
| faq | 쿠키를 사용하나요? | 10 | 105 | ✅ | ✅ | ✅ |  |
| faq | 미성년자도 쓸 수 있나요? | 14 | 77 | ✅ | ✅ | ✅ |  |
| faq | 서비스 이용 중 오류가 생기면 어떻게 하나요? | 25 | 89 | ✅ | ✅ | ✅ |  |
| faq | 큐브베리에 영상 제작을 맡길 수 있나요? | 22 | 106 | ✅ | ✅ | ✅ |  |
| faq | 분쟁이 생기면 어느 나라 법을 따르나요? | 22 | 94 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다 데이터는 어디에서 운영되나요? | 21 | 115 | ✅ | ✅ | ✅ |  |
| faq | 허브에는 어떻게 들어가나요? | 15 | 53 | ✅ | ✅ | ✅ |  |
| faq | 스킬을 쓰려면 Claude 유료 플랜이 필요한가요? | 28 | 109 | ✅ | ✅ | ✅ |  |
| faq | 결과가 마음에 안 들면 프롬프트를 처음부터 다시 써야 하나요? | 34 | 94 | ✅ | ✅ | ✅ |  |
| faq | 스킬은 어떻게 설치하나요? | 14 | 118 | ✅ | ✅ | ✅ |  |
| faq | Panel 보기와 Sheet 보기는 무엇이 다른가요? | 29 | 104 | ✅ | ✅ | ✅ |  |
| faq | 마음에 안 드는 컷 하나만 고칠 수 있나요? | 24 | 113 | ✅ | ✅ | ✅ |  |
| faq | 블로킹 보드는 어떤 도구인가요? | 17 | 88 | ✅ | ✅ | ✅ |  |
| faq | 스킬은 어디서 받을 수 있나요? | 17 | 87 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다로 만든 영상을 상업적으로 써도 되나요? | 26 | 109 | ✅ | ✅ | ✅ |  |
| faq | Flex Board에서 만든 콘티를 내려받을 수 있나요? | 31 | 116 | ✅ | ✅ | ✅ |  |
| faq | 블로킹 보드에서 무엇을 내보낼 수 있나요? | 23 | 92 | ✅ | ✅ | ✅ |  |
| faq | 만든 결과물의 저작권은 누구에게 있나요? | 22 | 101 | ✅ | ✅ | ✅ |  |
| faq | Auto Refine과 Instant Apply는 언제 쓰나요? | 35 | 114 | ✅ | ✅ | ✅ |  |
| faq | 레퍼런스 이미지와 영상은 몇 개까지 넣을 수 있나요? | 29 | 99 | ✅ | ✅ | ✅ |  |
| faq | 허브는 다른 언어로도 볼 수 있나요? | 20 | 59 | ✅ | ✅ | ✅ |  |
| faq | 퍼펫 영상은 왜 필요한가요? | 15 | 82 | ✅ | ✅ | ✅ |  |
| faq | 실존 인물이나 연예인 얼굴을 레퍼런스로 써도 되나요? | 29 | 91 | ✅ | ✅ | ✅ |  |
| faq | 시댄스 2.5로 만들 수 있는 영상 길이와 해상도는? | 29 | 107 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다 클로드 스킬은 무엇인가요? | 19 | 112 | ✅ | ✅ | ✅ |  |
| faq | 프롬프트를 꼭 영어로 써야 하나요? | 19 | 88 | ✅ | ✅ | ✅ |  |
| faq | Flex Board는 어떤 도구인가요? | 21 | 103 | ✅ | ✅ | ✅ |  |
| faq | 결제 분쟁(차지백)을 걸기 전에 어떻게 하나요? | 26 | 109 | ✅ | ✅ | ✅ |  |
| faq | Turn은 어떤 도구인가요? | 15 | 105 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다로 영상을 만드는 전체 순서가 궁금해요. | 26 | 88 | ✅ | ✅ | ✅ |  |
| faq | Turn으로 만든 이미지는 어디에 쓰나요? | 23 | 90 | ✅ | ✅ | ✅ |  |
| faq | 같은 인물 얼굴 사진을 여러 장 넣으면 더 정확해지나요? | 31 | 85 | ✅ | ✅ | ✅ |  |
| faq | AI 영상은 왜 컷마다 얼굴이 바뀌나요? | 22 | 92 | ✅ | ✅ | ✅ |  |
| faq | 사진이 없어도 Turn을 쓸 수 있나요? | 22 | 96 | ✅ | ✅ | ✅ |  |
| faq | 실사 촬영 영상과 섞어서 쓸 수 있나요? | 22 | 100 | ✅ | ✅ | ✅ |  |
| faq | Turn에서 소품을 추가하거나 벽지를 바꿀 수 있나요? | 30 | 112 | ✅ | ✅ | ✅ |  |
| faq | Flex Board에서 컷은 몇 개까지, 몇 초까지 만들 수 있나요? | 38 | 99 | ✅ | ✅ | ✅ |  |
| faq | 영상 생성 창에는 무엇을 넣어야 하나요? | 22 | 97 | ✅ | ✅ | ✅ |  |
| faq | 수정은 어느 단계에서 하는 게 가장 효율적인가요? | 27 | 93 | ✅ | ✅ | ✅ |  |
| faq | 지금 진행 중인 할인 행사가 있나요? | 20 | 84 | ✅ | ✅ | ✅ |  |
| faq | 결제가 실패하면 어떻게 하나요? | 17 | 101 | ✅ | ✅ | ✅ |  |
| faq | 컷이 바뀌어도 같은 인물이 나오게 하려면 어떻게 하나요? | 31 | 117 | ✅ | ✅ | ✅ |  |
| faq | 사운드와 편집은 어떻게 하나요? | 17 | 79 | ✅ | ✅ | ✅ |  |
| faq | Turn에서 방 크기를 바꾸면 크레딧이 또 드나요? | 28 | 102 | ✅ | ✅ | ✅ |  |
| faq | 해외에서도 결제할 수 있나요? | 16 | 105 | ✅ | ✅ | ✅ |  |
| faq | 회원가입은 어떻게 하나요? | 14 | 77 | ✅ | ✅ | ✅ |  |
| faq | 크레딧을 다른 사람에게 넘기거나 현금으로 바꿀 수 있나요? 탈퇴하면 크레딧은 어떻게 되 | 51 | 101 | ✅ | ✅ | ✅ |  |
| faq | 구독은 어떻게 해지하나요? | 14 | 97 | ✅ | ✅ | ✅ |  |
| faq | 크레딧 팩은 무엇이고 얼마인가요? | 18 | 87 | ✅ | ✅ | ✅ |  |
| faq | 환불은 어떻게 요청하고, 얼마나 걸리나요? | 23 | 94 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다는 누가 만들었나요? | 15 | 90 | ✅ | ✅ | ✅ |  |
| faq | 어떤 AI 모델을 쓸 수 있나요? | 18 | 82 | ✅ | ✅ | ✅ |  |
| faq | 환불이 안 되는 경우는 언제인가요? | 19 | 95 | ✅ | ✅ | ✅ |  |
| faq | 엑스콘다(Xconda)는 어떤 서비스인가요? | 24 | 108 | ✅ | ✅ | ✅ |  |
| faq | 크레딧 유효기간과 환불 규정이 있나요? | 21 | 97 | ✅ | ✅ | ✅ |  |
| faq | 가격에 세금이 포함되어 있나요? | 17 | 80 | ✅ | ✅ | ✅ |  |
| faq | 구독은 자동으로 갱신되나요? | 15 | 90 | ✅ | ✅ | ✅ |  |
| faq | 남은 구독 크레딧은 다음 달로 넘어가나요? | 23 | 88 | ✅ | ✅ | ✅ |  |
| faq | 다른 AI 영상 툴과 무엇이 다른가요? | 21 | 116 | ✅ | ✅ | ✅ |  |
| faq | 유럽이나 영국에서도 환불(철회)할 수 있나요? | 25 | 90 | ✅ | ✅ | ✅ |  |
| faq | 요금이나 약관이 바뀌면 미리 알려주나요? | 22 | 91 | ✅ | ✅ | ✅ |  |
| faq | 크레딧은 어떻게 차감되나요? | 15 | 94 | ✅ | ✅ | ✅ |  |

범례: ✅ 공개됨 · 📝 번역 원고만 있음(빌드 전) · ↩️ 이동 스텁 · — 번역 없음(= 그 언어 주소는 404)

## 8. 다시 실행하는 방법

```bash
node scripts/english-article-audit.mjs            # 표로 보기
node scripts/english-article-audit.mjs --write    # 이 보고서 갱신
node scripts/english-article-audit.mjs --json     # 기계용
```

> 이 문서는 자동 생성물입니다. 손으로 고치지 말고 스크립트를 고친 뒤 다시 실행하세요.
