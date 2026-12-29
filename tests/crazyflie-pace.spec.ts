import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import { test, expect } from "@playwright/test";
import data from "../src/content/crazyflie-pulse.json";

const url = "/writings/crazyflie-racing/";
const dir = "/assets/writings/crazyflie/";
const count = (n: number) => n.toLocaleString("en-US");

test("The pulse archive covers the measured conditions", async ({
  request,
}) => {
  const path = "/assets/writings/crazyflie/pulse.zip";
  expect((await request.head(path)).status()).toBe(404);
  const rows = data.panels.flatMap<
    (typeof data.panels)[number]["rows"][number]
  >((panel) => panel.rows);
  expect(rows).toHaveLength(85);
  for (const row of rows) {
    expect(row.n).toBe(10240);
    expect(row.gates * row.n).toBeCloseTo(row.total, 6);
    expect(row.total).toBeGreaterThanOrEqual(8 * row.finished);
    expect(row.pct).toBeCloseTo((100 * row.finished) / row.n, 7);
  }
});

test("Pace median and failure reach the reported times", async ({ page }) => {
  await page.goto(new URL("pace.html", replayRoot).href);
  await expect(page.locator("#left option")).toHaveCount(data.clip.count);
  await page.locator("#time").press("End");
  await expect(page.locator("#read0")).toContainText(
    data.clip.finish.toFixed(3),
  );
  await expect(page.locator("#read0")).toContainText("8/8");
  if (data.clip.miss) {
    await page.goto(new URL("missed.html", replayRoot).href);
    await page.locator("#time").press("End");
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.gate - 1 + "/8",
    );
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.seconds.toFixed(3),
    );
  }
});

test("Pace training matches the logged model and split replay", async ({
  page,
}) => {
  await page.goto(url + "#eq-3");
  await page.waitForLoadState("networkidle");
  for (const j of [2, 3])
    await expect(page.locator("#eq-" + j + " .katex-display")).toHaveCount(1);
  await expect(page.locator(".katex-error")).toHaveCount(0);
  const section = page.locator("section[aria-labelledby=notes]");
  for (const n of [
    data.compute.counts.joint.full,
    data.compute.counts.joint.pace,
  ]) {
    await expect(section).toContainText(count(n));
  }
  for (const p of data.panels)
    for (const row of p.rows) {
      expect(row.perSeed.reduce((a, b) => a + b, 0)).toBe(row.finished);
    }
  await page.goto(new URL("branch.html", replayRoot).href);
  await expect(page.locator("#left option")).toHaveCount(2);
  await page.locator("#time").press("End");
  for (const i of [0, 1])
    await expect(page.locator("#read" + i)).toContainText("/8");
});
