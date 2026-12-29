import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { compileSource } from "../src/compiler-core/compiler.js";
import { execute } from "../src/runtime/canvas.js";
import type { Canvas2DContext, CanvasSurface } from "../src/runtime/canvas-types.js";

function benchmarkCanvas(): CanvasSurface {
  const context = new Proxy({} as Canvas2DContext, {
    get(_target, key) {
      if (typeof key === "string" && [
        "clearRect", "fillRect", "save", "restore", "translate", "rotate", "scale",
        "beginPath", "arc", "fill", "stroke", "rect", "moveTo", "lineTo", "closePath",
        "fillText", "strokeText",
      ].includes(key)) return () => undefined;
      return undefined;
    },
    set() {
      return true;
    },
  });
  return { width: 0, height: 0, getContext: () => context };
}

const source = [
  "canvas 640 640",
  ...Array.from({ length: 500 }, (_, index) =>
    `circle dot${index} at ${index % 640} ${index % 480} size 12 color coral`),
].join("\n");

describe("compiler and frame throughput budgets", () => {
  it("compiles a 500-shape program in under 500ms", () => {
    const samples: number[] = [];
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      const result = compileSource(source, "benchmark.motif");
      samples.push(performance.now() - start);
      expect(result.ok).toBe(true);
    }
    samples.sort((left, right) => left - right);
    console.info(`500-shape compile median: ${samples[2]!.toFixed(2)}ms (budget: 500ms)`);
    expect(samples[2]!).toBeLessThan(500);
  });

  it("renders a 500-shape frame under the 30fps budget", () => {
    const result = compileSource(source, "benchmark.motif");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const canvas = benchmarkCanvas();
    for (let warmup = 0; warmup < 3; warmup++) execute(canvas, result.ir, warmup * 16.67);
    const start = performance.now();
    for (let frame = 0; frame < 10; frame++) execute(canvas, result.ir, frame * 16.67);
    const averageFrameMs = (performance.now() - start) / 10;
    console.info(`500-shape mock frame average: ${averageFrameMs.toFixed(2)}ms (budget: 33.33ms)`);
    expect(averageFrameMs).toBeLessThan(1000 / 30);
  });
});
