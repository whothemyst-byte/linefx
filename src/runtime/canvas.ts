import type { Expression, Program, ShapePosition, ShapeStyle, Statement } from "../compiler-core/ast.js";
import type { IRProgram } from "../compiler-core/ir.js";
import type { AssetMap } from "../compiler-core/assets.js";
import type { Canvas2DContext, CanvasSurface, InputSnapshot } from "./canvas-types.js";
import type { MediaTimeline, TimedScene } from "../compiler-core/timeline.js";

const emptyIterator = <T>(): IterableIterator<T> =>
  ([] as T[])[Symbol.iterator]();
const neutralKeys = {
  size: 0,
  has: (): boolean => false,
  entries: (): IterableIterator<[string, string]> => emptyIterator<[string, string]>(),
  keys: (): IterableIterator<string> => emptyIterator<string>(),
  values: (): IterableIterator<string> => emptyIterator<string>(),
  forEach: (): void => undefined,
  [Symbol.iterator]: (): IterableIterator<string> => emptyIterator<string>(),
} as unknown as ReadonlySet<string>;

export const cssNamedRgb: Record<string, string> = {
  aliceblue: "F0F8FF", antiquewhite: "FAEBD7", aqua: "00FFFF", aquamarine: "7FFFD4",
  azure: "F0FFFF", beige: "F5F5DC", bisque: "FFE4C4", black: "000000",
  blanchedalmond: "FFEBCD", blue: "0000FF", blueviolet: "8A2BE2", brown: "A52A2A",
  burlywood: "DEB887", cadetblue: "5F9EA0", chartreuse: "7FFF00", chocolate: "D2691E",
  coral: "FF7F50", cornflowerblue: "6495ED", cornsilk: "FFF8DC", crimson: "DC143C",
  cyan: "00FFFF", darkblue: "00008B", darkcyan: "008B8B", darkgoldenrod: "B8860B",
  darkgray: "A9A9A9", darkgreen: "006400", darkgrey: "A9A9A9", darkkhaki: "BDB76B",
  darkmagenta: "8B008B", darkolivegreen: "556B2F", darkorange: "FF8C00", darkorchid: "9932CC",
  darkred: "8B0000", darksalmon: "E9967A", darkseagreen: "8FBC8F", darkslateblue: "483D8B",
  darkslategray: "2F4F4F", darkslategrey: "2F4F4F", darkturquoise: "00CED1", darkviolet: "9400D3",
  deeppink: "FF1493", deepskyblue: "00BFFF", dimgray: "696969", dimgrey: "696969",
  dodgerblue: "1E90FF", firebrick: "B22222", floralwhite: "FFFAF0", forestgreen: "228B22",
  fuchsia: "FF00FF", gainsboro: "DCDCDC", ghostwhite: "F8F8FF", gold: "FFD700",
  goldenrod: "DAA520", gray: "808080", green: "008000", greenyellow: "ADFF2F",
  grey: "808080", honeydew: "F0FFF0", hotpink: "FF69B4", indianred: "CD5C5C",
  indigo: "4B0082", ivory: "FFFFF0", khaki: "F0E68C", lavender: "E6E6FA",
  lavenderblush: "FFF0F5", lawngreen: "7CFC00", lemonchiffon: "FFFACD", lightblue: "ADD8E6",
  lightcoral: "F08080", lightcyan: "E0FFFF", lightgoldenrodyellow: "FAFAD2", lightgray: "D3D3D3",
  lightgreen: "90EE90", lightgrey: "D3D3D3", lightpink: "FFB6C1", lightsalmon: "FFA07A",
  lightseagreen: "20B2AA", lightskyblue: "87CEFA", lightslategray: "778899", lightslategrey: "778899",
  lightsteelblue: "B0C4DE", lightyellow: "FFFFE0", lime: "00FF00", limegreen: "32CD32",
  linen: "FAF0E6", magenta: "FF00FF", maroon: "800000", mediumaquamarine: "66CDAA",
  mediumblue: "0000CD", mediumorchid: "BA55D3", mediumpurple: "9370DB", mediumseagreen: "3CB371",
  mediumslateblue: "7B68EE", mediumspringgreen: "00FA9A", mediumturquoise: "48D1CC",
  mediumvioletred: "C71585", midnightblue: "191970", mintcream: "F5FFFA", mistyrose: "FFE4E1",
  moccasin: "FFE4B5", navajowhite: "FFDEAD", navy: "000080", oldlace: "FDF5E6",
  olive: "808000", olivedrab: "6B8E23", orange: "FFA500", orangered: "FF4500",
  orchid: "DA70D6", palegoldenrod: "EEE8AA", palegreen: "98FB98", paleturquoise: "AFEEEE",
  palevioletred: "DB7093", papayawhip: "FFEFD5", peachpuff: "FFDAB9", peru: "CD853F",
  pink: "FFC0CB", plum: "DDA0DD", powderblue: "B0E0E6", purple: "800080",
  rebeccapurple: "663399", red: "FF0000", rosybrown: "BC8F8F", royalblue: "4169E1",
  saddlebrown: "8B4513", salmon: "FA8072", sandybrown: "F4A460", seagreen: "2E8B57",
  seashell: "FFF5EE", sienna: "A0522D", silver: "C0C0C0", skyblue: "87CEEB",
  slateblue: "6A5ACD", slategray: "708090", slategrey: "708090", snow: "FFFAFA",
  springgreen: "00FF7F", steelblue: "4682B4", tan: "D2B48C", teal: "008080",
  thistle: "D8BFD8", tomato: "FF6347", turquoise: "40E0D0", violet: "EE82EE",
  wheat: "F5DEB3", white: "FFFFFF", whitesmoke: "F5F5F5", yellow: "FFFF00",
  yellowgreen: "9ACD32",
};
export const NEUTRAL_INPUT_SNAPSHOT: InputSnapshot = Object.freeze({
  mouse: Object.freeze({ x: 0, y: 0 }),
  keys: neutralKeys,
});

interface DrawShape {
  kind: "circle" | "rect" | "line" | "polygon" | "path" | "text" | "image";
  name: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  size?: number;
  width?: number;
  height?: number;
  points?: Array<[number, number]>;
  commands?: PathCommand[];
  text?: string;
  source?: string;
  aspect?: number;
  color: string | object;
  strokeColor?: string | object;
  strokeWidth: number;
  opacity: number;
  fontFamily?: string;
  fontWeight?: number;
  rotation: number;
  scale: number;
  visibleFrom?: number;
  visibleTo?: number;
  scene?: Pick<TimedScene, "start" | "duration" | "fadeIn" | "fadeOut">;
}

export interface RenderOptions {
  transparentBackground?: boolean;
}

type PathCommand =
  | { kind: "move" | "line"; x: number; y: number }
  | { kind: "quadratic"; cx: number; cy: number; x: number; y: number }
  | { kind: "cubic"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { kind: "close" };

interface AnimationTrack {
  name?: string;
  target?: DrawShape;
  property: string;
  value: number;
  line: number;
  column: number;
  start: number;
  duration: number;
  delay: number;
  easing: string;
  repeatPeriod?: number;
}

export function execute(
  canvas: CanvasSurface,
  source: Program | IRProgram,
  time = 0,
  input?: InputSnapshot,
  assets?: AssetMap,
  timeline?: MediaTimeline,
  options: RenderOptions = {},
): number {
  const inputSnapshot = input ?? NEUTRAL_INPUT_SNAPSHOT;
  const program = "format" in source ? source.ast : source;
  const gradients = new Map<string, Extract<Statement, { kind: "gradient" }>>();
  for (const statement of program.statements) {
    if (statement.kind === "gradient") gradients.set(statement.name, statement);
  }
  const frameRateSetup = program.statements.find(
    (statement): statement is Extract<Statement, { kind: "frameRate" }> => statement.kind === "frameRate",
  );
  let frameRate = 60;
  let frameDuration = 1000 / frameRate;
  let frameIndex = Math.floor(time / frameDuration);
  let instructionBudget = 50000;
  let seed = 1;
  let randomState = 1;
  let background: string | null = null;
  const sceneBackgrounds: Array<{ scene: TimedScene; color: string }> = [];
  let totalDuration = 0;
  interface LineFXRecord {
    [field: string]: Value;
  }
  type Value = number | string | boolean | Value[] | LineFXRecord;
  let environments: Map<string, Value>[] = [new Map()];
  const functions = new Map<string, Extract<Statement, { kind: "function" }>>();
  const components = new Map<string, Extract<Statement, { kind: "component" }>>();
  const shapes = new Map<string, DrawShape[]>();
  let mostRecentShape: DrawShape | undefined;
  const groups = new Map<string, DrawShape[]>();
  const layouts = new Map<string, { x: number; y: number; width: number; height: number }>();
  const groupStack: string[] = [];
  const transforms: Array<{ kind: "move" | "rotate" | "scale"; name: string; x?: number; y?: number; value?: number }> = [];
  const tracks: AnimationTrack[] = [];
  const returnFrames: Array<{ returned: boolean; value?: Value }> = [];
  let componentOrigin: { x: number; y: number } | undefined;
  let placementCounter = 0;
  let activeScene: TimedScene | undefined;

  const fail = (
    node: { line: number; column: number },
    message: string,
    suggestion: string,
    code = "LINEFX-R010",
  ): never => {
    const error = new Error(message) as Error & { line: number; column: number; suggestion: string; code: string };
    error.name = "LineFXError";
    error.line = node.line;
    error.column = node.column;
    error.suggestion = suggestion;
    error.code = code;
    throw error;
  };
  const variable = (name: string): Value | undefined => {
    for (let index = environments.length - 1; index >= 0; index--) {
      const scope = environments[index]!;
      if (scope.has(name)) return scope.get(name);
    }
    return undefined;
  };
  const declare = (name: string, value: Value): void => {
    environments[environments.length - 1]!.set(name, value);
  };
  const assign = (name: string, value: Value): void => {
    for (let index = environments.length - 1; index >= 0; index--) {
      const scope = environments[index]!;
      if (scope.has(name)) {
        scope.set(name, value);
        return;
      }
    }
    environments[0]!.set(name, value);
  };
  const listTarget = (name: string, node: { line: number; column: number }): Value[] => {
    const value = variable(name);
    if (!Array.isArray(value)) {
      return fail(node, `The variable "${name}" isn't a list.`, 'Use "let name be [...]" before reading or changing this list.', "LINEFX-R012");
    }
    return value;
  };
  const listIndex = (value: Value, node: { line: number; column: number }, length: number): number => {
    const index = number(value, node, "List index");
    if (!Number.isInteger(index) || index < 0 || index >= length) {
      fail(node, `List index ${index} is outside the list.`, "Use a whole-number index from 0 up to the last element.", "LINEFX-R013");
    }
    return index;
  };
  const dataValueCount = (value: Value): number => {
    if (Array.isArray(value)) {
      return 1 + value.reduce<number>((total, item) => total + dataValueCount(item), 0);
    }
    if (value !== null && typeof value === "object") {
      return 1 + Object.values(value).reduce<number>((total, item) => total + dataValueCount(item), 0);
    }
    return 1;
  };
  const createList = (elements: Value[], node: { line: number; column: number }): Value[] => {
    if (elements.reduce<number>((total, item) => total + dataValueCount(item), 0) > 10000) {
      fail(node, "This list exceeds the safe data budget.", "Use fewer elements or smaller nested lists.", "LINEFX-R014");
    }
    return elements;
  };
  const createRecord = (fields: Array<[string, Value]>, node: { line: number; column: number }): LineFXRecord => {
    const record = Object.create(null) as LineFXRecord;
    for (const [field, value] of fields) record[field] = value;
    if (dataValueCount(record) > 10000) {
      fail(node, "This record exceeds the safe data budget.", "Use fewer fields or smaller nested values.", "LINEFX-R014");
    }
    return record;
  };
  const recordTarget = (name: string, node: { line: number; column: number }): LineFXRecord => {
    const value = variable(name);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return fail(node, `The variable "${name}" isn't a record.`, 'Use "let name be {...}" before reading or changing this record.', "LINEFX-R016");
    }
    return value as LineFXRecord;
  };
  const recordField = (target: Value, field: string, node: { line: number; column: number }): Value => {
    if (!target || typeof target !== "object" || Array.isArray(target)) {
      return fail(node, "This value isn't a record.", "Read a field from a record value.", "LINEFX-R016");
    }
    const record = target as LineFXRecord;
    if (!Object.prototype.hasOwnProperty.call(record, field)) {
      return fail(node, `The record has no field named "${field}".`, "Check the field name or add it to the record literal.", "LINEFX-R015");
    }
    return record[field]!;
  };
  const step = (node: { line: number; column: number }): void => {
    instructionBudget--;
    if (instructionBudget < 0) {
      fail(node, "This program used too many instructions in one frame.", "Reduce the number of loop iterations or recursive calls.", "LINEFX-R001");
    }
  };
  const number = (value: Value, node: { line: number; column: number }, label: string): number => {
    if (typeof value !== "number") {
      return fail(node, `${label} must be a number, not a ${typeof value}.`, "Use a numeric expression here.", "LINEFX-R002");
    }
    if (!Number.isFinite(value)) fail(node, `${label} must be a finite number.`, "Use a finite numeric value.", "LINEFX-R003");
    return value;
  };
  const rangeNumber = (value: Value, node: { line: number; column: number }, label: string, min: number, max: number): number => {
    const result = number(value, node, label);
    if (result < min || result > max) {
      fail(node, `${label} must be from ${min} to ${max}.`, `Use a finite number from ${min} to ${max}.`, "LINEFX-R021");
    }
    return result;
  };
  const parseColor = (value: Value, node: { line: number; column: number }): { r: number; g: number; b: number; a: number } => {
    if (typeof value !== "string") return fail(node, "A color helper received a non-string color.", "Use a named CSS color, hex color, or color constructor result.", "LINEFX-R022");
    const text = value;
    const lower = text.toLowerCase();
    if (lower === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    const named = cssNamedRgb[lower];
    const hex = named ?? (text.startsWith("#") ? text.slice(1) : "");
    if (/^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) {
      const expanded = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
      return {
        r: parseInt(expanded.slice(0, 2), 16),
        g: parseInt(expanded.slice(2, 4), 16),
        b: parseInt(expanded.slice(4, 6), 16),
        a: expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) / 255 : 1,
      };
    }
    return fail(node, `The color "${text}" isn't a supported color value.`, "Use a standard CSS name, a 3/4/6/8-digit hex color, or a color constructor result.", "LINEFX-R022");
  };
  const channelHex = (channel: number): string => Math.round(channel).toString(16).padStart(2, "0");
  const canonicalColor = (r: number, g: number, b: number, a = 1): string =>
    `#${channelHex(r)}${channelHex(g)}${channelHex(b)}${a === 1 ? "" : channelHex(a * 255)}`;
  const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
    const red = r / 255, green = g / 255, blue = b / 255;
    const max = Math.max(red, green, blue), min = Math.min(red, green, blue);
    let hue = 0, saturation = 0;
    const lightness = (max + min) / 2;
    if (max !== min) {
      const delta = max - min;
      saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === red) hue = ((green - blue) / delta + (green < blue ? 6 : 0)) * 60;
      else if (max === green) hue = ((blue - red) / delta + 2) * 60;
      else hue = ((red - green) / delta + 4) * 60;
    }
    return [hue, saturation * 100, lightness * 100];
  };
  const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
    const hue = ((h % 360) + 360) % 360 / 360;
    const saturation = s / 100, lightness = l / 100;
    if (saturation === 0) {
      const channel = lightness * 255;
      return [channel, channel, channel];
    }
    const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
    const p = 2 * lightness - q;
    const hueChannel = (offset: number): number => {
      let t = hue + offset;
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [hueChannel(1 / 3) * 255, hueChannel(0) * 255, hueChannel(-1 / 3) * 255];
  };
  const expression = (node: Expression, depth = 0): Value => {
    switch (node.kind) {
      case "literal":
        return node.value;
      case "time":
        return node.value;
      case "frame":
        return node.value * frameDuration;
      case "input":
        if (node.source === "mouse") return node.axis === "x" ? inputSnapshot.mouse.x : inputSnapshot.mouse.y;
        return inputSnapshot.keys.has(node.key!);
      case "identifier": {
        if (node.name.toLowerCase() === "time") return time;
        if (node.name.toLowerCase() === "frame") return frameIndex;
        const value = variable(node.name);
        if (value !== undefined) return value;
        return node.name;
      }
      case "unary": {
        const value = expression(node.operand, depth);
        if (node.operator === "not") return !value;
        return node.operator === "-" ? -number(value, node, "This expression") : number(value, node, "This expression");
      }
      case "binary": {
        const left = expression(node.left, depth);
        if (node.operator === "and") return Boolean(left) && Boolean(expression(node.right, depth));
        if (node.operator === "or") return Boolean(left) || Boolean(expression(node.right, depth));
        const right = expression(node.right, depth);
        if (node.operator === "+" && (typeof left === "string" || typeof right === "string")) {
          return String(left) + String(right);
        }
        if (["==", "!="].includes(node.operator)) {
          const equal = left === right;
          return node.operator === "==" ? equal : !equal;
        }
        if (["<", "<=", ">", ">="].includes(node.operator)) {
          if (typeof left === "string" && typeof right === "string") {
            if (node.operator === "<") return left < right;
            if (node.operator === "<=") return left <= right;
            if (node.operator === ">") return left > right;
            return left >= right;
          }
          const a = number(left, node, "This comparison");
          const b = number(right, node, "This comparison");
          if (node.operator === "<") return a < b;
          if (node.operator === "<=") return a <= b;
          if (node.operator === ">") return a > b;
          return a >= b;
        }
        const a = number(left, node, "This expression");
        const b = number(right, node, "This expression");
        if (node.operator === "+") return a + b;
        if (node.operator === "-") return a - b;
        if (node.operator === "*") return a * b;
        if (node.operator === "/") {
          if (b === 0) fail(node, "This expression divides by zero.", "Use a non-zero divisor.", "LINEFX-R004");
          return a / b;
        }
        if (node.operator === "%") {
          if (b === 0) fail(node, "This expression divides by zero.", "Use a non-zero divisor.", "LINEFX-R004");
          return a % b;
        }
        return 0;
      }
      case "call":
        return call(node.name, node.arguments, node, depth);
      case "list":
        return createList(node.elements.map((element) => expression(element, depth)), node);
      case "index": {
        const target = expression(node.target, depth);
        if (!Array.isArray(target)) {
          return fail(node, "This value isn't a list.", "Read an index from a list variable.", "LINEFX-R012");
        }
        const index = listIndex(expression(node.index, depth), node, target.length);
        return target[index]!;
      }
      case "record":
        return createRecord(node.fields.map((field) => [field.name, expression(field.value, depth)]), node);
      case "field":
        return recordField(expression(node.target, depth), node.field, node);
    }
  };
  if (frameRateSetup) {
    frameRate = number(expression(frameRateSetup.value), frameRateSetup, "Frame rate");
    frameDuration = 1000 / frameRate;
    frameIndex = Math.floor(time / frameDuration);
  }
  const call = (
    name: string,
    args: Expression[],
    node: { line: number; column: number },
    depth: number,
  ): Value => {
    if (depth >= 128) {
      fail(node, "This function call is too deeply nested.", "Reduce recursive calls or add a base case.", "LINEFX-R005");
    }
    const values = args.map((argument) => expression(argument, depth));
    if (name.toLowerCase() === "random") {
      const minimum = values.length === 2 ? number(values[0]!, node, "Random bounds") : 0;
      const maximum = values.length === 0 ? 1 : number(values[values.length - 1]!, node, "Random bounds");
      return minimum + nextRandom() * (maximum - minimum);
    }
    if (name.toLowerCase() === "noise") {
      return noise(number(values[0]!, node, "Noise input"), values.length > 1 ? number(values[1]!, node, "Noise input") : 0);
    }
    const lower = name.toLowerCase();
    const numeric = (index: number, label: string): number => number(values[index]!, node, label);
    if (lower === "abs") return Math.abs(numeric(0, "Abs input"));
    if (lower === "min") return Math.min(numeric(0, "Min input"), numeric(1, "Min input"));
    if (lower === "max") return Math.max(numeric(0, "Max input"), numeric(1, "Max input"));
    if (lower === "clamp") {
      const value = numeric(0, "Clamp value"), minimum = numeric(1, "Clamp minimum"), maximum = numeric(2, "Clamp maximum");
      if (minimum > maximum) fail(node, "Clamp minimum is greater than its maximum.", "Use a minimum that is no greater than the maximum.", "LINEFX-R021");
      return Math.min(Math.max(value, minimum), maximum);
    }
    if (lower === "floor") return Math.floor(numeric(0, "Floor input"));
    if (lower === "ceil") return Math.ceil(numeric(0, "Ceil input"));
    if (lower === "round") return Math.round(numeric(0, "Round input"));
    if (lower === "sqrt") {
      const value = numeric(0, "Square root input");
      if (value < 0) fail(node, "Square root input must be non-negative.", "Use a finite number from 0 upward.", "LINEFX-R021");
      return Math.sqrt(value);
    }
    if (lower === "sin") return Math.sin(numeric(0, "Sine degrees") * Math.PI / 180);
    if (lower === "cos") return Math.cos(numeric(0, "Cosine degrees") * Math.PI / 180);
    if (lower === "lerp") {
      const t = rangeNumber(values[2]!, node, "Lerp t", 0, 1);
      return numeric(0, "Lerp start") + (numeric(1, "Lerp end") - numeric(0, "Lerp start")) * t;
    }
    if (lower === "rgb") {
      const r = rangeNumber(values[0]!, node, "RGB red", 0, 255), g = rangeNumber(values[1]!, node, "RGB green", 0, 255), b = rangeNumber(values[2]!, node, "RGB blue", 0, 255);
      return canonicalColor(r, g, b);
    }
    if (lower === "hsl") {
      const h = rangeNumber(values[0]!, node, "HSL hue", 0, 360), s = rangeNumber(values[1]!, node, "HSL saturation", 0, 100), l = rangeNumber(values[2]!, node, "HSL lightness", 0, 100);
      const [r, g, b] = hslToRgb(h, s, l);
      return canonicalColor(r, g, b);
    }
    if (lower === "mix" || lower === "lighten" || lower === "darken") {
      const colorA = parseColor(values[0]!, node);
      if (lower === "mix") {
        const colorB = parseColor(values[1]!, node), t = rangeNumber(values[2]!, node, "Mix t", 0, 1);
        return canonicalColor(
          colorA.r + (colorB.r - colorA.r) * t,
          colorA.g + (colorB.g - colorA.g) * t,
          colorA.b + (colorB.b - colorA.b) * t,
          colorA.a + (colorB.a - colorA.a) * t,
        );
      }
      const amount = rangeNumber(values[1]!, node, `${lower === "lighten" ? "Lighten" : "Darken"} amount`, 0, 1);
      const [h, s, l] = rgbToHsl(colorA.r, colorA.g, colorA.b);
      const adjusted = lower === "lighten" ? Math.min(100, l + amount * 100) : Math.max(0, l - amount * 100);
      const [r, g, b] = hslToRgb(h, s, adjusted);
      return canonicalColor(r, g, b, colorA.a);
    }
    const fn = functions.get(name);
    if (!fn) return name;
    const previous = environments;
    environments = [new Map(fn.parameters.map((parameter, index) => [parameter, values[index]!] as const))];
    const frame = { returned: false, value: undefined as Value | undefined };
    returnFrames.push(frame);
    try {
      runStatements(fn.body, depth + 1, 0, "parallel");
    } finally {
      returnFrames.pop();
      environments = previous;
    }
    return frame.value ?? 0;
  };
  const nextRandom = (): number => {
    randomState += 0x6d2b79f5;
    let value = randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const noise = (x: number, y: number): number => {
    const lattice = (ix: number, iy: number): number => {
      let value = Math.imul(ix | 0, 0x1f123bb5) ^ Math.imul(iy | 0, 0x5f356495) ^ (seed | 0);
      value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
      value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
      return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
    };
    const smooth = (value: number): number => value * value * (3 - 2 * value);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const top = lattice(x0, y0) * (1 - fx) + lattice(x0 + 1, y0) * fx;
    const bottom = lattice(x0, y0 + 1) * (1 - fx) + lattice(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
  const position = (value: ShapePosition, layoutName?: string): [number, number] => {
    const layout = layoutName ? layouts.get(layoutName) : undefined;
    if (value.kind === "coordinates") {
      const x = number(expression(value.x), value.x, "X coordinate");
      const y = number(expression(value.y), value.y, "Y coordinate");
      return [
        x + (layout?.x ?? 0) + (componentOrigin?.x ?? 0),
        y + (layout?.y ?? 0) + (componentOrigin?.y ?? 0),
      ];
    }
    const width = layout?.width ?? canvas.width;
    const height = layout?.height ?? canvas.height;
    const anchor: [number, number] = [
      (layout?.x ?? 0) + (value.x === "left" ? 0 : value.x === "right" ? width : width / 2),
      (layout?.y ?? 0) + (value.y === "top" ? 0 : value.y === "bottom" ? height : height / 2),
    ];
    if (!layout && componentOrigin && value.x === "center" && value.y === "center") {
      return [componentOrigin.x, componentOrigin.y];
    }
    return componentOrigin ? [anchor[0] + componentOrigin.x, anchor[1] + componentOrigin.y] : anchor;
  };
  const style = (value: ShapeStyle, kind: string): Pick<DrawShape,
    "color" | "strokeColor" | "strokeWidth" | "opacity" | "fontFamily" | "fontWeight"> => ({
    color: value.color ? String(expression(value.color)) : kind === "line" ? "coral" : "coral",
    strokeColor: value.strokeColor ? String(expression(value.strokeColor)) : kind === "line" ? "coral" : undefined,
    strokeWidth: value.strokeWidth ? number(expression(value.strokeWidth), value.strokeWidth, "Stroke width") : 1,
    opacity: value.opacity ? number(expression(value.opacity), value.opacity, "Opacity") : 1,
    fontFamily: value.fontFamily ?? "sans",
    fontWeight: value.fontWeight ? number(expression(value.fontWeight), value.fontWeight, "Font weight") : 400,
  });
  const addShape = (shape: DrawShape): void => {
    if (activeScene) {
      shape.visibleFrom = Math.max(shape.visibleFrom ?? activeScene.start, activeScene.start);
      shape.visibleTo = Math.min(shape.visibleTo ?? activeScene.start + activeScene.duration,
        activeScene.start + activeScene.duration);
      shape.scene = activeScene;
    }
    const named = shapes.get(shape.name) ?? [];
    named.push(shape);
    shapes.set(shape.name, named);
    mostRecentShape = shape;
    for (const group of groupStack) {
      const members = groups.get(group) ?? [];
      members.push(shape);
      groups.set(group, members);
    }
  };
  const valuesFor = (name: string): DrawShape[] => shapes.get(name) ?? groups.get(name) ?? [];

  const prefixComponentStatement = (statement: Statement, prefix: string): Statement => {
    const localName = (name: string): string => `${prefix}__${name}`;
    const clone = (value: Statement): Statement => prefixComponentStatement(value, prefix);
    const cloneBody = (body: Statement[]): Statement[] => body.map(clone);
    switch (statement.kind) {
      case "circle":
      case "rect":
      case "line":
      case "polygon":
      case "path":
      case "text":
        return { ...statement, name: localName(statement.name) };
      case "group":
        return { ...statement, name: localName(statement.name), body: cloneBody(statement.body) };
      case "move":
      case "rotate":
      case "scale":
        return { ...statement, name: localName(statement.name) };
      case "animate":
        return { ...statement, ...(statement.name ? { name: localName(statement.name) } : {}) };
      case "sequence":
      case "parallel":
      case "loop":
      case "repeat":
      case "function":
      case "for":
        return { ...statement, body: cloneBody(statement.body) };
      case "if":
        return { ...statement, consequent: cloneBody(statement.consequent), alternate: cloneBody(statement.alternate) };
      default:
        return statement;
    }
  };

  const runStatements = (
    statements: Statement[],
    depth: number,
    start: number,
    mode: "sequence" | "parallel",
    repeating = false,
  ): { duration: number; returned: boolean; value?: Value } => {
    environments.push(new Map());
    try {
      let cursor = start;
      let longest = 0;
      for (const statement of statements) {
        step(statement);
        const statementStart = mode === "sequence" ? cursor : start;
        const duration = runStatement(statement, depth, statementStart, repeating);
        longest = Math.max(longest, statementStart - start + duration);
        if (mode === "sequence") cursor += duration;
        const returnFrame = returnFrames[returnFrames.length - 1];
        if (returnFrame?.returned) {
          return { duration: mode === "sequence" ? cursor - start : longest, returned: true, value: returnFrame.value };
        }
      }
      return { duration: mode === "sequence" ? cursor - start : longest, returned: false };
    } finally {
      environments.pop();
    }
  };
  const runStatement = (statement: Statement, depth: number, start: number, repeating: boolean): number => {
    switch (statement.kind) {
      case "canvas":
        return 0;
      case "layout": {
        const [x, y] = position(statement.position);
        const width = number(expression(statement.width, depth), statement.width, "Layout width");
        const height = number(expression(statement.height, depth), statement.height, "Layout height");
        if (width <= 0 || height <= 0) {
          fail(statement, "Layout width and height must be greater than zero.",
            "Use positive dimensions for the layout region.", "LINEFX-R023");
        }
        layouts.set(statement.name, { x, y, width, height });
        return 0;
      }
      case "font":
        return 0;
      case "gradient":
        return 0;
      case "frameRate":
        return 0;
      case "background":
        if (activeScene) {
          sceneBackgrounds.push({ scene: activeScene, color: String(expression(statement.color, depth)) });
        } else {
          background = String(expression(statement.color, depth));
        }
        return 0;
      case "duration":
      case "clip":
      case "audio":
      case "transition":
        return 0;
      case "scene": {
        const scene = timeline?.scenes.find((item) => item.name === statement.name);
        if (!scene) return 0;
        const previousScene = activeScene;
        activeScene = scene;
        try {
          runStatements(statement.body, depth, scene.start, "parallel", repeating);
        } finally {
          activeScene = previousScene;
        }
        return scene.duration;
      }
      case "seed":
        seed = number(expression(statement.value, depth), statement, "Seed");
        randomState = seed | 0;
        return 0;
      case "let":
        declare(statement.name, expression(statement.value, depth));
        return 0;
      case "set":
        assign(statement.name, expression(statement.value, depth));
        return 0;
      case "setIndex": {
        const target = listTarget(statement.name, statement);
        const index = listIndex(expression(statement.index, depth), statement.index, target.length);
        target[index] = expression(statement.value, depth);
        return 0;
      }
      case "setField": {
        const target = recordTarget(statement.name, statement);
        if (!Object.prototype.hasOwnProperty.call(target, statement.field)) {
          fail(statement, `The record has no field named "${statement.field}".`, "Check the field name or add it to the record literal.", "LINEFX-R015");
        }
        const added = expression(statement.value, depth);
        const oldCount = dataValueCount(target[statement.field]!);
        const nextCount = dataValueCount(target) - oldCount + dataValueCount(added);
        if (nextCount > 10000) {
          fail(statement, "This record exceeds the safe data budget.", "Use a smaller nested value.", "LINEFX-R014");
        }
        target[statement.field] = added;
        return 0;
      }
      case "add": {
        const target = listTarget(statement.name, statement);
        const added = expression(statement.value, depth);
        if (target.length >= 10000 || dataValueCount(added) + dataValueCount(target) > 10000) {
          fail(statement, "This list exceeds the safe data budget.", "Use a smaller list or remove elements before adding more.", "LINEFX-R014");
        }
        target.push(added);
        return 0;
      }
      case "circle": {
        const [x, y] = position(statement.position, statement.layout);
        addShape({ kind: "circle", name: statement.name, x, y,
          size: number(expression(statement.size, depth), statement.size, "Circle size"),
          ...style(statement.style, "circle"), rotation: 0, scale: 1 });
        return 0;
      }
      case "rect": {
        const [x, y] = position(statement.position, statement.layout);
        addShape({ kind: "rect", name: statement.name, x, y,
          width: number(expression(statement.width, depth), statement.width, "Rectangle width"),
          height: number(expression(statement.height, depth), statement.height, "Rectangle height"),
          ...style(statement.style, "rect"), rotation: 0, scale: 1 });
        return 0;
      }
      case "line": {
        const [x, y] = position(statement.from, statement.layout);
        const [x2, y2] = position(statement.to, statement.layout);
        addShape({ kind: "line", name: statement.name, x, y, x2, y2,
          ...style(statement.style, "line"), rotation: 0, scale: 1 });
        return 0;
      }
      case "polygon": {
        const [x, y] = position(statement.position, statement.layout);
        addShape({ kind: "polygon", name: statement.name, x, y,
          points: statement.points.map(([px, py]) => [
            number(expression(px, depth), px, "Polygon point"),
            number(expression(py, depth), py, "Polygon point"),
          ]),
          ...style(statement.style, "polygon"), rotation: 0, scale: 1 });
        return 0;
      }
      case "path": {
        const [x, y] = position(statement.position, statement.layout);
        const commands = statement.commands.map((command): PathCommand => {
          if (command.kind === "close") return { kind: "close" };
          if (command.kind === "move" || command.kind === "line") {
            return { kind: command.kind,
              x: number(expression(command.x, depth), command.x, "Path X"),
              y: number(expression(command.y, depth), command.y, "Path Y") };
          }
          if (command.kind === "quadratic") {
            return { kind: "quadratic",
              cx: number(expression(command.cx, depth), command.cx, "Quadratic control X"),
              cy: number(expression(command.cy, depth), command.cy, "Quadratic control Y"),
              x: number(expression(command.x, depth), command.x, "Path X"),
              y: number(expression(command.y, depth), command.y, "Path Y") };
          }
          if (command.kind !== "cubic") throw new Error("Invalid path command");
          return { kind: "cubic",
            c1x: number(expression(command.c1x, depth), command.c1x, "Cubic control X"),
            c1y: number(expression(command.c1y, depth), command.c1y, "Cubic control Y"),
            c2x: number(expression(command.c2x, depth), command.c2x, "Cubic control X"),
            c2y: number(expression(command.c2y, depth), command.c2y, "Cubic control Y"),
            x: number(expression(command.x, depth), command.x, "Path X"),
            y: number(expression(command.y, depth), command.y, "Path Y") };
        });
        addShape({ kind: "path", name: statement.name, x, y, commands,
          ...style(statement.style, "path"), rotation: 0, scale: 1 });
        return 0;
      }
      case "text": {
        const [x, y] = position(statement.position, statement.layout);
        addShape({ kind: "text", name: statement.name, x, y, text: statement.text,
          size: number(expression(statement.size, depth), statement.size, "Text size"),
          ...(statement.from ? { visibleFrom: number(expression(statement.from, depth), statement.from, "Caption start") } : {}),
          ...(statement.to ? { visibleTo: number(expression(statement.to, depth), statement.to, "Caption end") } : {}),
          ...style(statement.style, "text"), rotation: 0, scale: 1 });
        return 0;
      }
      case "image": {
        const [x, y] = position(statement.position, statement.layout);
        const source = statement.source.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
        const dataUrl = assets?.[source];
        if (!dataUrl) {
          fail(statement, `The image asset "${source}" isn't available.`, "Add the local raster file to the project asset map.", "LINEFX-R020");
        }
        addShape({ kind: "image", name: statement.name, x, y, source: dataUrl,
          width: number(expression(statement.width, depth), statement.width, "Image width"),
          height: number(expression(statement.height, depth), statement.height, "Image height"),
          aspect: 1, color: "", strokeWidth: 1, opacity: 1, rotation: 0, scale: 1 });
        return 0;
      }
      case "move":
        transforms.push({ kind: "move", name: statement.name,
          x: number(expression(statement.x!), statement, "X movement"),
          y: number(expression(statement.y!), statement, "Y movement") });
        return 0;
      case "rotate":
      case "scale":
        transforms.push({ kind: statement.kind, name: statement.name,
          value: number(expression(statement.value!), statement, statement.kind === "rotate" ? "Rotation" : "Scale") });
        return 0;
      case "animate": {
        const duration = Math.max(0, number(expression(statement.duration, depth), statement.duration, "Animation duration"));
        const delay = statement.delay ? Math.max(0, number(expression(statement.delay, depth), statement.delay, "Animation delay")) : 0;
        const target = number(expression(statement.value, depth), statement.value, "Animation target");
        if (!statement.name && !mostRecentShape) {
          fail(statement, "There's no earlier shape for this animation to target.", "Draw a shape first, or name the shape after animate.", "LINEFX-R009");
        }
        tracks.push({ ...(statement.name ? { name: statement.name } : { target: mostRecentShape! }), property: statement.property,
          value: target, line: statement.line, column: statement.column,
          start, duration, delay, easing: statement.easing, ...(repeating ? { repeatPeriod: 1000 } : {}) });
        totalDuration = Math.max(totalDuration, start + delay + duration);
        return delay + duration;
      }
      case "sequence":
        return runStatements(statement.body, depth, start, "sequence", repeating).duration;
      case "parallel":
        return runStatements(statement.body, depth, start, "parallel", repeating).duration;
      case "group":
        groupStack.push(statement.name);
        {
          const duration = runStatements(statement.body, depth, start, "parallel", repeating).duration;
          groupStack.pop();
          return duration;
        }
      case "loop": {
        const firstTrack = tracks.length;
        if (!statement.count) {
          const duration = runStatements(statement.body, depth, start, "sequence", true).duration || 1000;
          for (const track of tracks.slice(firstTrack)) track.repeatPeriod = duration;
          totalDuration = Infinity;
          return Infinity;
        }
        const count = Math.floor(number(expression(statement.count, depth), statement.count, "Loop count"));
        if (count < 0 || count > 10000) fail(statement, "This loop count is outside the safe range.", "Use a count from 0 to 10,000.", "LINEFX-R011");
        let duration = 0;
        for (let index = 0; index < count; index++) {
          step(statement);
          const result = runStatements(statement.body, depth, start + duration, "parallel", repeating);
          duration += result.duration;
        }
        return duration;
      }
      case "if":
        return runStatements(expression(statement.condition, depth) ? statement.consequent : statement.alternate,
          depth, start, "parallel", repeating).duration;
      case "repeat": {
        const count = Math.floor(number(expression(statement.count, depth), statement.count, "Repeat count"));
        if (count < 0 || count > 10000) fail(statement, "This repeat count is outside the safe range.", "Use a count from 0 to 10,000.", "LINEFX-R011");
        for (let index = 0; index < count; index++) {
          step(statement);
          runStatements(statement.body, depth, start, "parallel", repeating);
        }
        return 0;
      }
      case "for": {
        const first = number(expression(statement.start, depth), statement.start, "For-loop start");
        const last = number(expression(statement.end, depth), statement.end, "For-loop end");
        const increment = number(expression(statement.step, depth), statement.step, "For-loop step");
        if (increment === 0) fail(statement, "A for-loop step can't be zero.", "Use a positive or negative step so the loop can advance.", "LINEFX-R011");
        environments.push(new Map());
        try {
          for (let value = first, iterations = 0;
            increment > 0 ? value <= last : value >= last;
            value += increment, iterations++) {
            if (iterations >= 10000) fail(statement, "This for-loop exceeded its safe iteration limit.", "Use a smaller range or a larger step.", "LINEFX-R011");
            step(statement);
            declare(statement.name, value);
            runStatements(statement.body, depth, start, "parallel", repeating);
          }
        } finally {
          environments.pop();
        }
        return 0;
      }
      case "function":
        return 0;
      case "component":
        return 0;
      case "import":
      case "export":
        return 0;
      case "place": {
        const component = components.get(statement.component);
        if (!component) return 0;
        const values = statement.arguments.map((argument) => expression(argument, depth));
        const x = number(expression(statement.x, depth), statement.x, "Placement X");
        const y = number(expression(statement.y, depth), statement.y, "Placement Y");
        const previousEnvironments = environments;
        const previousOrigin = componentOrigin;
        environments = [new Map(component.parameters.map((parameter, index) => [parameter, values[index]!] as const))];
        componentOrigin = { x, y };
        groupStack.push(statement.name);
        try {
          placementCounter++;
          const prefix = `${statement.name}__${placementCounter}`;
          const body = component.body.map((item) => prefixComponentStatement(item, prefix));
          runStatements(body, depth + 1, start, "parallel", repeating);
        } finally {
          groupStack.pop();
          componentOrigin = previousOrigin;
          environments = previousEnvironments;
        }
        return 0;
      }
      case "call":
        call(statement.name, statement.arguments, statement, depth);
        return 0;
      case "return":
        if (returnFrames.length > 0) {
          const frame = returnFrames[returnFrames.length - 1]!;
          frame.returned = true;
          frame.value = statement.value ? expression(statement.value, depth) : undefined;
        }
        return 0;
    }
  };

  const canvasSetup = program.statements.find(
    (statement): statement is Extract<Statement, { kind: "canvas" }> => statement.kind === "canvas",
  );
  if (!canvasSetup) {
    return fail({ line: 1, column: 1 }, "This program doesn't set up a canvas.", "Add a line such as: canvas 640 640", "LINEFX-R006");
  }
  const width = number(expression(canvasSetup.width), canvasSetup, "Canvas width");
  const height = number(expression(canvasSetup.height), canvasSetup, "Canvas height");
  if (width < 1 || height < 1 || width > 8192 || height > 8192) {
    fail(canvasSetup, "Canvas dimensions must be between 1 and 8192 pixels.", "Use a positive width and height no larger than 8192.", "LINEFX-R007");
  }
  const actualWidth = Math.round(width);
  const actualHeight = Math.round(height);
  if (canvas.width !== actualWidth) canvas.width = actualWidth;
  if (canvas.height !== actualHeight) canvas.height = actualHeight;
  const context = canvas.getContext("2d") ??
    fail(canvasSetup, "This browser couldn't create a 2D canvas.", "Try another browser or refresh the playground.", "LINEFX-R008");

  const hoistFunctions = (statements: Statement[]): void => {
    for (const statement of statements) {
      if (statement.kind === "function") functions.set(statement.name, statement);
      if (statement.kind === "sequence" || statement.kind === "parallel" ||
          statement.kind === "group" || statement.kind === "loop" ||
          statement.kind === "repeat" || statement.kind === "for" ||
          statement.kind === "function") {
        hoistFunctions(statement.body);
      } else if (statement.kind === "if") {
        hoistFunctions(statement.consequent);
        hoistFunctions(statement.alternate);
      }
    }
  };
  hoistFunctions(program.statements);
  const hoistComponents = (statements: Statement[]): void => {
    for (const statement of statements) {
      if (statement.kind === "component") components.set(statement.name, statement);
    }
  };
  hoistComponents(program.statements);
  const runResult = runStatements(program.statements, 0, 0, "parallel");
  totalDuration = Math.max(totalDuration, runResult.duration);
  if (timeline) totalDuration = Math.max(totalDuration, timeline.duration);

  for (const transform of transforms) {
    for (const shape of valuesFor(transform.name)) {
      if (transform.kind === "move") {
        shape.x += transform.x!;
        shape.y += transform.y!;
        if (shape.x2 !== undefined) shape.x2 += transform.x!;
        if (shape.y2 !== undefined) shape.y2 += transform.y!;
      } else if (transform.kind === "rotate") {
        shape.rotation += transform.value!;
      } else {
        shape.scale *= transform.value!;
      }
    }
  }
  for (const track of tracks) {
    const targets = track.target ? [track.target] : track.name ? valuesFor(track.name) : [];
    for (const shape of targets) {
      const initial = getAnimatedValue(shape, track.property);
      if (initial === undefined) {
        return fail(track, `The "${track.property}" property isn't numeric on "${track.name ?? shape.name}".`, "Animate a numeric property such as x, y, size, opacity, or scale.", "LINEFX-R010");
      }
      const relativeTime = time - track.start;
      if (relativeTime < 0) continue;
      const elapsed = track.repeatPeriod
        ? (relativeTime % track.repeatPeriod) - track.delay
        : relativeTime - track.delay;
      if (elapsed < 0) continue;
      const progress = track.duration === 0 ? 1 : Math.min(1, elapsed / track.duration);
      setAnimatedValue(shape, track.property, initial + (track.value - initial) * ease(track.easing, progress));
    }
  }

  context.clearRect(0, 0, actualWidth, actualHeight);
  if (background !== null && !options.transparentBackground) {
    context.fillStyle = background;
    context.fillRect(0, 0, actualWidth, actualHeight);
  }
  if (!options.transparentBackground) {
    for (const item of sceneBackgrounds) {
      if (time < item.scene.start || time >= item.scene.start + item.scene.duration) continue;
      let opacity = 1;
      if (item.scene.fadeIn && time < item.scene.start + item.scene.fadeIn) {
        opacity = Math.max(0, (time - item.scene.start) / item.scene.fadeIn);
      }
      const sceneEnd = item.scene.start + item.scene.duration;
      if (item.scene.fadeOut && time >= sceneEnd - item.scene.fadeOut) {
        opacity = Math.min(opacity, Math.max(0, (sceneEnd - time) / item.scene.fadeOut));
      }
      context.save();
      context.globalAlpha = opacity;
      context.fillStyle = item.color;
      context.fillRect(0, 0, actualWidth, actualHeight);
      context.restore();
    }
  }
  for (const shapeList of shapes.values()) {
    for (const shape of shapeList) {
      if ((shape.visibleFrom !== undefined && time < shape.visibleFrom) ||
          (shape.visibleTo !== undefined && time >= shape.visibleTo)) continue;
      let sceneOpacity = 1;
      if (shape.scene?.fadeIn && time < shape.scene.start + shape.scene.fadeIn) {
        sceneOpacity = Math.min(sceneOpacity, Math.max(0, (time - shape.scene.start) / shape.scene.fadeIn));
      }
      const sceneEnd = shape.scene ? shape.scene.start + shape.scene.duration : 0;
      if (shape.scene?.fadeOut && time >= sceneEnd - shape.scene.fadeOut) {
        sceneOpacity = Math.min(sceneOpacity, Math.max(0, (sceneEnd - time) / shape.scene.fadeOut));
      }
      draw(context, shape, sceneOpacity);
    }
  }
  return totalDuration;

  function ease(kind: string, value: number): number {
    if (kind === "ease in") return value * value;
    if (kind === "ease out") return 1 - (1 - value) * (1 - value);
    if (kind === "ease in out") return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
    if (kind === "back") return 1 + 2.70158 * Math.pow(value - 1, 3) + 1.70158 * Math.pow(value - 1, 2);
    if (kind === "bounce") {
      const n = 7.5625;
      const d = 2.75;
      if (value < 1 / d) return n * value * value;
      if (value < 2 / d) return n * (value -= 1.5 / d) * value + 0.75;
      if (value < 2.5 / d) return n * (value -= 2.25 / d) * value + 0.9375;
      return n * (value -= 2.625 / d) * value + 0.984375;
    }
    return value;
  }

  function getAnimatedValue(shape: DrawShape, property: string): number | undefined {
    if (property === "x" || property === "y" || property === "size" || property === "width" ||
        property === "height" || property === "opacity" || property === "rotation" || property === "scale") {
      const value = shape[property];
      return typeof value === "number" ? value : undefined;
    }
    return undefined;
  }

  function setAnimatedValue(shape: DrawShape, property: string, value: number): void {
    if (property === "x" || property === "y" || property === "size" || property === "width" ||
        property === "height" || property === "opacity" || property === "rotation" || property === "scale") {
      shape[property] = value;
    }
  }

  function draw(ctx: Canvas2DContext, shape: DrawShape, opacityFactor = 1): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, shape.opacity * opacityFactor));
    ctx.translate(shape.x, shape.y);
    ctx.rotate(shape.rotation * Math.PI / 180);
    ctx.scale(shape.scale, shape.scale);
    ctx.fillStyle = resolvePaint(ctx, shape, shape.color);
    ctx.strokeStyle = shape.strokeColor ? resolvePaint(ctx, shape, shape.strokeColor) : shape.color;
    ctx.lineWidth = shape.strokeWidth;
    ctx.beginPath();
    if (shape.kind === "circle") {
      ctx.arc(0, 0, Math.max(0, shape.size! / 2), 0, Math.PI * 2);
      if (shape.color) ctx.fill();
      if (shape.strokeColor) ctx.stroke();
    } else if (shape.kind === "rect") {
      ctx.rect(-shape.width! / 2, -shape.height! / 2, shape.width!, shape.height!);
      ctx.fill();
      if (shape.strokeColor) ctx.stroke();
    } else if (shape.kind === "line") {
      ctx.moveTo(0, 0);
      ctx.lineTo(shape.x2! - shape.x, shape.y2! - shape.y);
      ctx.stroke();
    } else if (shape.kind === "polygon") {
      shape.points!.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      if (shape.strokeColor) ctx.stroke();
    } else if (shape.kind === "path") {
      for (const command of shape.commands!) {
        if (command.kind === "move") ctx.moveTo(command.x, command.y);
        else if (command.kind === "line") ctx.lineTo(command.x, command.y);
        else if (command.kind === "quadratic") ctx.quadraticCurveTo(command.cx, command.cy, command.x, command.y);
        else if (command.kind === "cubic") ctx.bezierCurveTo(command.c1x, command.c1y, command.c2x, command.c2y, command.x, command.y);
        else ctx.closePath();
      }
      ctx.fill("nonzero");
      if (shape.strokeColor) ctx.stroke();
    } else if (shape.kind === "image") {
      const cache = (canvas as CanvasSurface & {
        __linefxImageCache?: Map<string, { image: unknown; loaded: boolean; aspect: number }>;
      }).__linefxImageCache ??= new Map();
      let entry = cache.get(shape.source!);
      if (!entry) {
        const ImageConstructor = (globalThis as { Image?: new () => {
          src: string;
          complete: boolean;
          naturalWidth: number;
          naturalHeight: number;
          onload: (() => void) | null;
        } }).Image;
        if (!ImageConstructor) return;
        const image = new ImageConstructor();
        entry = { image, loaded: false, aspect: 1 };
        cache.set(shape.source!, entry);
        image.onload = () => {
          entry!.loaded = true;
          entry!.aspect = image.naturalWidth > 0 && image.naturalHeight > 0
            ? image.naturalWidth / image.naturalHeight : 1;
          draw(ctx, shape);
        };
        image.src = shape.source!;
      }
      if (!entry.loaded) return;
      shape.aspect = entry.aspect;
      const width = Math.max(0, shape.width!);
      const height = Math.max(0, shape.height!);
      const drawWidth = entry.aspect >= width / height ? width : height * entry.aspect;
      const drawHeight = entry.aspect >= width / height ? width / entry.aspect : height;
      ctx.drawImage(entry.image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    } else {
      const fontFamily = shape.fontFamily ?? "sans";
      const builtinFamily = fontFamily.toLowerCase();
      const family = builtinFamily === "sans" ? "sans-serif"
        : builtinFamily === "serif" ? "serif"
          : builtinFamily === "mono" ? "monospace"
            : `"${fontFamily.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\n/g, "\\a ").replace(/\r/g, "\\d ")}"`;
      ctx.font = `${shape.fontWeight ?? 400} ${shape.size}px ${family}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(shape.text!, 0, 0);
      if (shape.strokeColor) ctx.strokeText(shape.text!, 0, 0);
    }
    ctx.restore();
  }

  function bounds(ctx: Canvas2DContext, shape: DrawShape): { minX: number; minY: number; maxX: number; maxY: number } {
    if (shape.kind === "circle") {
      const radius = Math.max(0, shape.size! / 2);
      return { minX: -radius, minY: -radius, maxX: radius, maxY: radius };
    }
    if (shape.kind === "rect") {
      return { minX: -shape.width! / 2, minY: -shape.height! / 2,
        maxX: shape.width! / 2, maxY: shape.height! / 2 };
    }
    if (shape.kind === "line") {
      const x = shape.x2! - shape.x;
      const y = shape.y2! - shape.y;
      return { minX: Math.min(0, x), minY: Math.min(0, y), maxX: Math.max(0, x), maxY: Math.max(0, y) };
    }
    if (shape.kind === "polygon") {
      const xs = shape.points!.map(([x]) => x);
      const ys = shape.points!.map(([, y]) => y);
      return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
    }
    if (shape.kind === "path") {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const command of shape.commands!) {
        if (command.kind === "close") continue;
        if (command.kind === "move" || command.kind === "line") {
          xs.push(command.x); ys.push(command.y);
        } else if (command.kind === "quadratic") {
          xs.push(command.cx, command.x); ys.push(command.cy, command.y);
        } else if (command.kind === "cubic") {
          xs.push(command.c1x, command.c2x, command.x); ys.push(command.c1y, command.c2y, command.y);
        } else {
          xs.push(command.x); ys.push(command.y);
        }
      }
      return { minX: Math.min(...xs, 0), minY: Math.min(...ys, 0),
        maxX: Math.max(...xs, 0), maxY: Math.max(...ys, 0) };
    }
    const width = ctx.measureText?.(shape.text!)?.width ?? shape.text!.length * shape.size! * 0.6;
    return { minX: -width / 2, minY: -shape.size! / 2, maxX: width / 2, maxY: shape.size! / 2 };
  }

  function resolvePaint(ctx: Canvas2DContext, shape: DrawShape, paint: string | object): string | object {
    if (typeof paint !== "string") return paint;
    const definition = gradients.get(paint);
    if (!definition) return paint;
    const box = bounds(ctx, shape);
    const width = box.maxX - box.minX;
    const height = box.maxY - box.minY;
    const mapX = (value: number): number => box.minX + value * width;
    const mapY = (value: number): number => box.minY + value * height;
    const normalized = (value: Value, node: { line: number; column: number }, label: string): number => {
      const result = number(value, node, label);
      if (!Number.isFinite(result) || result < 0 || result > 1) {
        fail(node, `${label} must be a finite number from 0 to 1.`, "Use a normalized value from 0 to 1.", "LINEFX-R019");
      }
      return result;
    };
    const canvasGradient = definition.type === "linear"
      ? ctx.createLinearGradient(
          mapX(normalized(expression(definition.from!.x), definition.from!.x, "Gradient X")),
          mapY(normalized(expression(definition.from!.y), definition.from!.y, "Gradient Y")),
          mapX(normalized(expression(definition.to!.x), definition.to!.x, "Gradient X")),
          mapY(normalized(expression(definition.to!.y), definition.to!.y, "Gradient Y")))
      : (() => {
          const cx = mapX(normalized(expression(definition.at!.x), definition.at!.x, "Gradient X"));
          const cy = mapY(normalized(expression(definition.at!.y), definition.at!.y, "Gradient Y"));
          const radius = normalized(expression(definition.radius!), definition.radius!, "Gradient radius");
          return ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * Math.min(width, height));
        })();
    const stops = definition.stops.map((stop) => {
      const offset = number(expression(stop.offset), stop.offset, "Gradient stop offset");
      if (!Number.isFinite(offset) || offset < 0 || offset > 1) {
        fail(stop.offset, "A gradient stop offset must be a finite number from 0 to 1.", "Use an offset such as 0, 0.5, or 1.", "LINEFX-R017");
      }
      return { offset, color: String(expression(stop.color)) };
    }).sort((a, b) => a.offset - b.offset);
    for (const stop of stops) {
      try {
        canvasGradient.addColorStop(stop.offset, stop.color);
      } catch {
        fail(definition, `The gradient stop color "${stop.color}" isn't a valid canvas color.`, "Use a named color or a quoted 3- or 6-digit hex color.", "LINEFX-R018");
      }
    }
    return canvasGradient;
  }
}
