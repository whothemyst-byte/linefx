import "./style.css";
import { compile, compileProject, type CompiledLineFX } from "./compiler-api.js";
import type { InputSnapshot } from "./runtime/canvas-types.js";
import { isDiagnosticCode, LineFXError, type Diagnostic } from "./compiler-core/errors.js";
import {
  createStorageFailureNotifier,
  loadAutosave,
  readHashSource,
  saveAutosave,
  shareUrl,
} from "./playground-helpers.js";
import orbit from "../examples/01-coral-orbit.lfx?raw";
import rectangles from "../examples/02-stacked-rectangles.lfx?raw";
import lines from "../examples/03-crossing-lines.lfx?raw";
import flower from "../examples/04-polygon-flower.lfx?raw";
import titleCard from "../examples/05-centered-title.lfx?raw";
import dots from "../examples/06-repeated-dots.lfx?raw";
import grid from "../examples/07-numbered-grid.lfx?raw";
import conditional from "../examples/08-conditional-color.lfx?raw";
import functionExample from "../examples/09-reusable-function.lfx?raw";
import random from "../examples/10-seeded-variation.lfx?raw";
import listPalette from "../examples/11-palette-list.lfx?raw";
import cardRecord from "../examples/12-card-record.lfx?raw";
import componentExample from "../examples/13-components.lfx?raw";
import moduleExample from "../examples/14-modules.lfx?raw";
import timeFrameExample from "../examples/15-time-frame.lfx?raw";
import inputExample from "../examples/16-input.lfx?raw";
import gradientExample from "../examples/17-gradients.lfx?raw";
import imageExample from "../examples/18-images.lfx?raw";
import pathExample from "../examples/19-paths.lfx?raw";
import stdlibExample from "../examples/20-stdlib.lfx?raw";
import sunrise from "../examples/21-sunrise.lfx?raw";
import ripple from "../examples/22-ripple.lfx?raw";
import orbitMouse from "../examples/23-mouse-orbit.lfx?raw";
import keyboardColor from "../examples/24-keyboard-color.lfx?raw";
import recordPalette from "../examples/25-record-palette.lfx?raw";
import componentBadge from "../examples/26-component-badge.lfx?raw";
import listGrid from "../examples/27-list-grid.lfx?raw";
import frameClock from "../examples/28-frame-clock.lfx?raw";
import pathWave from "../examples/29-path-wave.lfx?raw";
import colorMix from "../examples/30-color-mix.lfx?raw";
import poster from "../examples/31-poster.lfx?raw";
import animatedPoster from "../examples/32-animated-poster.lfx?raw";
import transparentOverlay from "../examples/33-transparent-overlay.lfx?raw";
import posterDataUrl from "../assets/poster.webp?inline";
import brandModule from "../examples/brand.lfx?raw";

const examples = [
  { title: "Coral orbit", tag: "ANIMATION", source: orbit },
  { title: "Stacked rectangles", tag: "SHAPES", source: rectangles },
  { title: "Crossing lines", tag: "SHAPES", source: lines },
  { title: "Polygon flower", tag: "SHAPES", source: flower },
  { title: "Centered title", tag: "TYPE", source: titleCard },
  { title: "Repeated dots", tag: "LOOPS", source: dots },
  { title: "Numbered grid", tag: "LOOPS", source: grid },
  { title: "Conditional color", tag: "LOGIC", source: conditional },
  { title: "Reusable function", tag: "FUNCTIONS", source: functionExample },
  { title: "Seeded variation", tag: "RANDOM", source: random },
  { title: "Palette list", tag: "LISTS", source: listPalette },
  { title: "Card record", tag: "RECORDS", source: cardRecord },
  { title: "Reusable component", tag: "COMPONENTS", source: componentExample },
  { title: "Modules and imports", tag: "MODULES", source: moduleExample },
  { title: "Time and frames", tag: "TIME", source: timeFrameExample },
  { title: "Mouse and keyboard", tag: "INPUT", source: inputExample },
  { title: "Gradient sunset", tag: "COLOR", source: gradientExample },
  { title: "Local poster", tag: "IMAGES", source: imageExample },
  { title: "Curved ribbon", tag: "PATHS", source: pathExample },
  { title: "Math and color", tag: "STDLIB", source: stdlibExample },
  { title: "Sunrise", tag: "GRADIENT", source: sunrise },
  { title: "Ripple", tag: "ANIMATION", source: ripple },
  { title: "Mouse orbit", tag: "INPUT", source: orbitMouse },
  { title: "Keyboard color", tag: "INPUT", source: keyboardColor },
  { title: "Record palette", tag: "RECORDS", source: recordPalette },
  { title: "Component badge", tag: "COMPONENTS", source: componentBadge },
  { title: "List grid", tag: "LISTS", source: listGrid },
  { title: "Frame clock", tag: "TIME", source: frameClock },
  { title: "Path wave", tag: "PATHS", source: pathWave },
  { title: "Color mix", tag: "COLOR", source: colorMix },
  { title: "Poster layout", tag: "POSTER", source: poster },
  { title: "Animated poster", tag: "MOTION", source: animatedPoster },
  { title: "Transparent overlay", tag: "OVERLAY", source: transparentOverlay },
];

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
  <header class="topbar">
    <a class="wordmark" href="#" aria-label="LineFX home">linefx<span class="wordmark-dot">.</span></a>
    <div class="topbar-center"><span class="live-pip"></span><span>THE MOTION LANGUAGE</span><i></i><span>V 1.0</span></div>
    <div class="topbar-actions"><span class="local-badge">LOCAL BY DESIGN</span><button id="share" class="asset-button" type="button">SHARE</button><button id="load-assets" class="asset-button" type="button">LOAD ASSETS</button><input id="asset-files" type="file" accept=".png,.jpg,.jpeg,.webp,.woff2,.ttf,.otf,image/png,image/jpeg,image/webp,font/woff2,font/ttf,font/otf" hidden></div>
  </header>
  <main class="workbench">
    <aside class="library">
      <div class="library-heading"><span class="eyebrow">YOUR MATERIALS</span><span class="library-count">33</span></div>
      <div class="library-title">Examples</div>
      <nav class="example-list" aria-label="Example programs"></nav>
      <div class="library-note"><span class="note-mark">↳</span><span>Every shape starts<br>as a few good lines.</span></div>
      <div class="library-foot"><span>NO SETUP REQUIRED</span><span class="tiny-orbit">✳</span></div>
    </aside>
    <section class="editor-panel" aria-label="LineFX editor">
      <div class="panel-top">
        <div class="file-tab"><span class="file-glyph">M</span><span id="filename">coral-orbit.lfx</span><span class="dirty-dot"></span></div>
        <span class="editor-language">LINEFX <b>·</b> UTF-8</span>
      </div>
      <div class="editor-wrap">
        <div class="line-numbers" aria-hidden="true"></div>
        <div class="code-stage">
          <pre class="highlight-layer" aria-hidden="true"><code id="highlight"></code></pre>
          <textarea id="source" aria-label="LineFX source code" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea>
        </div>
      </div>
      <section class="diagnostic-panel" aria-live="polite">
        <div class="diagnostic-head"><span class="diagnostic-led"></span><span id="diagnostic-label">ALL CLEAR</span><span id="diagnostic-location"></span></div>
        <p id="diagnostic-message">Write something. See it move.</p>
        <p id="diagnostic-fix" class="diagnostic-fix"></p>
      </section>
      <footer class="editor-foot"><span id="line-count">5 LINES</span><span>SPACES: 2</span><span>⌘ ↵ TO RUN</span></footer>
    </section>
    <section class="stage-panel" aria-label="Live preview">
      <div class="stage-head">
        <div><span class="eyebrow">THE STAGE</span><div class="stage-name">Live preview <span class="stage-indicator"></span></div></div>
        <div class="stage-size" id="canvas-size">640 × 640 <span>PX</span></div>
      </div>
      <div class="stage-wrap">
        <div class="stage-grid" aria-hidden="true"></div>
        <canvas id="preview" aria-label="LineFX program preview"></canvas>
        <div class="stage-corner top-left"></div><div class="stage-corner bottom-right"></div>
        <div class="stage-coordinates">X <span id="coordinate-x">320</span><i></i> Y <span id="coordinate-y">320</span></div>
      </div>
      <div class="stage-controls">
        <button id="play" class="play-button" type="button" aria-label="Pause preview"><span class="play-icon">Ⅱ</span><span id="play-label">Pause</span></button>
        <div class="control-divider"></div>
        <span id="playhead" class="playhead-readout">00:00.0</span>
        <div class="timeline-track"><span id="timeline-progress"></span></div>
        <span class="fps-readout">30 <i>FPS</i></span>
      </div>
      <div class="export-row">
        <span class="export-label">TAKE IT WITH YOU</span>
        <div class="export-buttons">
          <button id="export-png" class="export-button" type="button"><span>↓</span> PNG</button>
          <button id="export-webm" class="export-button export-primary" type="button"><span>●</span> RECORD WEBM</button>
        </div>
      </div>
      <div id="toast" class="toast" role="status"></div>
    </section>
  </main>
  <footer class="app-footer"><span>MADE OF SHAPES &amp; TIME</span><span><b>●</b> RUNNING ENTIRELY IN YOUR BROWSER</span><span id="footer-position">01 <i>/</i> 33</span></footer>
`;

const textarea = document.querySelector<HTMLTextAreaElement>("#source")!;
const highlight = document.querySelector<HTMLElement>("#highlight")!;
const lineNumbers = document.querySelector<HTMLElement>(".line-numbers")!;
const canvas = document.querySelector<HTMLCanvasElement>("#preview")!;
const exampleList = document.querySelector<HTMLElement>(".example-list")!;
const diagnosticLabel = document.querySelector<HTMLElement>("#diagnostic-label")!;
const diagnosticLocation = document.querySelector<HTMLElement>("#diagnostic-location")!;
const diagnosticMessage = document.querySelector<HTMLElement>("#diagnostic-message")!;
const diagnosticFix = document.querySelector<HTMLElement>("#diagnostic-fix")!;
const sizeReadout = document.querySelector<HTMLElement>("#canvas-size")!;
const playButton = document.querySelector<HTMLButtonElement>("#play")!;
const playLabel = document.querySelector<HTMLElement>("#play-label")!;
const playIcon = document.querySelector<HTMLElement>(".play-icon")!;
const playhead = document.querySelector<HTMLElement>("#playhead")!;
const timelineProgress = document.querySelector<HTMLElement>("#timeline-progress")!;
const toast = document.querySelector<HTMLElement>("#toast")!;
const exportWebm = document.querySelector<HTMLButtonElement>("#export-webm")!;
const assetFiles = document.querySelector<HTMLInputElement>("#asset-files")!;
const loadAssets = document.querySelector<HTMLButtonElement>("#load-assets")!;
const shareButton = document.querySelector<HTMLButtonElement>("#share")!;

let compiled: CompiledLineFX | undefined;
let duration = 0;
let activeExample = 0;
let isPlaying = true;
let pausedAt = 0;
let startedAt = performance.now();
let animationFrame = 0;
let debounceTimer = 0;
let toastTimer = 0;
let compileRevision = 0;
let recording = false;
let recorder: MediaRecorder | undefined;
let recordingFailed = false;
const inputSnapshot: InputSnapshot = { mouse: { x: 0, y: 0 }, keys: new Set() };
let inputListening = false;
const assetMap: Record<string, string> = { "assets/poster.webp": posterDataUrl };

const resetInput = (): void => {
  inputSnapshot.mouse.x = 0;
  inputSnapshot.mouse.y = 0;
  (inputSnapshot.keys as Set<string>).clear();
};
const pointerMove = (event: PointerEvent): void => {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  inputSnapshot.mouse.x = Math.max(0, Math.min(canvas.width,
    (event.clientX - rect.left) * canvas.width / rect.width));
  inputSnapshot.mouse.y = Math.max(0, Math.min(canvas.height,
    (event.clientY - rect.top) * canvas.height / rect.height));
};
const pointerLeave = (): void => {
  inputSnapshot.mouse.x = 0;
  inputSnapshot.mouse.y = 0;
};
const keyDown = (event: KeyboardEvent): void => {
  (inputSnapshot.keys as Set<string>).add(event.code);
};
const keyUp = (event: KeyboardEvent): void => {
  (inputSnapshot.keys as Set<string>).delete(event.code);
};
const startInput = (): void => {
  if (inputListening || !isPlaying) return;
  inputListening = true;
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerleave", pointerLeave);
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", resetInput);
};
const stopInput = (): void => {
  if (!inputListening) return;
  inputListening = false;
  canvas.removeEventListener("pointermove", pointerMove);
  canvas.removeEventListener("pointerleave", pointerLeave);
  window.removeEventListener("keydown", keyDown);
  window.removeEventListener("keyup", keyUp);
  window.removeEventListener("blur", resetInput);
  resetInput();
};

const escapeHtml = (value: string): string => value
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function highlightSource(source: string): string {
  const keywords = new Set([
    "canvas", "preset", "layout", "font", "weight", "background", "seed", "let", "be", "set", "add", "to", "circle", "rect", "line",
    "polygon", "text", "at", "center", "left", "right", "top", "bottom", "size",
    "width", "height", "color", "fill", "stroke", "opacity", "from", "by", "rotate",
    "scale", "move", "animate", "over", "delay", "easing", "ease", "in", "out", "back",
    "bounce", "sequence", "parallel", "loop", "forever", "times", "group", "if", "else",
    "end", "repeat", "for", "step", "function", "call", "return", "and", "or", "not",
    "import", "export", "from", "mouse", "key", "is", "down",
  ]);
  return source.split("\n").map((line) => {
    const commentAt = line.indexOf("//");
    const code = commentAt >= 0 ? line.slice(0, commentAt) : line;
    const comment = commentAt >= 0 ? line.slice(commentAt) : "";
    const pattern = /"(?:\\.|[^"\\])*"|#[\da-fA-F]{3,6}\b|\b(?:\d+(?:\.\d*)?|\.\d+)(?:ms|s)?\b|[A-Za-z_][A-Za-z0-9_]*/g;
    let cursor = 0;
    let output = "";
    for (const match of code.matchAll(pattern)) {
      const value = match[0];
      const index = match.index!;
      output += escapeHtml(code.slice(cursor, index));
      const lower = value.toLowerCase();
      const kind = value.startsWith('"') ? "string"
        : value.startsWith("#") ? "color-token"
          : /^\d|\.\d/.test(value) ? "number-token"
            : ["random", "noise", "abs", "min", "max", "clamp", "floor", "ceil", "round", "sqrt", "sin", "cos", "lerp", "rgb", "hsl", "mix", "lighten", "darken"].includes(lower) ? "builtin"
              : ["true", "false"].includes(lower) ? "boolean-token"
                : keywords.has(lower) ? "keyword" : "identifier-token";
      output += `<span class="tok-${kind}">${escapeHtml(value)}</span>`;
      cursor = index + value.length;
    }
    output += escapeHtml(code.slice(cursor));
    if (comment) output += `<span class="tok-comment">${escapeHtml(comment)}</span>`;
    return output || " ";
  }).join("\n");
}

function updateEditorChrome(): void {
  highlight.innerHTML = highlightSource(textarea.value);
  const lines = textarea.value.split("\n").length;
  lineNumbers.innerHTML = Array.from({ length: lines }, (_, index) => `<span>${String(index + 1).padStart(2, "0")}</span>`).join("");
  document.querySelector<HTMLElement>("#line-count")!.textContent = `${String(lines).padStart(2, "0")} LINES`;
  highlight.style.transform = `translate(${-textarea.scrollLeft}px, ${-textarea.scrollTop}px)`;
  lineNumbers.style.transform = `translateY(${-textarea.scrollTop}px)`;
}

function showDiagnostic(error?: unknown): void {
  const panel = document.querySelector<HTMLElement>(".diagnostic-panel")!;
  if (!error) {
    diagnosticLabel.textContent = "ALL CLEAR";
    diagnosticLocation.textContent = "";
    diagnosticMessage.textContent = "Write something. See it move.";
    diagnosticFix.textContent = "";
    panel.classList.remove("has-error", "has-warning");
    return;
  }
  const diagnostics: Array<Pick<Diagnostic, "code" | "line" | "column" | "message" | "suggestion" | "severity">> =
    Array.isArray(error)
      ? error as Diagnostic[]
      : error instanceof LineFXError && error.diagnostics?.length
      ? error.diagnostics
      : [{
          code: error instanceof LineFXError ? error.code
            : typeof error === "object" && error !== null && "code" in error && isDiagnosticCode(error.code)
              ? error.code : "LINEFX-R010",
          line: typeof error === "object" && error !== null && "line" in error
            ? Number(error.line)
            : 1,
          column: typeof error === "object" && error !== null && "column" in error
            ? Number(error.column)
            : 1,
          message: error instanceof Error ? error.message : String(error),
          suggestion: typeof error === "object" && error !== null && "suggestion" in error
            ? String(error.suggestion)
            : "Review the source and try again.",
        }];
  const warningsOnly = diagnostics.length > 0 && diagnostics.every((item) => item.severity === "warning");
  panel.classList.toggle("has-error", !warningsOnly);
  panel.classList.toggle("has-warning", warningsOnly);
  diagnosticLabel.textContent = warningsOnly
    ? diagnostics.length > 1 ? `${diagnostics.length} DEPRECATIONS` : "DEPRECATED"
    : diagnostics.length > 1 ? `${diagnostics.length} ISSUES` : "NEEDS A LOOK";
  diagnosticLocation.textContent = diagnostics.length > 1
    ? "MULTIPLE DIAGNOSTICS"
    : `LINE ${diagnostics[0]!.line} · COL ${diagnostics[0]!.column} · ${diagnostics[0]!.code}`;
  diagnosticMessage.textContent = diagnostics.map((diagnostic) =>
    `${diagnostic.code} · ${diagnostic.message}`).join("\n");
  diagnosticFix.textContent = diagnostics.map((diagnostic) =>
    `${diagnostic.line}:${diagnostic.column} · Fix: ${diagnostic.suggestion}`).join("\n");
  diagnosticMessage.style.whiteSpace = "pre-line";
  diagnosticFix.style.whiteSpace = "pre-line";
}

function setPlayback(playing: boolean): void {
  isPlaying = playing;
  playLabel.textContent = playing ? "Pause" : "Play";
  playIcon.textContent = playing ? "Ⅱ" : "▶";
  playButton.setAttribute("aria-label", playing ? "Pause preview" : "Play preview");
  playButton.classList.toggle("is-playing", playing);
  if (playing) startInput();
  else stopInput();
  if (playing && duration > 0) {
    startedAt = performance.now() - pausedAt;
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(frame);
  } else {
    pausedAt = Math.max(0, performance.now() - startedAt);
    cancelAnimationFrame(animationFrame);
    renderAt(getPlayheadTime());
  }
}

function getPlayheadTime(now = performance.now()): number {
  const elapsed = isPlaying ? Math.max(0, now - startedAt) : pausedAt;
  return duration === Infinity ? elapsed : duration > 0 ? elapsed % duration : 0;
}

function renderAt(time: number): void {
  if (!compiled) return;
  duration = compiled.render(canvas, time, inputSnapshot);
  playhead.textContent = `00:${(time / 1000).toFixed(1).padStart(4, "0")}`;
  timelineProgress.style.transform = `scaleX(${duration > 0 && Number.isFinite(duration) ? (time % duration) / duration : 0})`;
}

function frame(now: number): void {
  renderAt(getPlayheadTime(now));
  if (isPlaying && duration > 0) animationFrame = requestAnimationFrame(frame);
}

async function compileAndRender(): Promise<void> {
  const revision = ++compileRevision;
  try {
    const nextCompiled = activeExample === 13 || /from "\.\/brand\.(?:lfx|motif)"/i.test(textarea.value)
      ? compileProject(textarea.value, "examples/14-modules.lfx", {
          "examples/brand.lfx": brandModule,
          "examples/brand.motif": brandModule,
        }, assetMap)
      : compile(textarea.value, "<input>", assetMap);
    await nextCompiled.loadFonts();
    if (revision !== compileRevision) return;
    compiled = nextCompiled;
    duration = compiled.render(canvas, 0, inputSnapshot);
    pausedAt = 0;
    startedAt = performance.now();
    showDiagnostic(compiled.warnings.length > 0 ? compiled.warnings : undefined);
    sizeReadout.innerHTML = `${canvas.width} × ${canvas.height} <span>PX</span>`;
    document.querySelector<HTMLElement>("#coordinate-x")!.textContent = String(Math.round(canvas.width / 2));
    document.querySelector<HTMLElement>("#coordinate-y")!.textContent = String(Math.round(canvas.height / 2));
    cancelAnimationFrame(animationFrame);
    if (isPlaying && duration > 0) animationFrame = requestAnimationFrame(frame);
    if (isPlaying) startInput();
  } catch (error) {
    if (revision === compileRevision) showDiagnostic(error);
  }
}

  assetFiles.setAttribute("webkitdirectory", "");
  assetFiles.multiple = true;
  loadAssets.addEventListener("click", () => assetFiles.click());
  assetFiles.addEventListener("change", async () => {
    const files = Array.from(assetFiles.files ?? []);
    if (files.length === 0) return;
    try {
      await Promise.all(files.map((file) => new Promise<void>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            const extension = file.name.split(".").pop()?.toLowerCase();
            const fontMime = extension === "woff2" ? "font/woff2"
              : extension === "ttf" ? "font/ttf"
                : extension === "otf" ? "font/otf" : undefined;
            assetMap[file.webkitRelativePath || file.name] = fontMime
              ? `data:${fontMime};base64,${reader.result.slice(reader.result.indexOf(",") + 1)}`
              : reader.result;
          }
          resolve();
        };
        reader.onerror = () => reject(reader.error ?? new Error("Could not read asset."));
        reader.readAsDataURL(file);
      })));
      notify(`${files.length} local asset${files.length === 1 ? "" : "s"} loaded.`);
      compileAndRender();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not load assets.", true);
    }
  });

function notify(message: string, isError = false): void {
  toast.textContent = message;
  toast.classList.toggle("toast-error", isError);
  toast.classList.add("toast-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("toast-visible"), 2600);
}

function loadExample(index: number): void {
  activeExample = index;
  const example = examples[index]!;
  textarea.value = example.source.trimEnd();
  document.querySelector<HTMLElement>("#filename")!.textContent =
    `${example.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.lfx`;
  document.querySelector<HTMLElement>("#footer-position")!.innerHTML =
    `${String(index + 1).padStart(2, "0")} <i>/</i> ${examples.length}`;
  exampleList.querySelectorAll<HTMLButtonElement>(".example-item").forEach((item, itemIndex) => {
    item.classList.toggle("active", itemIndex === index);
    item.setAttribute("aria-current", itemIndex === index ? "true" : "false");
  });
  textarea.scrollTop = 0;
  textarea.scrollLeft = 0;
  updateEditorChrome();
  compileAndRender();
  saveCurrentAutosave();
}

const notifyStorageUnavailable = createStorageFailureNotifier(() => {
  notify("Autosave unavailable. Changes remain usable in this tab.", true);
});

function saveCurrentAutosave(): void {
  try {
    saveAutosave(localStorage, textarea.value);
  } catch {
    notifyStorageUnavailable();
  }
}

function loadCustomSource(source: string): void {
  activeExample = source.trimEnd() === moduleExample.trimEnd() ? 13 : -1;
  textarea.value = source;
  document.querySelector<HTMLElement>("#filename")!.textContent =
    activeExample === 13 ? "modules-and-imports.lfx" : "shared.lfx";
  document.querySelector<HTMLElement>("#footer-position")!.innerHTML =
    `SHARED <i>/</i> ${examples.length}`;
  exampleList.querySelectorAll<HTMLButtonElement>(".example-item").forEach((item) => {
    item.classList.remove("active");
    item.setAttribute("aria-current", "false");
  });
  textarea.scrollTop = 0;
  textarea.scrollLeft = 0;
  updateEditorChrome();
  compileAndRender();
  saveCurrentAutosave();
}

exampleList.innerHTML = examples.map((example, index) => `
  <button class="example-item${index === 0 ? " active" : ""}" type="button" data-index="${index}" aria-current="${index === 0}">
    <span class="example-number">${String(index + 1).padStart(2, "0")}</span>
    <span class="example-copy"><span class="example-name">${example.title}</span><span class="example-tag">${example.tag}</span></span>
    <span class="example-arrow">↗</span>
  </button>
`).join("");

exampleList.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(".example-item");
  if (button) loadExample(Number(button.dataset.index));
});

textarea.addEventListener("input", () => {
  updateEditorChrome();
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    compileAndRender();
    saveCurrentAutosave();
  }, 180);
});
textarea.addEventListener("scroll", updateEditorChrome);

playButton.addEventListener("click", () => {
  if (recording) return;
  setPlayback(!isPlaying);
});

document.querySelector<HTMLButtonElement>("#export-png")!.addEventListener("click", () => {
  canvas.toBlob((blob) => {
    if (!blob) {
      notify("PNG export failed. Try another browser.", true);
      return;
    }
    downloadBlob(blob, `${fileStem()}-${Date.now()}.png`);
    notify("PNG saved.");
  }, "image/png");
});

exportWebm.addEventListener("click", () => {
  if (recording) return;
  if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
    notify("WebM recording isn't supported in this browser.", true);
    return;
  }
  const mimeType = typeof MediaRecorder.isTypeSupported === "function"
    ? ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
      .find((candidate) => MediaRecorder.isTypeSupported(candidate))
    : "video/webm";
  if (!mimeType) {
    notify("This browser doesn't offer a WebM encoder.", true);
    return;
  }
  let stream: MediaStream | undefined;
  try {
    stream = canvas.captureStream(30);
    recorder = new MediaRecorder(stream, { mimeType });
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    notify(`WebM recording failed: ${error instanceof Error ? error.message : String(error)}`, true);
    return;
  }
  const chunks: BlobPart[] = [];
  recordingFailed = false;
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.onerror = (event) => {
    recordingFailed = true;
    notify(`WebM recording failed: ${(event as ErrorEvent).message || "media recorder error"}`, true);
    finishRecording();
  };
  recorder.onstop = () => {
    if (!recordingFailed) {
      const blob = new Blob(chunks, { type: mimeType });
      downloadBlob(blob, `${fileStem()}-${Date.now()}.webm`);
    }
    finishRecording();
    if (!recordingFailed) notify("5-second WebM saved.");
  };
  try {
    recording = true;
    exportWebm.disabled = true;
    playButton.disabled = true;
    recorder.start();
    const start = performance.now();
    const recordFrame = (now: number): void => {
      if (!recording) return;
      renderAt(duration === Infinity ? now - start : duration > 0 ? (now - start) % duration : 0);
      if (now - start >= 5000) {
        recorder?.stop();
        return;
      }
      requestAnimationFrame(recordFrame);
    };
    requestAnimationFrame(recordFrame);
  } catch (error) {
    finishRecording();
    notify(`WebM recording failed: ${error instanceof Error ? error.message : String(error)}`, true);
  }
});

function finishRecording(): void {
  recording = false;
  exportWebm.disabled = false;
  playButton.disabled = false;
  recorder?.stream.getTracks().forEach((track) => track.stop());
  recorder = undefined;
}

function fileStem(): string {
  return activeExample >= 0
    ? examples[activeExample]!.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    : "shared";
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    window.clearTimeout(debounceTimer);
    compileAndRender();
  }
});

shareButton.addEventListener("click", async () => {
  let link: string;
  try {
    link = await shareUrl(location.href, textarea.value);
  } catch (error) {
    notify(error instanceof Error ? error.message : "Could not create share link.", true);
    return;
  }
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    const input = document.createElement("textarea");
    input.value = link;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }
  notify("Share link copied.");
});

let initialSource: string | undefined;
try {
  initialSource = await readHashSource(location.hash);
} catch {
  notify("This share link is invalid.", true);
}
if (initialSource !== undefined) {
  loadCustomSource(initialSource);
} else {
  let restored: string | undefined;
  try {
    restored = loadAutosave(localStorage);
  } catch {
    restored = undefined;
    notifyStorageUnavailable();
  }
  if (restored !== undefined) {
    loadCustomSource(restored);
    notify("Restored your autosaved program.");
  } else {
    loadExample(0);
  }
}
