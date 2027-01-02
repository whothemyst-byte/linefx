export interface Location {
  line: number;
  column: number;
}

export interface Program {
  statements: Statement[];
}

export type Statement =
  | CanvasStatement
  | LayoutStatement
  | FontStatement
  | GradientStatement
  | FrameRateStatement
  | DurationStatement
  | SceneStatement
  | ClipStatement
  | AudioStatement
  | TransitionStatement
  | BackgroundStatement
  | SeedStatement
  | LetStatement
  | SetStatement
  | SetIndexStatement
  | SetFieldStatement
  | AddStatement
  | CircleStatement
  | RectStatement
  | LineStatement
  | PolygonStatement
  | PathStatement
  | TextStatement
  | ImageStatement
  | TransformStatement
  | AnimateStatement
  | SequenceStatement
  | ParallelStatement
  | LoopStatement
  | GroupStatement
  | IfStatement
  | RepeatStatement
  | ForStatement
  | FunctionStatement
  | CallStatement
  | ReturnStatement
  | ComponentStatement
  | PlaceStatement
  | ImportStatement
  | ExportStatement;

interface BaseStatement extends Location {}

export interface CanvasStatement extends BaseStatement {
  kind: "canvas";
  width: Expression;
  height: Expression;
}

export interface LayoutStatement extends BaseStatement {
  kind: "layout";
  name: string;
  position: ShapePosition;
  width: Expression;
  height: Expression;
}

export interface FontStatement extends BaseStatement {
  kind: "font";
  family: string;
  weight: number;
  source: string;
}

export interface GradientStop extends Location {
  offset: Expression;
  color: Expression;
}

export interface GradientStatement extends BaseStatement {
  kind: "gradient";
  name: string;
  type: "linear" | "radial";
  from?: { x: Expression; y: Expression };
  to?: { x: Expression; y: Expression };
  at?: { x: Expression; y: Expression };
  radius?: Expression;
  stops: GradientStop[];
}

export interface FrameRateStatement extends BaseStatement {
  kind: "frameRate";
  value: Expression;
}

export interface DurationStatement extends BaseStatement {
  kind: "duration";
  value: Expression;
}

export interface SceneStatement extends BaseStatement {
  kind: "scene";
  name: string;
  duration: Expression;
  body: Statement[];
}

export interface ClipStatement extends BaseStatement {
  kind: "clip";
  name: string;
  source: string;
  trimStart: Expression;
  trimEnd: Expression;
  volume?: Expression;
  muted?: boolean;
}

export interface AudioStatement extends BaseStatement {
  kind: "audio";
  name: string;
  source: string;
  at: Expression;
  volume: Expression;
  trimStart?: Expression;
  trimEnd?: Expression;
}

export interface TransitionStatement extends BaseStatement {
  kind: "transition";
  from: string;
  to: string;
  type: "fade";
  duration: Expression;
}

export interface BackgroundStatement extends BaseStatement {
  kind: "background";
  color: Expression;
}

export interface SeedStatement extends BaseStatement {
  kind: "seed";
  value: Expression;
}

export interface LetStatement extends BaseStatement {
  kind: "let";
  name: string;
  value: Expression;
}

export interface SetStatement extends BaseStatement {
  kind: "set";
  name: string;
  value: Expression;
}

export interface SetIndexStatement extends BaseStatement {
  kind: "setIndex";
  name: string;
  index: Expression;
  value: Expression;
}

export interface SetFieldStatement extends BaseStatement {
  kind: "setField";
  name: string;
  field: string;
  value: Expression;
}

export interface AddStatement extends BaseStatement {
  kind: "add";
  value: Expression;
  name: string;
}

export interface Position {
  kind: "anchor";
  x: "left" | "center" | "right";
  y: "top" | "center" | "bottom";
}

export interface Coordinates {
  kind: "coordinates";
  x: Expression;
  y: Expression;
}

export type ShapePosition = Position | Coordinates;

export interface ShapeStyle {
  color?: Expression;
  strokeColor?: Expression;
  strokeWidth?: Expression;
  opacity?: Expression;
  fontFamily?: string;
  fontWeight?: Expression;
}

interface BaseShapeStatement extends BaseStatement {
  name: string;
  layout?: string;
  position: ShapePosition;
  style: ShapeStyle;
}

export interface CircleStatement extends BaseShapeStatement {
  kind: "circle";
  size: Expression;
}

export interface RectStatement extends BaseShapeStatement {
  kind: "rect";
  width: Expression;
  height: Expression;
}

export interface LineStatement extends BaseStatement {
  kind: "line";
  name: string;
  layout?: string;
  from: ShapePosition;
  to: ShapePosition;
  style: ShapeStyle;
}

export interface PolygonStatement extends BaseShapeStatement {
  kind: "polygon";
  points: Array<[Expression, Expression]>;
}

export type PathCommand =
  | { kind: "move" | "line"; line: number; column: number; x: Expression; y: Expression }
  | { kind: "quadratic"; line: number; column: number; cx: Expression; cy: Expression; x: Expression; y: Expression }
  | { kind: "cubic"; line: number; column: number; c1x: Expression; c1y: Expression; c2x: Expression; c2y: Expression; x: Expression; y: Expression }
  | { kind: "close"; line: number; column: number };

export interface PathStatement extends BaseShapeStatement {
  kind: "path";
  commands: PathCommand[];
}

export interface TextStatement extends BaseShapeStatement {
  kind: "text";
  text: string;
  size: Expression;
  from?: Expression;
  to?: Expression;
}

export interface ImageStatement extends BaseStatement {
  kind: "image";
  name: string;
  layout?: string;
  source: string;
  position: ShapePosition;
  width: Expression;
  height: Expression;
}

export interface TransformStatement extends BaseStatement {
  kind: "move" | "rotate" | "scale";
  name: string;
  x?: Expression;
  y?: Expression;
  value?: Expression;
}

export interface AnimateStatement extends BaseStatement {
  kind: "animate";
  name?: string;
  property: string;
  value: Expression;
  duration: Expression;
  delay?: Expression;
  easing: "linear" | "ease in" | "ease out" | "ease in out" | "back" | "bounce";
}

export interface SequenceStatement extends BaseStatement {
  kind: "sequence";
  body: Statement[];
}

export interface ParallelStatement extends BaseStatement {
  kind: "parallel";
  body: Statement[];
}

export interface LoopStatement extends BaseStatement {
  kind: "loop";
  count?: Expression;
  body: Statement[];
}

export interface GroupStatement extends BaseStatement {
  kind: "group";
  name: string;
  body: Statement[];
}

export interface IfStatement extends BaseStatement {
  kind: "if";
  condition: Expression;
  consequent: Statement[];
  alternate: Statement[];
}

export interface RepeatStatement extends BaseStatement {
  kind: "repeat";
  count: Expression;
  body: Statement[];
}

export interface ForStatement extends BaseStatement {
  kind: "for";
  name: string;
  start: Expression;
  end: Expression;
  step: Expression;
  body: Statement[];
}

export interface FunctionStatement extends BaseStatement {
  kind: "function";
  name: string;
  parameters: string[];
  body: Statement[];
}

export interface CallStatement extends BaseStatement {
  kind: "call";
  name: string;
  arguments: Expression[];
}

export interface ReturnStatement extends BaseStatement {
  kind: "return";
  value?: Expression;
}

export interface ComponentStatement extends BaseStatement {
  kind: "component";
  name: string;
  parameters: string[];
  body: Statement[];
}

export interface PlaceStatement extends BaseStatement {
  kind: "place";
  component: string;
  arguments: Expression[];
  name: string;
  x: Expression;
  y: Expression;
}

export interface ImportStatement extends BaseStatement {
  kind: "import";
  names: string[];
  source: string;
}

export interface ExportStatement extends BaseStatement {
  kind: "export";
  names: string[];
}

export type Expression =
  | LiteralExpression
  | TimeExpression
  | FrameExpression
  | InputExpression
  | IdentifierExpression
  | UnaryExpression
  | BinaryExpression
  | CallExpression
  | ListExpression
  | IndexExpression
  | RecordExpression
  | FieldExpression;

export interface LiteralExpression extends Location {
  kind: "literal";
  value: number | string | boolean;
}

export interface TimeExpression extends Location {
  kind: "time";
  value: number;
}

export interface FrameExpression extends Location {
  kind: "frame";
  value: number;
}

export interface InputExpression extends Location {
  kind: "input";
  source: "mouse" | "key";
  axis?: "x" | "y";
  key?: string;
}

export interface IdentifierExpression extends Location {
  kind: "identifier";
  name: string;
}

export interface UnaryExpression extends Location {
  kind: "unary";
  operator: "-" | "+" | "not";
  operand: Expression;
}

export interface BinaryExpression extends Location {
  kind: "binary";
  operator: string;
  left: Expression;
  right: Expression;
}

export interface CallExpression extends Location {
  kind: "call";
  name: string;
  arguments: Expression[];
}

export interface ListExpression extends Location {
  kind: "list";
  elements: Expression[];
}

export interface IndexExpression extends Location {
  kind: "index";
  target: Expression;
  index: Expression;
}

export interface RecordExpression extends Location {
  kind: "record";
  fields: Array<{ name: string; value: Expression }>;
}

export interface FieldExpression extends Location {
  kind: "field";
  target: Expression;
  field: string;
}
