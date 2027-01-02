import type { AudioStatement, ClipStatement, Program, TransitionStatement } from "./ast.js";

export interface TimedClip {
  name: string;
  source: string;
  trimStart: number;
  trimEnd: number;
  volume: number;
  muted: boolean;
}

export interface TimedScene {
  name: string;
  start: number;
  duration: number;
  fadeIn: number;
  fadeOut: number;
  clips: TimedClip[];
}

export interface TimedAudio {
  name: string;
  source: string;
  at: number;
  volume: number;
  trimStart?: number;
  trimEnd?: number;
}

export interface MediaTimeline {
  duration: number;
  scenes: TimedScene[];
  audio: TimedAudio[];
}

export function buildTimeline(program: Program): MediaTimeline | undefined {
  const statements = program.statements;
  const scenes = statements.filter((statement): statement is Extract<Program["statements"][number], { kind: "scene" }> =>
    statement.kind === "scene");
  const audio = statements.filter((statement): statement is AudioStatement => statement.kind === "audio");
  const transitions = statements.filter((statement): statement is TransitionStatement =>
    statement.kind === "transition");
  const durationStatement = statements.find((statement) => statement.kind === "duration");
  if (!scenes.length && !audio.length && !durationStatement) return undefined;

  const transitionByPair = new Map<string, number>();
  const sceneIndex = new Map(scenes.map((scene, index) => [scene.name, index]));
  for (const transition of transitions) {
    const from = sceneIndex.get(transition.from);
    const to = sceneIndex.get(transition.to);
    if (from === undefined || to === undefined) continue;
    transitionByPair.set(`${from}:${to}`, timeValue(transition.duration));
  }

  let cursor = 0;
  const timedScenes: TimedScene[] = scenes.map((scene, index) => {
    const duration = timeValue(scene.duration);
    const fadeIn = index > 0 ? transitionByPair.get(`${index - 1}:${index}`) ?? 0 : 0;
    const fadeOut = index < scenes.length - 1 ? transitionByPair.get(`${index}:${index + 1}`) ?? 0 : 0;
    const start = index === 0 ? 0 : cursor - fadeIn;
    cursor = start + duration;
    return {
      name: scene.name,
      start,
      duration,
      fadeIn,
      fadeOut,
      clips: scene.body.filter((statement): statement is ClipStatement => statement.kind === "clip")
        .map((clip) => ({
          name: clip.name,
          source: clip.source,
          trimStart: timeValue(clip.trimStart),
          trimEnd: timeValue(clip.trimEnd),
          volume: clip.volume ? timeValue(clip.volume) : 1,
          muted: clip.muted ?? false,
        })),
    };
  });
  const outputDuration = durationStatement
    ? timeValue(durationStatement.value)
    : cursor;
  return {
    duration: outputDuration,
    scenes: timedScenes,
    audio: audio.map((track) => ({
      name: track.name,
      source: track.source,
      at: timeValue(track.at),
      volume: timeValue(track.volume),
      ...(track.trimStart ? { trimStart: timeValue(track.trimStart) } : {}),
      ...(track.trimEnd ? { trimEnd: timeValue(track.trimEnd) } : {}),
    })),
  };
}

function timeValue(expression: { kind: string; value?: unknown }): number {
  if ((expression.kind === "literal" || expression.kind === "time") &&
      typeof expression.value === "number") return expression.value;
  throw new Error("Timeline values must be static numbers or time literals.");
}
