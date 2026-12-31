import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.skip(({ browserName }) => browserName !== "chromium", "Chromium-only accessibility suite");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("initial playground has no serious or critical WCAG A/AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const violations = results.violations.filter((violation) =>
    violation.impact === "serious" || violation.impact === "critical");
  expect(violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target),
  }))).toEqual([]);
});

test("keyboard tab order reaches controls, examples, and source editor", async ({ page }) => {
  await page.keyboard.press("Tab");
  await expect(page.locator(".wordmark")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#share")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#load-assets")).toBeFocused();
  for (let index = 0; index < 30; index += 1) {
    await page.keyboard.press("Tab");
    await expect(page.locator(".example-item").nth(index)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("#source")).toBeFocused();
});

test("keyboard focus remains visibly outlined", async ({ page }) => {
  await page.keyboard.press("Tab");
  await expect(page.locator(".wordmark")).toBeFocused();
  const wordmarkOutline = await page.locator(".wordmark").evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(wordmarkOutline.style).not.toBe("none");
  expect(wordmarkOutline.width).not.toBe("0px");

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".example-item").first()).toBeFocused();
  const exampleOutline = await page.locator(".example-item").first().evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(exampleOutline.style).not.toBe("none");
  expect(exampleOutline.width).not.toBe("0px");

  for (let index = 1; index < 30; index += 1) {
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("#source")).toBeFocused();
  const sourceOutline = await page.locator("#source").evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(sourceOutline.style).not.toBe("none");
  expect(sourceOutline.width).not.toBe("0px");
});

test("example list buttons have accessible names and current state", async ({ page }) => {
  const buttons = page.locator(".example-list .example-item");
  await expect(buttons).toHaveCount(30);
  await expect(page.getByRole("button", { name: /Coral orbit/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Stacked rectangles/ })).toBeVisible();
  await expect(buttons.first()).toHaveAttribute("aria-current", "true");
  await expect(buttons.nth(1)).toHaveAttribute("aria-current", "false");
});

test("live diagnostic is polite and canvas has an accessible label", async ({ page }) => {
  await expect(page.locator(".diagnostic-panel")).toHaveAttribute("aria-live", "polite");
  await expect(page.locator("#preview")).toHaveAttribute("aria-label", "LineFX program preview");
});
