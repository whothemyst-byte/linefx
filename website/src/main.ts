import "./style.css";

type Page = "home" | "install" | "tutorial" | "reference" | "stdlib" | "errors" | "cookbook";
const pages: Array<{ id: Page; label: string }> = [
  { id: "home", label: "Overview" }, { id: "install", label: "Install" },
  { id: "tutorial", label: "Tutorial" }, { id: "reference", label: "Language reference" },
  { id: "stdlib", label: "Standard library" }, { id: "errors", label: "Error codes" },
  { id: "cookbook", label: "Cookbook" },
];
const content: Record<Page, string> = {
  home: `<section class="hero"><p class="kicker">A LANGUAGE FOR MOVING SHAPES</p><h1>Write motion.<br><em>See it move.</em></h1><p class="lede">LineFX is a readable, deterministic language for posters, motion graphics, transparent video elements, and generative design.</p><div class="hero-actions"><a href="#install">Install LineFX</a><a href="${import.meta.env.BASE_URL}playground/">Open playground</a></div></section><section class="feature-grid"><article><b>01</b><h2>Readable</h2><p>Plain-English keywords and newline statements.</p></article><article><b>02</b><h2>Deterministic</h2><p>Seeded random/noise and requested-time rendering.</p></article><article><b>03</b><h2>Portable</h2><p>Browser playground, Node CLI, and standalone HTML.</p></article><article><b>04</b><h2>Designed for output</h2><p>Size presets, layout regions, local fonts, and alpha export.</p></article></section>`,
  install: `<section><p class="kicker">GET STARTED</p><h1>Install</h1><h2>Fresh clone</h2><pre><code>npm install
npm run dev</code></pre><p>Open the local URL printed by Vite.</p><h2>CLI</h2><pre><code>npm run build
npm link
linefx new hello.lfx
linefx check hello.lfx
linefx build hello.lfx</code></pre></section>`,
  tutorial: `<section><p class="kicker">10-MINUTE TOUR</p><h1>From first shape to animation</h1><ol class="tutorial"><li><h2>Set a canvas</h2><pre><code>canvas 640 640
background "#101820"</code></pre></li><li><h2>Draw</h2><pre><code>circle sun at center size 180 color coral</code></pre></li><li><h2>Repeat</h2><pre><code>for index from 0 to 7
  circle dot at 80 + index * 70 320 size 24 color ivory
end</code></pre></li><li><h2>Animate</h2><pre><code>animate sun x to 500 over 2s easing ease in out</code></pre></li><li><h2>Lay out a poster</h2><pre><code>canvas preset story
layout safe at 64 96 width 952 height 1728
text headline "A clear title" in safe at top size 72 font "sans" weight 700</code></pre></li></ol></section>`,
  reference: `<section><p class="kicker">GRAMMAR</p><h1>Language reference</h1><h2>Statements</h2><p><code>canvas</code> (explicit size or preset), <code>layout</code>, <code>font</code>, <code>background</code>, <code>seed</code>, <code>let</code>, <code>set</code>, <code>add</code>, shapes, transforms, animation, sequence/parallel, loop, group, if/else, repeat, for, function/call/return, component/place, import/export, gradient, frame rate, path, image, duration, scenes, clips, audio, transitions.</p><h2>Layouts and type</h2><p>Canvas presets are fixed pixels. Named layout regions are non-rendering coordinate frames; elements opt in with <code>in name</code>. Text may use numeric weights from 100 to 900 by hundreds. Custom fonts are local WOFF2, TTF, or OTF files.</p><h2>Values</h2><p>Numbers, time literals, strings, booleans, named/hex colors, lists, records, and nested values.</p><h2>Expressions</h2><p>Arithmetic <code>+ - * / %</code>; comparisons <code>== != &lt; &lt;= &gt; &gt;=</code>; boolean <code>and or not</code>. List reads use <code>list at index</code>; record reads use <code>record.field</code>.</p><h2>Video timelines</h2><p>Declare ordered <code>scene name for 3s</code> blocks, put local trimmed clips inside them, add top-level audio tracks, and fade adjacent scenes with <code>transition first to next fade over 500ms</code>. Captions are ordinary text with absolute <code>from</code>/<code>to</code> times. Clips are silent and cover-cropped; audio tracks use linear gain and mix additively. Export complete timelines as WebM/MP4; media must exist beneath the project root. Standalone HTML and SVG cannot package source video/audio.</p><h2>Scope</h2><p>Blocks have lexical scope. Functions are hoisted and do not capture caller variables.</p><h2>Agent workflow</h2><p>Use <code>linefx check file.lfx --json</code> for structured diagnostics, <code>linefx lint file.lfx</code> for visual warnings, and <code>linefx snapshot file.lfx --time 2s</code> to inspect an SVG or PNG frame. <code>linefx docs</code> prints the compact offline reference. Export transparent PNG/WebM elements with <code>--transparent</code>; infinite loops need <code>--duration</code>.</p><p>New source files and imports use <code>.lfx</code>. Legacy <code>.motif</code> files remain readable and show <code>LINEFX-W001</code>.</p></section>`,
  stdlib: `<section><p class="kicker">PURE BUILT-INS</p><h1>Standard library</h1><h2>Math</h2><p><code>abs</code>, <code>min</code>, <code>max</code>, <code>clamp</code>, <code>floor</code>, <code>ceil</code>, <code>round</code>, <code>sqrt</code>, <code>sin</code>, <code>cos</code>, <code>lerp</code>.</p><h2>Color</h2><p><code>rgb</code>, <code>hsl</code>, <code>mix</code>, <code>lighten</code>, <code>darken</code>.</p><h2>Random/noise</h2><p><code>random()</code>, <code>random(max)</code>, <code>random(min,max)</code>, <code>noise(x)</code>, <code>noise(x,y)</code>.</p><h2>Time</h2><p><code>time</code> is elapsed milliseconds; <code>frame</code> is integer frame index. Default frame rate is 60 fps.</p></section>`,
  errors: `<section><p class="kicker">DIAGNOSTICS</p><h1>Error codes</h1><p>Diagnostics use stable prefixes: <code>LINEFX-L</code> lexer, <code>LINEFX-P</code> parser, <code>LINEFX-S</code> semantic, <code>LINEFX-R</code> runtime, <code>LINEFX-W</code> warnings, and <code>LINEFX-T</code> CLI tooling.</p><p>Every diagnostic includes line, column, explanation, suggested fix, and code. The full code index is in <code>ERROR-CODES.md</code>. <code>linefx check --json</code> returns these details in a machine-readable object.</p><h2>Common fixes</h2><p><code>LINEFX-S009</code>: declare the variable. <code>LINEFX-S045</code> through <code>LINEFX-S054</code>: check layout, font, and timeline values. <code>LINEFX-R004</code>: use a non-zero divisor. <code>LINEFX-R013</code>: use a whole-number index in range. <code>LINEFX-R014</code>: reduce nested data. <code>LINEFX-W001</code>: rename legacy files to <code>.lfx</code>. <code>LINEFX-W002</code> through <code>LINEFX-W004</code>: adjust text contrast or estimated placement. <code>LINEFX-W006</code>: add the referenced media file under the project root.</p></section>`,
  cookbook: `<section><p class="kicker">RECIPES</p><h1>Cookbook</h1><h2>Reproducible grid</h2><pre><code>seed 42
for row from 0 to 7
  for column from 0 to 7
    circle dot at 40 + column * 80 40 + row * 80 size random(10, 30) color coral
  end
end</code></pre><h2>Animated component</h2><pre><code>component badge(label, tint)
  circle back at center size label color tint
end
place badge(120, coral) as hero at 320 320
rotate hero by 20</code></pre><h2>Input cursor</h2><pre><code>canvas 640 640
circle cursor at mouse x mouse y size 24 color coral</code></pre></section>`,
};
const app = document.querySelector<HTMLDivElement>("#app")!;
function pageFromHash(): Page {
  const value = location.hash.slice(1) as Page;
  return pages.some((page) => page.id === value) ? value : "home";
}
function render(): void {
  const page = pageFromHash();
  app.innerHTML = `<header><a class="brand" href="#home">linefx<span>.</span></a><nav>${pages.map((item) => `<a href="#${item.id}" class="${item.id === page ? "active" : ""}">${item.label}</a>`).join("")}<a href="${import.meta.env.BASE_URL}playground/">Playground</a></nav></header><main>${content[page]}</main><footer><span>MADE OF SHAPES & TIME</span><span>LineFX 1.0</span></footer>`;
}
window.addEventListener("hashchange", render);
render();
