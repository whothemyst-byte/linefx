import { expect, test } from "@playwright/test";
import { compile } from "../src/compiler-api.js";

const FIXED_TIME = 1250;

const cases = [
  {
    name: "shapes-gradients-animation",
    source: [
      "canvas 320 320",
      "background #101820",
      "gradient sunset linear from 0 0 to 1 1 stop 0 coral stop 1 gold end",
      "gradient glow radial at 0.5 0.5 radius 0.7 stop 0 ivory stop 1 midnightblue end",
      "circle orb at 80 90 size 72 fill sunset",
      "rect frame at 160 160 width 190 height 120 fill glow stroke ivory 3",
      "polygon jewel at 248 88 points 0 -42, 38 0, 0 42, -38 0 fill gold stroke coral 2",
      "line ray from 45 250 to 275 250 stroke coral 5",
      "circle traveler at 70 250 size 34 fill ivory",
      "animate traveler x to 250 over 2s easing ease in out",
    ].join("\n"),
  },
  {
    name: "paths-curves",
    source: [
      "canvas 320 320",
      "background midnightblue",
      "gradient ribbon linear from 0 0 to 1 1 stop 0 coral stop 1 gold end",
      "path flourish at 160 155 fill ribbon stroke ivory 3",
      "  move -120 -30",
      "  quadratic -70 -120 0 -30",
      "  cubic 45 -115 90 -95 125 -30",
      "  quadratic 80 55 0 25",
      "  curve -55 90 -95 75 -125 25",
      "  close",
      "end",
      "path leaf at 160 240 fill coral stroke gold 2",
      "  move 0 -55",
      "  quadratic 70 -25 0 55",
      "  quadratic -70 -25 0 -55",
      "  close",
      "end",
    ].join("\n"),
  },
] as const;

for (const golden of cases) {
  test(golden.name, async ({ page }) => {
    const compiled = compile(golden.source, `${golden.name}.motif`);
    await page.setContent("<!doctype html><canvas></canvas>");
    await page.addScriptTag({ content: compiled.javascript });
    await page.evaluate((time) => {
      const canvas = document.querySelector("canvas") as HTMLCanvasElement;
      (window as unknown as { renderMotif: (canvas: HTMLCanvasElement, time: number) => number })
        .renderMotif(canvas, time);
    }, FIXED_TIME);
    await expect(page.locator("canvas")).toHaveScreenshot(`${golden.name}.png`, {
      maxDiffPixelRatio: 0.01,
    });
  });
}
