import { expect, test } from "@playwright/test";
import { encodeShare } from "../src/playground-helpers.js";

test.setTimeout(60_000);

const source = [
  "canvas 100 100",
  "circle cursor at mouse x mouse y size 10",
].join("\n");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("playground loads editor, canvas, diagnostic, and 20 examples", async ({ page }) => {
  await expect(page.locator("#source")).toBeVisible();
  await expect(page.locator("#preview")).toBeVisible();
  await expect(page.locator("#diagnostic-label")).toHaveText("ALL CLEAR");
  await expect(page.locator(".example-item")).toHaveCount(20);
});

test("pointer input compiles without diagnostic", async ({ page }) => {
  const textarea = page.locator("#source");
  await textarea.fill(source);
  await expect(page.locator("#diagnostic-label")).toHaveText("ALL CLEAR");
  const canvas = page.locator("#preview");
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(page.locator("#diagnostic-label")).toHaveText("ALL CLEAR");
});

test("autosave restores source after reload", async ({ page }) => {
  const textarea = page.locator("#source");
  await textarea.fill(source);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(textarea).toHaveValue(source);
});

test("share hash loads source", async ({ page }) => {
  const payload = await encodeShare(source);
  await page.goto(`/#p=${payload}`);
  await page.reload();
  await expect(page.locator("#source")).toHaveValue(source);
});
