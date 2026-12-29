import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import { expect, test } from "@playwright/test";
import data from "../src/content/crazyflie-confirmation.json";

const article = "/writings/crazyflie-racing/";
const assets = "/assets/writings/crazyflie/";
const whole = (n: number) => n.toLocaleString("en-US");

test("The confirmation archive covers the measured conditions", async ({
  request,
}) => {
  const path = "/assets/writings/crazyflie/confirmation.zip";
  expect((await request.head(path)).status()).toBe(404);
  const rows = data.panels.flatMap<
    (typeof data.panels)[number]["rows"][number]
  >((panel) => panel.rows);
  expect(rows).toHaveLength(203);
  for (const row of rows) {
    expect(row.n).toBe(10240);
    expect(row.gates * row.n).toBeCloseTo(row.total, 6);
    expect(row.total).toBeGreaterThanOrEqual(8 * row.finished);
    expect(row.pct).toBeCloseTo((100 * row.finished) / row.n, 7);
  }
});

test("paired commands and deadlines use the locked observations", async ({
  page,
}) => {
  await page.goto(article + "#fig-4");
  await page.waitForLoadState("networkidle");
  const fig = page.locator("#fig-4");
  await expect(fig.locator("figcaption")).toContainText("Figure 4.");
  await expect(fig.getByRole("img")).toHaveCount(data.test.example ? 3 : 2);
  for (const z of [data.test.linearGrid, data.test.fittedGrid]) {
    expect(z.counts.length).toBe(32);
    expect(z.counts.flat().reduce((a, b) => a + b) + z.outside).toBe(z.n);
    expect(z.n).toBe(data.test.total.n);
  }
  for (const row of data.deadline) {
    expect(row.n).toBe(2048);
    expect(row.left - row.right).toBe(row.wins - row.losses);
    expect(row.count).toBeGreaterThanOrEqual(5 * row.right);
    if (row.id !== data.method)
      expect(Number(row.holm)).toBeGreaterThanOrEqual(Number(row.p));
  }
  const ids = await page
    .locator("article [id]")
    .evaluateAll((a) => a.map((z) => z.id));
  expect(ids.length).toEqual(new Set(ids).size);
  const eq = ids
    .filter((s) => /^eq-\d+$/.test(s))
    .map((s) => Number(s.split("-")[1]));
  expect(eq).toEqual(eq.map((_, i) => i + 1));
});

test("two pilots share one race clock", async ({ page }) => {
  test.setTimeout(65000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(new URL("compete.html", replayRoot).href);
  await expect(page.locator("#load")).toBeHidden({ timeout: 25000 });
  await expect(page.locator("#left option")).toHaveCount(data.clip.count);
  await expect(page.locator("#left option:checked")).toHaveText(
    data.clip.short,
  );
  await page.locator("#jump").click();
  await expect(page.locator("#view0")).toHaveText("Camera off", {
    timeout: 14000,
  });
  await page.locator("#play").click();
  const when = await page.locator("#clock").textContent();
  await page.locator("#right").selectOption({ label: "DreamerV3" });
  await expect(page.locator("#clock")).toHaveText(when!);
  await page.locator("#time").press("End");
  await expect(page.locator("#read0")).toContainText(
    data.clip.finish.toFixed(3),
  );
  await expect(page.locator("#read0")).toContainText("8/8");
  await page.locator("#splits summary").click();
  await expect(page.locator("#times tr")).toHaveCount(8);
  await page.locator("#times button").first().click();
  await expect(page.locator("#play")).toHaveText("Play");
  await page.locator("#reset").click();
  await expect(page.locator("#clock")).toHaveText("0.00 s");
  expect(errors).toEqual([]);
});
