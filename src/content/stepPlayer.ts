/**
 * 단계별 움직이는 화면. 동영상 파일 없이 실제 화면 그림 위에 확대, 마우스, 표시를 그립니다.
 * gif처럼 저절로 반복합니다. 화면, 멈추기 버튼, 스페이스바로 멈추고 이어 보며, 아래 바를 누르거나 끌면 그 장면으로 갑니다.
 */
import type { StepGuide, GuideStep } from "./stepGuides";

interface Screen { b?: string; x?: number; y?: number; p: [number, number, string][] }
interface SceneState {
  a: string; b?: string; c: number[]; d: number[]; o: number; r?: number[][]; z?: number[][];
  g?: [number, string, number]; k?: number[]; m?: number[];
}
/** s = 화면과 확대 위치를 적은 방식, f = 바뀐 조각을 순서대로 덧그리는 방식 */
interface Clip { n: number; w?: number; h?: number; s?: [number, SceneState][]; f?: [number, number, number, string, number?][] }
interface Pack { needs?: string[]; screens?: Record<string, Screen>; clips?: Record<string, Clip> }
export type LoadPack = (name: string) => Promise<Pack>;
type Box = HTMLDivElement & { restart?: () => void; toggle?: () => void; paused?: boolean };

const TEXT = {
  ko: { again: "↺ 처음부터", play: "▶ 이어 보기", pause: "❚❚ 멈추기", fail: "화면을 불러오지 못했어요. 눌러서 다시 시도해 주세요.", screen: "화면", bar: "화면 위치" },
  en: { again: "↺ Start over", play: "▶ Play", pause: "❚❚ Pause", fail: "The screen didn't load. Click to try again.", screen: "screen", bar: "screen position" },
  ja: { again: "↺ 最初から", play: "▶ 再生", pause: "❚❚ 止める", fail: "画面を読み込めませんでした。押してもう一度お試しください。", screen: "の画面", bar: "の再生位置" },
  zh: { again: "↺ 从头播放", play: "▶ 继续", pause: "❚❚ 暂停", fail: "画面没有加载出来。请点击重试。", screen: "画面", bar: "播放位置" },
};

const FRAME_MS = 80;
const SCREEN_W = 1919;
const SCREEN_H = 906;

/** 그림 하나를 풉니다. <img>는 다 쓴 뒤에도 메모리가 남아서, close()로 바로 비울 수 있는 ImageBitmap을 씁니다. */
function unpack(data: string): Promise<ImageBitmap> {
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return createImageBitmap(new Blob([bytes], { type: "image/webp" }));
}
/** 그림 여러 장. close를 부르면 아직 푸는 중인 그림까지 비웁니다. */
function unpackAll(data: string[]) {
  const list: ImageBitmap[] = [];
  let closed = false;
  const ready = Promise.all(data.map(async (q, i) => {
    const im = await unpack(q);
    if (closed) im.close();
    else list[i] = im;
  }));
  ready.catch(() => {});
  return { list, ready, close: () => { closed = true; list.forEach((im) => im.close()); } };
}
interface Painter { paint: (k: number) => void; close: () => void }

function createScreens(accent: string) {
  const screens: Record<string, Screen> = {};
  /** 풀어 둔 그림. users = 지금 이 그림을 쓰는 화면 수 */
  const pics = new Map<string, { list: ImageBitmap[]; close: () => void; ready: Promise<unknown>; users: number }>();
  const cache = new Map<string, HTMLCanvasElement>();

  function hold(name: string): Promise<unknown> {
    let hit = pics.get(name);
    if (!hit) {
      const { b, p } = screens[name];
      const own = unpackAll(p.map((q) => q[2]));
      const ready: Promise<unknown> = b ? Promise.all([own.ready, hold(b)]) : own.ready;
      ready.catch(() => {});
      hit = { ...own, ready, users: 0 };
      pics.set(name, hit);
    }
    hit.users++;
    return hit.ready;
  }
  function release(name: string) {
    const hit = pics.get(name);
    if (!hit || --hit.users > 0) return;
    hit.close();
    pics.delete(name);
    const cv = cache.get(name);
    if (cv) cv.width = 0;
    cache.delete(name);
    const { b } = screens[name];
    if (b) release(b);
  }
  function get(name: string): HTMLCanvasElement {
    const old = cache.get(name);
    if (old) {
      cache.delete(name);
      cache.set(name, old);
      return old;
    }
    const s = screens[name];
    const { list } = pics.get(name)!;
    const cv = document.createElement("canvas");
    cv.width = s.x === undefined ? SCREEN_W : list[0].width;
    cv.height = s.x === undefined ? SCREEN_H : list[0].height;
    const ctx = cv.getContext("2d")!;
    if (s.b) ctx.drawImage(get(s.b), 0, 0);
    s.p.forEach((q, i) => ctx.drawImage(list[i], q[0], q[1]));
    cache.set(name, cv);
    if (cache.size > 14) {
      const first = cache.keys().next().value as string;
      cache.get(first)!.width = 0;
      cache.delete(first);
    }
    return cv;
  }
  function draw(ctx: CanvasRenderingContext2D, st: SceneState) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgb(15, 15, 15)";
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = "high";
    const put = (name: string, c: number[]) => {
      const src = get(name);
      const z = W / c[2];
      ctx.drawImage(src, -c[0] * z, -c[1] * z, SCREEN_W * z, SCREEN_H * z);
    };
    const k = W / st.c[2];
    const X = (x: number) => (x - st.c[0]) * k;
    const Y = (y: number) => (y - st.c[1]) * k;
    put(st.a, st.c);
    if (st.r && st.b) {
      ctx.save();
      ctx.beginPath();
      st.r.forEach((q) => ctx.rect(X(q[0]), Y(q[1]), (q[2] - q[0]) * k, (q[3] - q[1]) * k));
      ctx.clip();
      put(st.b, st.c);
      ctx.restore();
    } else if (st.b) {
      ctx.globalAlpha = st.o;
      put(st.b, st.d);
      ctx.globalAlpha = 1;
    }
    (st.z || []).forEach((q) => {
      ctx.fillStyle = `rgb(${q[3]}, ${q[3]}, ${q[3]})`;
      ctx.beginPath();
      ctx.arc(X(q[0]), Y(q[1]), q[2] * k, 0, 7);
      ctx.fill();
    });
    if (st.g && st.g[0] > 0) {
      ctx.globalAlpha = 0.46 * st.g[0];
      ctx.fillStyle = "rgb(13, 13, 13)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = Math.min(1, st.g[0]);
      const s = screens[st.g[1]];
      const dlg = get(st.g[1]);
      ctx.drawImage(dlg, X(s.x!), Y(s.y! + st.g[2]), dlg.width * k, dlg.height * k);
      ctx.globalAlpha = 1;
    }
    if (st.k) {
      const lim = (v: number, m: number) => Math.max(5, Math.min(m - 5, v));
      const x0 = lim(X(st.k[0]), W);
      const y0 = lim(Y(st.k[1]), H);
      ctx.globalAlpha = st.k[4];
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(x0, y0, lim(X(st.k[2]), W) - x0, lim(Y(st.k[3]), H) - y0);
      ctx.globalAlpha = 1;
    }
    if (st.m) {
      const u = W / 720;
      const mx = st.m[0] * u;
      const my = st.m[1] * u;
      if (st.m[2] > 0) {
        ctx.globalAlpha = 1 - st.m[2];
        ctx.strokeStyle = accent;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(mx, my, 16 + 52 * st.m[2], 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const z = u * (1.25 - 0.12 * st.m[3]);
      ctx.beginPath();
      [[0, 0], [0, 19], [4.6, 15], [7.8, 22], [11, 20.6], [7.9, 13.9], [14, 13.6]].forEach((p) => ctx.lineTo(mx + p[0] * z, my + p[1] * z));
      ctx.closePath();
      ctx.fillStyle = "rgb(255, 255, 255)";
      ctx.fill();
      ctx.strokeStyle = "rgb(20, 20, 20)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  return {
    add: (more: Record<string, Screen> = {}) => Object.assign(screens, more),
    hold: (names: string[]) => Promise.all(names.map(hold)),
    release: (names: string[]) => names.forEach(release),
    draw,
    clear() {
      cache.forEach((cv) => { cv.width = 0; });
      cache.clear();
      pics.forEach((q) => q.close());
      pics.clear();
    },
  };
}

/** 묶음끼리 화면 이름이 같아도 그림이 섞이지 않게, 화면 이름 앞에 묶음 이름을 붙입니다. */
export function scopePack(name: string, data: Pack, needs: Map<string, string>[]) {
  const names = new Map<string, string>(needs.flatMap((q) => [...q]));
  const entries = Object.entries(data.screens ?? {});
  entries.forEach(([k]) => names.set(k, `${name}/${k}`));
  const real = (k: string) => names.get(k) ?? k;
  const screens = Object.fromEntries(entries.map(([k, q]) => [real(k), q.b ? { ...q, b: real(q.b) } : q]));
  const state = (q: SceneState): SceneState => ({
    ...q, a: real(q.a), ...(q.b && { b: real(q.b) }), ...(q.g && { g: [q.g[0], real(q.g[1]), q.g[2]] as SceneState["g"] }),
  });
  const clips = Object.fromEntries(Object.entries(data.clips ?? {}).map(([k, c]) => (
    [k, c.s ? { ...c, s: c.s.map(([len, q]): [number, SceneState] => [len, state(q)]) } : c]
  )));
  return { names, screens, clips };
}

/** 클립 하나를 k번째 장면으로 그려 주는 함수를 만듭니다. */
async function createPainter(c: Clip, ctx: CanvasRenderingContext2D, screens: ReturnType<typeof createScreens>): Promise<Painter> {
  if (c.s) {
    const states: SceneState[] = [];
    c.s.forEach(([len, st]) => { for (let i = 0; i < len; i++) states.push(st); });
    const names = [...new Set(states.flatMap((q) => [q.a, q.b, q.g?.[1]]).filter((v): v is string => !!v))];
    const close = () => screens.release(names);
    try { await screens.hold(names); } catch (e) { close(); throw e; }
    let last: SceneState | null = null;
    return {
      close,
      paint(k) {
        if (states[k] === last) return;
        last = states[k];
        screens.draw(ctx, last);
      },
    };
  }
  const f = c.f ?? [];
  const { list, ready, close } = unpackAll(f.map((q) => q[3]));
  try { await ready; } catch (e) { close(); throw e; }
  let drawn = -1;
  return {
    close,
    paint(k) {
      let at = 0;
      while (at + 1 < f.length && f[at + 1][0] <= k) at++;
      if (at === drawn) return;
      let from = at < drawn || drawn < 0 ? 0 : drawn + 1;
      for (let i = at; i >= from; i--) if (f[i][4]) { from = i; break; }
      for (let i = from; i <= at; i++) ctx.drawImage(list[i], f[i][1], f[i][2]);
      drawn = at;
    },
  };
}

function createPlayer(step: GuideStep, seen: () => boolean, onPause: (paused: boolean) => void, text: (typeof TEXT)["ko"]) {
  const box: Box = document.createElement("div");
  box.className = "step-play";
  const cv = document.createElement("canvas");
  cv.width = 1440;
  cv.height = 810;
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", `${step.title} ${text.screen}`);
  const bar = document.createElement("input");
  bar.type = "range";
  bar.min = "0";
  bar.max = "1";
  bar.step = "1";
  bar.value = "0";
  bar.setAttribute("aria-label", `${step.title} ${text.bar}`);
  box.append(cv, bar);

  let paint: ((k: number) => void) | null = null;
  let n = 2;
  let frame = 0;
  let last = 0;
  let dragging = false;
  let timer = 0;
  const show = (k: number) => {
    if (!paint) return;
    frame = k;
    paint(k);
    if (!dragging) bar.value = String(k);
    bar.style.setProperty("--p", `${(k / (n - 1)) * 100}%`);
  };
  const tick = (now: number) => {
    timer = requestAnimationFrame(tick);
    if (!paint || dragging || box.paused) return;
    const steps = Math.floor((now - last) / FRAME_MS);
    if (steps <= 0) return;
    last = steps > 5 ? now : last + steps * FRAME_MS;
    if (seen()) show((frame + Math.min(steps, 5)) % n);
  };
  const setPaused = (paused: boolean) => {
    box.paused = paused;
    last = performance.now();
    onPause(paused);
  };
  box.restart = () => { setPaused(false); show(0); };
  box.toggle = () => setPaused(!box.paused);
  cv.addEventListener("click", box.toggle);
  bar.addEventListener("pointerdown", () => { dragging = true; });
  bar.addEventListener("input", () => show(Number(bar.value)));
  const drop = () => { dragging = false; last = performance.now(); };
  ["pointerup", "pointercancel", "change"].forEach((e) => bar.addEventListener(e, drop));

  return {
    box, cv,
    start(clip: Clip, painter: Painter["paint"]) {
      const { w = cv.width, h = cv.height } = clip;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      n = clip.n;
      bar.max = String(n - 1);
      paint = painter;
      last = performance.now();
      show(Math.min(frame, n - 1)); // 멈춰 두고 다녀온 화면은 보던 장면 그대로
      cancelAnimationFrame(timer);
      timer = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(timer);
      paint = null;
    },
  };
}

const el = (tag: string, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** 글 창 안(host)에 단계 목록을 그립니다. 돌려준 함수를 부르면 멈추고 정리합니다. */
export function mountStepGuide(host: HTMLElement, guide: StepGuide, loadPack: LoadPack): () => void {
  const text = TEXT[guide.lang ?? "ko"];
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--color-hub-accent").trim() || "gold";
  const screens = createScreens(accent);
  const packs = new Map<string, Promise<Pack>>();
  const names = new Map<string, Map<string, string>>();
  const pack = (name: string): Promise<Pack> => {
    let p = packs.get(name);
    if (!p) {
      p = loadPack(name).then(async (data) => {
        await Promise.all((data.needs ?? []).map(pack));
        const scoped = scopePack(name, data, (data.needs ?? []).map((q) => names.get(q)!));
        names.set(name, scoped.names);
        screens.add(scoped.screens);
        return { ...data, clips: scoped.clips };
      });
      p.catch(() => packs.delete(name));
      packs.set(name, p);
    }
    return p;
  };

  /** 지금 보고 있는 화면. 스페이스바가 이 화면을 멈춥니다. */
  let current: Box | null = null;
  const area = (host.closest("[data-guide-scroll]") ?? host.closest(".overflow-y-auto") ?? document.scrollingElement) as HTMLElement;
  const list = el("ol", "step-guide");
  const parts: HTMLElement[] = [];
  const items = guide.steps.map((step) => {
    if (step.part) {
      const part = el("li", "step-guide-part");
      part.append(el("h2", "step-guide-part-title", step.part));
      if (step.partDesc) part.append(el("p", "step-guide-part-desc", step.partDesc));
      list.append(part);
      parts.push(part);
    }
    const li = el("li", "step-guide-item");
    const head = el("div", "step-guide-head");
    head.append(el("span", "step-guide-num", step.num), el("h3", "step-guide-title", step.title));
    const where = el("div", "step-guide-where");
    const again = el("button", "step-guide-again", text.again) as HTMLButtonElement;
    again.type = "button";
    const pause = el("button", "step-guide-again") as HTMLButtonElement;
    pause.type = "button";
    const label = (paused: boolean) => { pause.textContent = paused ? text.play : text.pause; };
    label(false);
    const buttons = el("span", "step-guide-buttons");
    buttons.append(pause, again);
    where.append(el("span", "", `📍 ${step.where}`), buttons);
    const player = createPlayer(step, () => {
      const r = player.box.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }, (paused) => { label(paused); current = player.box; }, text);
    pause.addEventListener("click", () => player.box.toggle?.());
    again.addEventListener("click", () => player.box.restart?.());
    li.append(head, el("p", "step-guide-desc", step.desc), where, player.box);
    list.append(li);
    /** turn = 열고 닫은 횟수. 그림을 푸는 사이에 지나간 화면을 가려냅니다. */
    return { step, player, turn: 0, painter: null as Painter | null };
  });
  current = items[0]?.player.box ?? null;
  // 구간이 있는 긴 글은 맨 위에 차례를 둡니다. 누르면 그 구간으로 갑니다.
  const toc = el("div", "step-guide-toc");
  parts.forEach((part) => {
    const go = el("button", "step-guide-again", part.firstElementChild?.textContent ?? "") as HTMLButtonElement;
    go.type = "button";
    go.addEventListener("click", () => area.scrollTo({ top: area.scrollTop + part.getBoundingClientRect().top - area.getBoundingClientRect().top - 16, behavior: "smooth" }));
    toc.append(go);
  });
  host.replaceChildren(...(items.length ? [...(parts.length > 1 ? [toc] : []), list] : []));

  const open = async (item: (typeof items)[number]) => {
    const { step, player } = item;
    const turn = ++item.turn;
    player.box.querySelector(".step-play-fail")?.remove();
    try {
      const clip = (await pack(step.pack)).clips?.[step.clip];
      if (!clip) throw new Error(`clip not found: ${step.clip}`);
      if (turn !== item.turn) return;
      const painter = await createPainter(clip, player.cv.getContext("2d")!, screens);
      if (turn !== item.turn) { painter.close(); return; }
      item.painter = painter;
      player.start(clip, painter.paint);
    } catch {
      if (turn !== item.turn) return;
      const fail = el("button", "step-play-fail", text.fail) as HTMLButtonElement;
      fail.type = "button";
      fail.addEventListener("click", () => void open(item));
      player.box.append(fail);
    }
  };
  const close = (item: (typeof items)[number]) => {
    item.turn++;
    item.player.stop();
    item.painter?.close();
    item.painter = null;
  };
  // 가까이 왔을 때만 화면을 받고, 멀어지면 풀어 둔 그림을 비웁니다. 마지막 장면은 화면에 그대로 남습니다.
  const near = new IntersectionObserver((hits) => hits.forEach((h) => {
    const item = items.find((i) => i.player.box === h.target);
    if (!item) return;
    if (!h.isIntersecting) close(item);
    else if (!item.painter) void open(item);
  }), { root: area === document.scrollingElement ? null : area, rootMargin: "900px 0px" });
  items.forEach((i) => near.observe(i.player.box));

  // 가운데에 가장 가까운 화면이 바뀔 때마다 처음부터 재생합니다.
  const pick = () => {
    const r = area.getBoundingClientRect();
    const mid = r.top + area.clientHeight / 2;
    const gap = (b: Box) => { const q = b.getBoundingClientRect(); return Math.abs(q.top + q.height / 2 - mid); };
    const next = items.map((i) => i.player.box).reduce((a, b) => (gap(b) < gap(a) ? b : a));
    if (next === current) return;
    current = next;
    if (!next.paused) next.restart?.(); // 멈춰 둔 화면은 그대로 둡니다
  };
  if (items.length) area.addEventListener("scroll", pick, { passive: true });

  // 스페이스바: 가운데에 있는 화면을 멈추고 이어 봅니다. 글을 쓰는 중이거나 Tab으로 버튼을 고른 상태면 원래 동작을 둡니다.
  let tabbed = false;
  const onPointer = () => { tabbed = false; };
  const isPauseKey = (e: KeyboardEvent) => {
    const at = e.target instanceof HTMLElement ? e.target : null;
    if (e.code !== "Space" || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (at?.isContentEditable || at?.matches("textarea, select, input:not([type=range])")) return false;
    return !(tabbed && at?.matches("a, button"));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Tab") tabbed = true;
    if (!items.length || !isPauseKey(e)) return;
    e.preventDefault();
    if (e.type !== "keydown" || e.repeat) return;
    current?.toggle?.();
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  window.addEventListener("pointerdown", onPointer, true);

  return () => {
    near.disconnect();
    area.removeEventListener("scroll", pick);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("keyup", onKey, true);
    window.removeEventListener("pointerdown", onPointer, true);
    items.forEach((i) => { close(i); i.player.cv.width = 0; });
    screens.clear();
    packs.clear();
    host.replaceChildren();
  };
}
