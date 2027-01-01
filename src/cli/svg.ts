import vm from "node:vm";

interface Gradient {
  kind: "linear" | "radial";
  id: string;
  values: number[];
  stops: Array<{ offset: number; color: string }>;
  addColorStop?(offset: number, color: string): void;
}

interface SvgState {
  matrix: number[];
  alpha: number;
  fill: string | Gradient;
  stroke: string | Gradient;
  lineWidth: number;
  font: string;
  textAlign: string;
  textBaseline: string;
}

type LineFXRenderer = ((canvas: {
  width: number;
  height: number;
  getContext(type: "2d"): unknown;
}, time?: number) => number) & {
  fontAssets?: Record<string, string>;
  fontDefinitions?: Array<{ family: string; weight: number; source: string }>;
};

function multiply(a: number[], b: number[]): number[] {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function matrixText(matrix: number[]): string {
  return `matrix(${matrix.map((value) => Number(value.toFixed(6))).join(" ")})`;
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  })[character]!);
}

function evaluateLineFX(javascript: string): LineFXRenderer {
  const context: Record<string, unknown> = {};
  class Image {
    complete = false;
    naturalWidth = 1;
    naturalHeight = 1;
    onload: (() => void) | null = null;
    private source = "";
    get src(): string { return this.source; }
    set src(value: string) {
      this.source = value;
      this.complete = true;
      this.onload?.();
    }
  }
  context.Image = Image;
  const render = vm.runInNewContext(`${javascript}\n;renderLineFX`, context) as LineFXRenderer;
  return render;
}

export interface LineFXInfo {
  duration: number;
  width: number;
  height: number;
}

export type MotifInfo = LineFXInfo;

export function getLineFXInfo(javascript: string): LineFXInfo {
  const render = evaluateLineFX(javascript);
  const context = createSvgContext();
  const canvas = { width: 0, height: 0, getContext: () => context.context };
  const duration = render(canvas, 0);
  return { duration, width: canvas.width, height: canvas.height };
}

export const getMotifInfo = getLineFXInfo;

function createSvgContext(): {
  context: Record<string, unknown>;
  output: () => { defs: string; body: string };
} {
  let matrix = [1, 0, 0, 1, 0, 0];
  let path = "";
  let gradientIndex = 0;
  const defs: string[] = [];
  const body: string[] = [];
  const state: SvgState = {
    matrix, alpha: 1, fill: "black", stroke: "black", lineWidth: 1,
    font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic",
  };
  const stack: SvgState[] = [];
  const gradientStyle = (value: string | Gradient): string => {
    if (typeof value === "string") return value;
    return `url(#${value.id})`;
  };
  const textFontAttributes = (): string => {
    const match = /^(?:(\d{1,3})\s+)?([\d.]+)px\s+(.+)$/.exec(state.font);
    const weight = match?.[1] ?? "400";
    const family = match?.[3]?.trim() ?? "sans-serif";
    const baseline = state.textBaseline === "middle" ? "central" : state.textBaseline;
    return `font-family="${escapeXml(family)}" font-weight="${weight}" dominant-baseline="${escapeXml(baseline)}"`;
  };
  const emitPath = (operation: "fill" | "stroke"): void => {
    if (!path) return;
    const style = operation === "fill" ? state.fill : state.stroke;
    const attributes = operation === "fill"
      ? `fill="${gradientStyle(style)}" stroke="none"`
      : `fill="none" stroke="${gradientStyle(style)}" stroke-width="${state.lineWidth}"`;
    body.push(`<path d="${path}" ${attributes} opacity="${state.alpha}" transform="${matrixText(state.matrix)}"/>`);
  };
  const context: Record<string, unknown> = {
    get globalAlpha() { return state.alpha; },
    set globalAlpha(value: number) { state.alpha = value; },
    get fillStyle() { return state.fill; },
    set fillStyle(value: string | Gradient) { state.fill = value; },
    get strokeStyle() { return state.stroke; },
    set strokeStyle(value: string | Gradient) { state.stroke = value; },
    get lineWidth() { return state.lineWidth; },
    set lineWidth(value: number) { state.lineWidth = value; },
    get font() { return state.font; },
    set font(value: string) { state.font = value; },
    get textAlign() { return state.textAlign; },
    set textAlign(value: string) { state.textAlign = value; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(value: string) { state.textBaseline = value; },
    clearRect: () => undefined,
    fillRect: (x: number, y: number, width: number, height: number) => {
      body.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${gradientStyle(state.fill)}" opacity="${state.alpha}" transform="${matrixText(state.matrix)}"/>`);
    },
    save: () => stack.push({ ...state, matrix: [...state.matrix] }),
    restore: () => {
      const saved = stack.pop();
      if (saved) Object.assign(state, saved);
    },
    translate: (x: number, y: number) => {
      state.matrix = multiply(state.matrix, [1, 0, 0, 1, x, y]);
    },
    rotate: (angle: number) => {
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      state.matrix = multiply(state.matrix, [cosine, sine, -sine, cosine, 0, 0]);
    },
    scale: (x: number, y: number) => {
      state.matrix = multiply(state.matrix, [x, 0, 0, y, 0, 0]);
    },
    beginPath: () => { path = ""; },
    arc: (x: number, y: number, radius: number, start: number, end: number) => {
      const startX = x + radius * Math.cos(start);
      const startY = y + radius * Math.sin(start);
      const endX = x + radius * Math.cos(end);
      const endY = y + radius * Math.sin(end);
      const large = end - start > Math.PI ? 1 : 0;
      path += `${path ? " " : ""}M ${startX} ${startY} A ${radius} ${radius} 0 ${large} 1 ${endX} ${endY}`;
      if (end - start >= Math.PI * 2 - 0.0001) {
        const opposite = x - radius;
        path += ` A ${radius} ${radius} 0 1 1 ${opposite} ${y} A ${radius} ${radius} 0 1 1 ${startX} ${startY}`;
      }
    },
    fill: () => emitPath("fill"),
    stroke: () => emitPath("stroke"),
    rect: (x: number, y: number, width: number, height: number) => {
      path += `${path ? " " : ""}M ${x} ${y} h ${width} v ${height} h ${-width} Z`;
    },
    moveTo: (x: number, y: number) => { path += `${path ? " " : ""}M ${x} ${y}`; },
    lineTo: (x: number, y: number) => { path += ` L ${x} ${y}`; },
    quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => {
      path += ` Q ${cx} ${cy} ${x} ${y}`;
    },
    bezierCurveTo: (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) => {
      path += ` C ${c1x} ${c1y} ${c2x} ${c2y} ${x} ${y}`;
    },
    closePath: () => { path += " Z"; },
    fillText: (text: string, x: number, y: number) => {
      const size = Number(state.font.match(/([\d.]+)px/)?.[1] ?? 10);
      body.push(`<text x="${x}" y="${y}" font-size="${size}" ${textFontAttributes()} text-anchor="${state.textAlign === "center" ? "middle" : state.textAlign === "right" ? "end" : "start"}" fill="${gradientStyle(state.fill)}" opacity="${state.alpha}" transform="${matrixText(state.matrix)}">${escapeXml(text)}</text>`);
    },
    strokeText: (text: string, x: number, y: number) => {
      const size = Number(state.font.match(/([\d.]+)px/)?.[1] ?? 10);
      body.push(`<text x="${x}" y="${y}" font-size="${size}" ${textFontAttributes()} text-anchor="${state.textAlign === "center" ? "middle" : state.textAlign === "right" ? "end" : "start"}" fill="none" stroke="${gradientStyle(state.stroke)}" stroke-width="${state.lineWidth}" opacity="${state.alpha}" transform="${matrixText(state.matrix)}">${escapeXml(text)}</text>`);
    },
    drawImage: (image: { src?: string }, x: number, y: number, width: number, height: number) => {
      if (image.src) body.push(`<image href="${escapeXml(image.src)}" x="${x}" y="${y}" width="${width}" height="${height}" opacity="${state.alpha}" transform="${matrixText(state.matrix)}"/>`);
    },
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number): Gradient => {
      const gradient: Gradient = { kind: "linear", id: `linefx-gradient-${gradientIndex++}`, values: [x0, y0, x1, y1], stops: [] };
      defs.push(`<linearGradient id="${gradient.id}" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" gradientTransform="${matrixText(state.matrix)}"/>`);
      return gradient;
    },
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): Gradient => {
      const gradient: Gradient = { kind: "radial", id: `linefx-gradient-${gradientIndex++}`, values: [x0, y0, r0, x1, y1, r1], stops: [] };
      defs.push(`<radialGradient id="${gradient.id}" gradientUnits="userSpaceOnUse" cx="${x1}" cy="${y1}" r="${r1}" gradientTransform="${matrixText(state.matrix)}"/>`);
      return gradient;
    },
    measureText: (text: string) => ({ width: text.length * 6 }),
  };
  const gradientAddStop = (gradient: Gradient, offset: number, color: string): void => {
    gradient.stops.push({ offset, color });
    const index = defs.findIndex((value) => value.includes(`id="${gradient.id}"`));
    if (index >= 0) {
      const tag = gradient.kind === "linear" ? "linearGradient" : "radialGradient";
      const stop = `<stop offset="${offset}" stop-color="${escapeXml(color)}"/>`;
      defs[index] = defs[index].replace("/>", `>${stop}</${tag}>`)
        .replace(new RegExp(`</${tag}>$`), `${stop}</${tag}>`);
    }
  };
  const makeLinear = context.createLinearGradient as (x0: number, y0: number, x1: number, y1: number) => Gradient;
  const makeRadial = context.createRadialGradient as (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => Gradient;
  context.createLinearGradient = (x0: number, y0: number, x1: number, y1: number) => {
    const result = makeLinear(x0, y0, x1, y1);
    result.addColorStop = (offset: number, color: string) => gradientAddStop(result, offset, color);
    return result;
  };
  context.createRadialGradient = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
    const result = makeRadial(x0, y0, r0, x1, y1, r1);
    result.addColorStop = (offset: number, color: string) => gradientAddStop(result, offset, color);
    return result;
  };
  return {
    context,
    output: () => ({ defs: defs.join(""), body: body.join("") }),
  };
}

export function renderSvg(javascript: string, time = 0): string {
  const render = evaluateLineFX(javascript);
  const recorder = createSvgContext();
  const canvas = { width: 0, height: 0, getContext: () => recorder.context };
  render(canvas, time);
  const output = recorder.output();
  const fontFaces = (render.fontDefinitions ?? []).map((font) => {
    const source = render.fontAssets?.[font.source];
    if (!source) return "";
    const format = font.source.toLowerCase().endsWith(".woff2") ? "woff2"
      : font.source.toLowerCase().endsWith(".otf") ? "opentype" : "truetype";
    return `<style>@font-face{font-family:${escapeXml(JSON.stringify(font.family))};font-weight:${font.weight};src:url("${source}") format("${format}")}</style>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><defs>${fontFaces}${output.defs}</defs>${output.body}</svg>`;
}
