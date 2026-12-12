/**
 * 이미지 생성부터 시작하는 챗봇 기반 단계별 초보자 가이드 (KO · EN · JA · ZH-CN).
 *
 * 허브 챗봇(src/components/ChatBot.tsx)에서 버튼 클릭 또는 자연어 질문으로 진입하며,
 * 실제 Xconda 스튜디오 도구(Image Generator → Upscaler/Asset Library → Video Generator → Turn/FlexBoard)와
 * 허브의 최신 가이드(assets/guides/current/{lang}/)를 5단계로 연결합니다.
 */

export const BEGINNER_STEP_COUNT = 5;

/** @param {string | undefined | null} target */
export function beginnerGuideLocale(target) {
  const s = String(target ?? "ko").toLowerCase();
  if (s.startsWith("en")) return "en";
  if (s.startsWith("ja")) return "ja";
  if (s.startsWith("zh")) return "zh-CN";
  return "ko";
}

const GUIDE_DATA = {
  ko: {
    ui: {
      chip: "초보자 가이드 · 이미지 생성부터",
      headerBtn: "초보자 가이드",
      badge: "단계별 초보자 가이드",
      stepLabel: (n, total) => `${n} / ${total}단계`,
      tipLabel: "초보자 팁",
      prev: "이전 단계",
      next: (shortTitle) => `다음 · ${shortTitle}`,
      restart: "1단계부터 다시 보기",
      openToolGuide: (name) => `${name} 상세 가이드`,
      openDocGuide: (name) => `${name} 열기`,
      tryStudio: (name) => `${name} 바로가기`,
      stepNavAria: "초보자 가이드 단계 이동",
      userPrompt: (stepNum, shortTitle) =>
        stepNum === 1
          ? "초보자 단계별 가이드 (이미지 생성부터)"
          : `${stepNum}단계: ${shortTitle}`,
      followUpTitle: "가이드 다음으로 자주 묻는 질문",
      followUps: [
        "Xconda 가격이 얼마예요?",
        "시댄스 1080p 몇 크레딧?",
        "문의는 어디로 하나요?",
      ],
    },
    steps: [
      {
        number: 1,
        id: "image-create",
        shortTitle: "이미지 생성",
        title: "1단계. Image Generator로 첫 이미지 만들기",
        intro: "영상부터 바로 돌리면 크레딧이 빠르게 소모됩니다. 먼저 Image Generator에서 원하는 인물·배경 이미지 1장을 가볍게 만들어 보세요.",
        actions: [
          "Xconda 스튜디오에 로그인한 뒤 왼쪽 세로 사이드바 맨 위 1번째 아이콘(Image Generator)을 엽니다.",
          "처음이라면 범용성과 텍스트 정확도가 가장 안정적인 Nano Banana 2 모델을 선택해 보세요. (높은 디테일은 Nano Banana Pro, 부드러운 톤은 Seedream 5.0 Lite)",
          "Prompt 칸에 원하는 장면(인물·배경·조명·분위기)을 영어로 적고, 1K 해상도·1장으로 설정한 뒤 버튼의 크레딧을 확인하고 Generate를 누릅니다.",
        ],
        tip: "첫 시도는 1K·1장으로 빠르게 화풍과 구도를 잡는 것이 가장 경제적입니다.",
        toolSlug: "image",
        toolName: "Image Generator",
        studioPath: "/studio/image",
        studioLabel: "Image Generator",
      },
      {
        number: 2,
        id: "image-refine-save",
        shortTitle: "보정 · 저장",
        title: "2단계. 이미지 다듬고 Asset Library에 저장하기",
        intro: "마음에 드는 첫 이미지가 나왔다면 해상도와 디테일을 다듬고, 다음 작업에서 계속 꺼내 쓸 수 있게 에셋으로 저장합니다.",
        actions: [
          "선명도를 높이고 싶다면 Upscaler에서 Topaz 또는 Xconda 모델로 2X/4X 업스케일합니다. (인물은 Face Enhancement를 중간 정도로 조절)",
          "표정·의상·각도만 바꾸고 싶을 때는 Face Swap, Expression, Cloth Swap, Auto Angle 도구로 원본을 유지하며 다듬습니다.",
          "잘 나온 캐릭터 얼굴과 배경 이미지는 Asset Library에 알아보기 쉬운 이름과 설명을 붙여 저장해 둡니다.",
        ],
        tip: "캐릭터 이미지 1장 + 배경 이미지 1장만 Asset Library에 저장해 둬도 이후 영상에서 얼굴·장소가 튀는 현상을 크게 줄일 수 있어요.",
        toolSlug: "upscale",
        toolName: "Upscaler",
        guideDocSlug: "asset-library",
        guideDocName: "Asset Library 가이드",
        studioPath: "/studio/upscale",
        studioLabel: "Upscaler",
      },
      {
        number: 3,
        id: "first-video",
        shortTitle: "첫 영상",
        title: "3단계. 만든 이미지로 첫 영상 클립 만들기",
        intro: "이제 방금 만들고 저장한 이미지를 레퍼런스로 넣어 첫 번째 AI 영상 클립을 생성해 봅니다.",
        actions: [
          "상단 메뉴의 Video(또는 왼쪽 사이드바 2번째 필름 아이콘)에서 Video Generator를 열고 Seedance 2.5 등 원하는 영상 모델을 선택합니다.",
          "Input Assets(Reference)에 방금 만든 이미지를 불러온 뒤, 프롬프트 안에서 @Image 태그와 함께 원하는 움직임·카메라 무브를 적습니다.",
          "비율·길이·해상도를 고르고, 처음 테스트할 때는 Draft 모드로 움직임을 가볍게 확인한 뒤 OK 팝업에서 크레딧을 보고 Generate를 실행합니다.",
        ],
        tip: "생성 실패나 서비스 오류로 차감된 크레딧은 자동으로 복구되니 안심하고 테스트해 보세요.",
        toolSlug: "video",
        toolName: "Video Generator",
        studioPath: "/studio/video",
        studioLabel: "Video Generator",
      },
      {
        number: 4,
        id: "storyboard-consistency",
        shortTitle: "스토리보드",
        title: "4단계. 여러 컷을 한 편으로 잇기 (Turn · FlexBoard)",
        intro: "클립 하나를 넘어 여러 컷이 이어지는 영상을 만들 때는 Xconda의 핵심 원칙인 ‘연출 먼저, 생성은 나중’ 흐름을 씁니다.",
        actions: [
          "배경이 컷마다 바뀌지 않게 Turn에서 사진 1~4장(또는 글 설명)으로 360° 가상 공간을 만들고, 원하는 앵글을 Freeze Frame으로 저장합니다.",
          "FlexBoard에 시나리오와 레퍼런스를 넣어 3×3(9컷) 스토리보드를 뽑고, 어색한 컷만 골라 개별 재생성(Regenerate)으로 다듬습니다.",
          "확정된 컷 이미지를 Video Generator로 넘기거나, 동선이 복잡한 장면은 Blocking Board에서 인물·카메라 위치를 먼저 확인합니다.",
        ],
        tip: "영상을 여러 번 다시 뽑는 것보다 FlexBoard에서 이미지 컷 단계로 먼저 확정하는 편이 크레딧과 시간을 크게 아껴 줍니다.",
        toolSlug: "flexboard",
        toolName: "FlexBoard",
        secondaryToolSlug: "turn",
        secondaryToolName: "Turn",
        studioPath: "/studio/flexboard-v2",
        studioLabel: "FlexBoard",
      },
      {
        number: 5,
        id: "next-steps",
        shortTitle: "실전 팁",
        title: "5단계. 크레딧 절약 체크리스트 & 다음 추천 가이드",
        intro: "이미지 생성 → 보정·에셋 저장 → 첫 영상 → 스토리보드 확장까지 기본 흐름을 모두 익히셨습니다!",
        actions: [
          "테스트는 가볍게, 최종본만 고화질로: 이미지는 1K·1장, 영상은 Draft 모드로 구도와 움직임을 먼저 검증하세요.",
          "Asset Library 재사용: 캐릭터 시트·배경 시트·Turn 세트를 모아 두면 다음 프로젝트 제작 속도가 훨씬 빨라집니다.",
          "더 자세한 전체 흐름은 아래 ‘웹사이트 사용설명서’나 ‘AI 웹드라마 입문 가이드’에서 이어서 보실 수 있습니다.",
        ],
        tip: "작업 중 궁금한 점은 언제든 채팅창에 바로 물어보시거나, 계정·결제 문의는 고객센터(cubeberry@cuberry.kr)로 연락해 주세요.",
        guideDocSlug: "website-manual",
        guideDocName: "Xconda 웹사이트 사용설명서",
        secondaryGuideDocSlug: "web-drama-beginners",
        secondaryGuideDocName: "AI 웹드라마 입문 가이드",
        studioPath: "/studio/image",
        studioLabel: "Image Generator로 시작하기",
      },
    ],
  },

  en: {
    ui: {
      chip: "Beginner guide · start with images",
      headerBtn: "Beginner guide",
      badge: "Step-by-step beginner guide",
      stepLabel: (n, total) => `Step ${n} of ${total}`,
      tipLabel: "Beginner tip",
      prev: "Previous",
      next: (shortTitle) => `Next: ${shortTitle}`,
      restart: "Restart from Step 1",
      openToolGuide: (name) => `${name} guide`,
      openDocGuide: (name) => `Open ${name}`,
      tryStudio: (name) => `Open ${name}`,
      stepNavAria: "Beginner guide steps",
      userPrompt: (stepNum, shortTitle) =>
        stepNum === 1
          ? "Beginner step-by-step guide (start with images)"
          : `Step ${stepNum}: ${shortTitle}`,
      followUpTitle: "Helpful questions after the guide",
      followUps: [
        "How much do credit packs cost?",
        "How do I get a refund?",
        "How do I contact support?",
      ],
    },
    steps: [
      {
        number: 1,
        id: "image-create",
        shortTitle: "First image",
        title: "Step 1. Create your first image in Image Generator",
        intro: "Start with a single still image before rendering video — it uses fewer credits and lets you lock in your look first.",
        actions: [
          "Sign in to Xconda Studio and click the 1st icon at the top of the left vertical sidebar to open Image Generator.",
          "Choose a beginner-friendly model: Nano Banana 2 is the most reliable all-rounder (try Nano Banana Pro for finer detail, or Seedream 5.0 Lite for softer tones).",
          "Describe your subject, scene, and lighting in the Prompt box, start with 1K resolution and 1 image, check the credit cost on the button, and click Generate.",
        ],
        tip: "Testing with 1 image at 1K first is the fastest, lowest-cost way to dial in your character and mood.",
        toolSlug: "image",
        toolName: "Image Generator",
        studioPath: "/studio/image",
        studioLabel: "Image Generator",
      },
      {
        number: 2,
        id: "image-refine-save",
        shortTitle: "Refine & save",
        title: "Step 2. Refine your image and save it to Asset Library",
        intro: "Once you like a generated image, polish its quality and store it as a reusable reference so later shots stay consistent.",
        actions: [
          "Need sharper detail? Open Upscaler and enlarge 2X or 4X with the Topaz or Xconda model (keep Face Enhancement moderate for portraits).",
          "To adjust pose, expression, outfit, or angle without starting over, use Face Swap, Expression, Cloth Swap, or Auto Angle.",
          "Save your best character and background images to Asset Library with clear names so you can reuse them in any tool.",
        ],
        tip: "Saving just one clean character portrait and one background in Asset Library dramatically reduces visual drift in later clips.",
        toolSlug: "upscale",
        toolName: "Upscaler",
        guideDocSlug: "asset-library",
        guideDocName: "Asset Library guide",
        studioPath: "/studio/upscale",
        studioLabel: "Upscaler",
      },
      {
        number: 3,
        id: "first-video",
        shortTitle: "First video",
        title: "Step 3. Turn your image into your first video clip",
        intro: "Bring your saved image to life in Video Generator using reference tags and fast motion previews.",
        actions: [
          "Click Video in the top bar (or the 2nd film icon on the left sidebar) and pick a model such as Seedance 2.5.",
          "Attach your saved image under Input Assets / Reference (or load it from Asset Library), then reference it in your prompt with @Image and describe the motion and camera move.",
          "Select aspect ratio, duration, and resolution — try Draft mode first to preview motion cheaply — confirm the credit popup, and click Generate.",
        ],
        tip: "Credits deducted for a failed generation or service error are restored automatically.",
        toolSlug: "video",
        toolName: "Video Generator",
        studioPath: "/studio/video",
        studioLabel: "Video Generator",
      },
      {
        number: 4,
        id: "storyboard-consistency",
        shortTitle: "Storyboard",
        title: "Step 4. Connect multiple shots consistently (Turn & FlexBoard)",
        intro: "When you are ready to build a multi-cut scene, follow Xconda’s core workflow: direct first, then generate.",
        actions: [
          "Lock your environment with Turn: upload 1–4 photos (or a text description) to build a 360° virtual set and save matching angles with Freeze Frame.",
          "Use FlexBoard to turn a short script into a 3×3 (9-cut) storyboard, then selectively regenerate only the cuts that need fixing.",
          "Send approved storyboard frames to Video Generator — or rehearse actor and camera positions first in Blocking Board.",
        ],
        tip: "Fixing a single frame in FlexBoard saves far more credits than re-rendering full video clips.",
        toolSlug: "flexboard",
        toolName: "FlexBoard",
        secondaryToolSlug: "turn",
        secondaryToolName: "Turn",
        studioPath: "/studio/flexboard-v2",
        studioLabel: "FlexBoard",
      },
      {
        number: 5,
        id: "next-steps",
        shortTitle: "Next steps",
        title: "Step 5. Credit-saving checklist & what to explore next",
        intro: "You now have the full beginner path: First Image → Refine & Save → First Video → Multi-Cut Storyboard.",
        actions: [
          "Test light, render heavy: validate composition with 1K images and Draft video mode before spending credits on final high-res renders.",
          "Build your Asset Library: keeping character sheets, backgrounds, and Turn sets organized speeds up every next project.",
          "Ready for a deeper walkthrough? Open the full Xconda Website User Manual or the AI Web Drama for Beginners guide below.",
        ],
        tip: "Have a question anytime? Ask right here in chat, or email international support at product@cubeberry.ai.",
        guideDocSlug: "website-manual",
        guideDocName: "Website User Manual",
        secondaryGuideDocSlug: "web-drama-beginners",
        secondaryGuideDocName: "AI Web Drama for Beginners",
        studioPath: "/studio/image",
        studioLabel: "Start in Image Generator",
      },
    ],
  },

  ja: {
    ui: {
      chip: "初心者ガイド · 画像生成から始める",
      headerBtn: "初心者ガイド",
      badge: "ステップ別初心者ガイド",
      stepLabel: (n, total) => `ステップ ${n} / ${total}`,
      tipLabel: "初心者ヒント",
      prev: "前のステップ",
      next: (shortTitle) => `次へ · ${shortTitle}`,
      restart: "ステップ 1 から見直す",
      openToolGuide: (name) => `${name} 詳細ガイド`,
      openDocGuide: (name) => `${name} を開く`,
      tryStudio: (name) => `${name} を試す`,
      stepNavAria: "初心者ガイドのステップ切替",
      userPrompt: (stepNum, shortTitle) =>
        stepNum === 1
          ? "初心者ステップ別ガイド（画像生成から）"
          : `ステップ ${stepNum}：${shortTitle}`,
      followUpTitle: "次によくある質問",
      followUps: [
        "クレジットパックの価格は?",
        "返金を申請したい",
        "お問い合わせ窓口は?",
      ],
    },
    steps: [
      {
        number: 1,
        id: "image-create",
        shortTitle: "画像生成",
        title: "ステップ 1. Image Generator で最初の画像を作る",
        intro: "いきなり動画を作るより、まず 1 枚の画像から始めるとクレジットを抑えつつ理想の画風を固められます。",
        actions: [
          "Xconda スタジオにログインし、左側の縦メニュー一番上の 1 番目のアイコン（Image Generator）を開きます。",
          "最初は汎用性と安定性に優れた Nano Banana 2 がおすすめです（高精細なら Nano Banana Pro、柔らかいトーンなら Seedream 5.0 Lite）。",
          "Prompt 欄に作りたいシーンを英語で入力し、1K・1 枚を選んで消費クレジットを確認してから Generate を押します。",
        ],
        tip: "最初のテストは 1K・1 枚で構図と雰囲気を確かめるのが最も効率的です。",
        toolSlug: "image",
        toolName: "Image Generator",
        studioPath: "/studio/image",
        studioLabel: "Image Generator",
      },
      {
        number: 2,
        id: "image-refine-save",
        shortTitle: "仕上げ・保存",
        title: "ステップ 2. 画像を仕上げて Asset Library に保存する",
        intro: "気に入った画像ができたら画質や表情を整え、次の工程で再利用できるよう保存しておきます。",
        actions: [
          "解像度を上げたいときは Upscaler で Topaz または Xconda モデルを選び、2X / 4X に拡大します。",
          "表情・衣装・カメラアングルだけ微調整したいときは Face Swap、Expression、Cloth Swap、Auto Angle を活用します。",
          "うまくできた人物や背景は、わかりやすい名前を付けて Asset Library に保存しておきます。",
        ],
        tip: "人物 1 枚と背景 1 枚を Asset Library に保存しておくだけで、後の動画カットのブレを大きく防げます。",
        toolSlug: "upscale",
        toolName: "Upscaler",
        guideDocSlug: "asset-library",
        guideDocName: "Asset Library ガイド",
        studioPath: "/studio/upscale",
        studioLabel: "Upscaler",
      },
      {
        number: 3,
        id: "first-video",
        shortTitle: "初動画",
        title: "ステップ 3. 作った画像から最初の動画クリップを作る",
        intro: "保存した画像を参照素材として読み込み、Video Generator で動きを付けてみましょう。",
        actions: [
          "上部メニューの Video（または左サイドバー 2 番目のフィルムアイコン）から Video Generator を開き、Seedance 2.5 などのモデルを選びます。",
          "Input Assets（Reference）に画像を追加し、プロンプト内で @Image タグと一緒に動きやカメラワークを指示します。",
          "比率・長さ・解像度を設定し、最初は Draft モードで動きを軽く確認したあと、クレジット確認ポップアップで OK を押します。",
        ],
        tip: "生成エラーで消費されたクレジットは自動で復旧されるため、安心して試せます。",
        toolSlug: "video",
        toolName: "Video Generator",
        studioPath: "/studio/video",
        studioLabel: "Video Generator",
      },
      {
        number: 4,
        id: "storyboard-consistency",
        shortTitle: "絵コンテ",
        title: "ステップ 4. 複数カットを自然につなぐ（Turn・FlexBoard）",
        intro: "複数カットで 1 本の映像を作るときは、空間と構図を先に決める Xconda のワークフローが役立ちます。",
        actions: [
          "Turn で写真 1〜4 枚（またはテキスト）から 360° 空間を作り、必要なアングルを Freeze Frame で保存して背景を固定します。",
          "FlexBoard にシナリオを入れて 3×3（9 カット）の絵コンテを作り、気になるカットだけ個別再生成（Regenerate）で直します。",
          "確定したカットを Video Generator に渡すか、複雑な動きは Blocking Board で先に立ち位置とカメラ動線を確認します。",
        ],
        tip: "動画を何度も作り直すより、FlexBoard の画像段階で整えておくほうがクレジットを大幅に節約できます。",
        toolSlug: "flexboard",
        toolName: "FlexBoard",
        secondaryToolSlug: "turn",
        secondaryToolName: "Turn",
        studioPath: "/studio/flexboard-v2",
        studioLabel: "FlexBoard",
      },
      {
        number: 5,
        id: "next-steps",
        shortTitle: "実践ヒント",
        title: "ステップ 5. クレジット節約チェックリスト＆次のガイド",
        intro: "画像生成 → 仕上げ・保存 → 最初の動画 → 複数カット構成まで、基本の流れはばっちりです！",
        actions: [
          "テストは軽く、本番だけ高画質：画像は 1K・1 枚、動画は Draft モードで先に確認しましょう。",
          "Asset Library を育てる：キャラクター・背景・Turn セットを貯めておくと次回制作がぐっと速くなります。",
          "さらに詳しい手順は、下の「ウェブサイト使用説明書」や「AI ウェブドラマ入門ガイド」もご覧ください。",
        ],
        tip: "わからないことがあればそのままチャットでご質問ください。海外サポート窓口は product@cubeberry.ai です。",
        guideDocSlug: "website-manual",
        guideDocName: "ウェブサイト使用説明書",
        secondaryGuideDocSlug: "web-drama-beginners",
        secondaryGuideDocName: "AI ウェブドラマ入門ガイド",
        studioPath: "/studio/image",
        studioLabel: "Image Generator から始める",
      },
    ],
  },

  "zh-CN": {
    ui: {
      chip: "新手指南 · 从图片生成开始",
      headerBtn: "新手指南",
      badge: "分步新手指南",
      stepLabel: (n, total) => `第 ${n} / ${total} 步`,
      tipLabel: "新手提示",
      prev: "上一步",
      next: (shortTitle) => `下一步 · ${shortTitle}`,
      restart: "从第 1 步重新查看",
      openToolGuide: (name) => `${name} 详细指南`,
      openDocGuide: (name) => `打开 ${name}`,
      tryStudio: (name) => `前往 ${name}`,
      stepNavAria: "新手指南步骤切换",
      userPrompt: (stepNum, shortTitle) =>
        stepNum === 1
          ? "分步新手指南（从图片生成开始）"
          : `第 ${stepNum} 步：${shortTitle}`,
      followUpTitle: "接下来常见的问题",
      followUps: [
        "积分包多少钱?",
        "怎么申请退款",
        "如何联系客服?",
      ],
    },
    steps: [
      {
        number: 1,
        id: "image-create",
        shortTitle: "生成首图",
        title: "第 1 步：用 Image Generator 生成第一张图",
        intro: "先从单张图片起步，比直接生成视频更省点数，也更容易先锁定理想的人物与画面风格。",
        actions: [
          "登录 Xconda 工作室后，点击左侧竖排菜单最上方第 1 个图标打开 Image Generator。",
          "新手推荐先用稳定通用的 Nano Banana 2 模型（需要更高细节可选 Nano Banana Pro，柔和电影质感可选 Seedream 5.0 Lite）。",
          "在 Prompt 栏用英文描述人物、场景和光线，先选 1K 分辨率与 1 张，确认按钮上的点数消耗后点击 Generate。",
        ],
        tip: "首次尝试建议用 1K 分辨率、每次 1 张快速试出满意的画风，最省点数。",
        toolSlug: "image",
        toolName: "Image Generator",
        studioPath: "/studio/image",
        studioLabel: "Image Generator",
      },
      {
        number: 2,
        id: "image-refine-save",
        shortTitle: "优化并保存",
        title: "第 2 步：优化图片并保存到 Asset Library",
        intro: "得到满意的首图后，先做画质或细节微调，再存进素材库方便后续反复调用。",
        actions: [
          "需要更高清晰度时，在 Upscaler 中选择 Topaz 或 Xconda 模型进行 2X / 4X 放大。",
          "想只调整表情、服装或镜头角度而不重画，可使用 Face Swap、Expression、Cloth Swap 或 Auto Angle。",
          "把满意的角色和背景图命名后保存到 Asset Library，方便在各个工具中直接调用。",
        ],
        tip: "只要在 Asset Library 中存好 1 张清晰角色图 + 1 张背景图，就能显著减少后续视频跳戏问题。",
        toolSlug: "upscale",
        toolName: "Upscaler",
        guideDocSlug: "asset-library",
        guideDocName: "Asset Library 指南",
        studioPath: "/studio/upscale",
        studioLabel: "Upscaler",
      },
      {
        number: 3,
        id: "first-video",
        shortTitle: "首个视频",
        title: "第 3 步：用图片生成第一个视频片段",
        intro: "将刚才保存好的图片作为参考输入 Video Generator，让静态画面动起来。",
        actions: [
          "点击顶部菜单 Video（或左侧栏第 2 个胶片图标）进入 Video Generator，选择 Seedance 2.5 等视频模型。",
          "在 Input Assets（Reference）中添加刚保存的图片，并在提示词里用 @Image 标签搭配动作与运镜描述。",
          "设置比例、时长与分辨率，初次测试可先开启 Draft 模式预览动态，在弹窗确认点数后点击 Generate。",
        ],
        tip: "因生成失败或服务故障扣除的点数会自动恢复，可以放心测试。",
        toolSlug: "video",
        toolName: "Video Generator",
        studioPath: "/studio/video",
        studioLabel: "Video Generator",
      },
      {
        number: 4,
        id: "storyboard-consistency",
        shortTitle: "分镜连贯",
        title: "第 4 步：串联多镜头保持一致（Turn · FlexBoard）",
        intro: "想把单个片段扩展为完整多镜头短片时，按 Xconda 的核心流程「先导演规划，再生成」效果最好。",
        actions: [
          "用 Turn 上传 1~4 张照片（或文字描述）建立 360° 虚拟空间，并用 Freeze Frame 保存不同角度锁定背景。",
          "在 FlexBoard 中输入剧本生成 3×3（9 格）分镜，仅对不满意的单格点击 Regenerate 局部重绘。",
          "把定稿分镜送入 Video Generator 生成视频；复杂走位也可先在 Blocking Board 中预演人物与机位。",
        ],
        tip: "在 FlexBoard 图片阶段把单格改好，比反复重跑整段视频省得多。",
        toolSlug: "flexboard",
        toolName: "FlexBoard",
        secondaryToolSlug: "turn",
        secondaryToolName: "Turn",
        studioPath: "/studio/flexboard-v2",
        studioLabel: "FlexBoard",
      },
      {
        number: 5,
        id: "next-steps",
        shortTitle: "实用贴士",
        title: "第 5 步：省点数清单与进阶指南",
        intro: "你已经掌握完整的新手路径：首图生成 → 优化保存 → 首个视频 → 多镜头分镜！",
        actions: [
          "先轻测、再精出：用 1K 图片和 Draft 视频模式先验证构图与动态，确认后再出高清成片。",
          "复用 Asset Library：持续沉淀角色设定、背景与 Turn 空间，后续每个项目都会更快。",
          "想看完整图文教程，可直接打开下方的「网站使用手册」或「AI 短剧新手指南」。",
        ],
        tip: "使用过程中有任何疑问都可以在这里直接提问；国际客服邮箱为 product@cubeberry.ai。",
        guideDocSlug: "website-manual",
        guideDocName: "网站使用手册",
        secondaryGuideDocSlug: "web-drama-beginners",
        secondaryGuideDocName: "AI 短剧新手指南",
        studioPath: "/studio/image",
        studioLabel: "从 Image Generator 开始",
      },
    ],
  },
};

/** @param {string | undefined | null} target */
export function getBeginnerGuide(target) {
  return GUIDE_DATA[beginnerGuideLocale(target)];
}

/**
 * 사용자가 "2단계", "step 3", "ステップ4", "第5步" 처럼 특정 단계를 명시했는지 읽습니다.
 * 없으면 0(1단계)을 반환합니다.
 * @param {string} query
 */
function parseRequestedStepIndex(query) {
  const m =
    query.match(/(?:step|단계|ステップ)\s*([1-5])/i) ||
    query.match(/([1-5])\s*(?:단계|번째\s*단계)/) ||
    query.match(/第\s*([1-5])\s*步/);
  if (!m) return 0;
  return Math.max(0, Math.min(BEGINNER_STEP_COUNT - 1, Number(m[1]) - 1));
}

/**
 * 특정 Q&A 질문(요금·환불·무료 크레딧·특정 툴 베타·사업자 정보 등)을 초보자 가이드가
 * 가로채지 않도록 제외 패턴을 둡니다.
 */
const SPECIFIC_QNA_GUARD =
  /가격|요금|크레딧|환불|해지|구독|결제|무료\s*베타|웰컴|미성년|연예인|전화번호|이메일|사업자|프롬프트\s*언어|price|pricing|cost|credit|refund|cancel|subscription|billing|welcome\s+credit|free\s+trial|try\s+it\s+for\s+free|beta|contact|email|phone|返金|クレジット|価格|無料|退款|积分|价格|免费/i;

const BEGINNER_PATTERNS = [
  // Korean
  /초보(?:자)?\s*(?:단계별\s*)?(?:가이드|입문|튜토리얼|안내|사용법)/,
  /단계별\s*(?:초보(?:자)?\s*)?(?:가이드|안내|튜토리얼)/,
  /입문\s*가이드|시작\s*가이드|온보딩\s*가이드/,
  /(?:처음|초보)(?:인데|이라|이라서|이신|으로|부터|인\s*사람).*(?:시작|어떻게|뭐부터|뭘부터|가이드|따라)/,
  /(?:어떻게|어디서부터|뭐부터|뭘부터)\s*시작(?:하|해|할)/,
  /이미지\s*생성부터\s*시작|이미지부터\s*시작/,
  /^초보자?$/,
  // English
  /\bbeginners?\s*(?:step[\s-]*by[\s-]*step\s*)?(?:guide|tutorial|walkthrough|onboarding)\b/i,
  /\bstep[\s-]*by[\s-]*step\s*(?:beginner\s*)?(?:guide|tutorial|walkthrough)\b/i,
  /\bgetting\s+started(?:\s+guide)?\b/i,
  /\b(?:how|where)\s+(?:do|should|can)\s+i\s+(?:get\s+)?start(?:ed)?\b/i,
  /\b(?:i\s*am|i['’]m)\s+new\s+(?:to\s+xconda|here)\b/i,
  /\bfirst[\s-]*time\s+(?:user|guide|using)\b/i,
  /\bstart\s+(?:with|from)\s+(?:image\s+generation|images?|making\s+an?\s+image)\b/i,
  /\bfirst\s+image\s+generation\b/i,
  // Japanese
  /初心者(?:向け)?(?:ステップ別)?(?:ガイド|入門|チュートリアル|使い方)/,
  /ステップ(?:別)?ガイド|始め方ガイド/,
  /(?:初めて|初心者).*(?:始め|使い方|どこから|ガイド)/,
  /どこから始め|始め方を教えて|画像生成から始め/,
  // Simplified Chinese
  /(?:新手|初学者|入门|分步)(?:引导|指南|教程|攻略)/,
  /(?:怎么|如何|从哪里|从哪儿)开始/,
  /第一次用|刚接触.*(?:怎么|如何)|从图片生成开始|从生成图片开始/,
];

/**
 * 사용자의 질문이 "초보자 단계별 가이드" 요청인지 판별합니다.
 * @param {string} query
 * @returns {{ matched: boolean, stepIndex: number }}
 */
export function matchBeginnerGuideIntent(query) {
  const q = String(query ?? "").trim();
  if (!q) return { matched: false, stepIndex: 0 };

  // 명시적 가이드 키워드("초보자 가이드", "beginner guide" 등)는 다른 단어가 섞여도 우선 진입
  const explicitGuide =
    /초보(?:자)?\s*(?:단계별\s*)?가이드|단계별\s*초보(?:자)?\s*가이드|이미지\s*생성부터\s*시작|\bbeginners?\s*(?:step[\s-]*by[\s-]*step\s*)?guide\b|\bstep[\s-]*by[\s-]*step\s+beginner\s+guide\b|初心者(?:ステップ別)?ガイド|新手指南|分步新手指南/i;
  if (explicitGuide.test(q)) {
    return { matched: true, stepIndex: parseRequestedStepIndex(q) };
  }

  // 특정 툴 Q&A("초보자가 쓰기 쉬운 툴은?", "블로킹 보드 시작")나 결제·크레딧 질문은 일반 검색으로 보냄
  if (SPECIFIC_QNA_GUARD.test(q)) return { matched: false, stepIndex: 0 };
  // 제작 상담 질문("2분짜리 드라마 예고편 만들고 싶은데 어떻게 시작하면 좋을까요?")은
  // 초보자 가이드 카드가 아니라 상담형 AI 답변으로 보냅니다 (2026-12-12 검수 P-01:
  // "어떻게 시작" 패턴에 걸려 영어 가이드 카드만 떴습니다).
  if (
    /예고편|드라마|영화|숏폼|뮤직비디오|광고\s*영상|\d+\s*분(?:짜리)?|컷\s*(?:으로|을|수|나눠)|몇\s*컷|예산|캐릭터\s*일관성|얼굴\s*(?:이|을)?\s*(?:바뀌|유지)|상담|trailer|drama|how\s+many\s+shots|shots?\s+(?:do\s+you\s+)?recommend|character\s+consistency|budget/i.test(
      q,
    )
  ) {
    return { matched: false, stepIndex: 0 };
  }
  if (/쓰기\s*쉬운\s*툴|블로킹\s*보드|blocking\s*board/i.test(q)) return { matched: false, stepIndex: 0 };

  for (const re of BEGINNER_PATTERNS) {
    if (re.test(q)) {
      return { matched: true, stepIndex: parseRequestedStepIndex(q) };
    }
  }
  return { matched: false, stepIndex: 0 };
}
