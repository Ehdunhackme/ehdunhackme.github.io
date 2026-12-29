import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import { test, expect } from "@playwright/test";
import data from "../src/content/crazyflie-refit.json";

const url = "/writings/crazyflie-racing/";
const dir = "/assets/writings/crazyflie/";
const count = (n: number) => n.toLocaleString("en-US");

test("The refit archive covers the measured conditions", async ({
  request,
}) => {
  const path = "/assets/writings/crazyflie/refit.zip";
  expect((await request.head(path)).status()).toBe(404);
  const rows = data.panels.flatMap<
    (typeof data.panels)[number]["rows"][number]
  >((panel) => panel.rows);
  expect(rows).toHaveLength(88);
  for (const row of rows) {
    expect(row.n).toBe(7680);
    expect(row.gates * row.n).toBeCloseTo(row.total, 6);
    expect(row.total).toBeGreaterThanOrEqual(8 * row.finished);
    expect(row.pct).toBeCloseTo((100 * row.finished) / row.n, 7);
  }
});

test("Forecast trace and deadline curves match their source counts", async ({
  page,
}) => {
  await page.goto(url + "#fig-5");
  await page.waitForLoadState("networkidle");
  const fig = page.locator("#fig-5");
  await expect(fig.locator("svg")).toHaveCount(2);
  await expect(fig.locator("[data-error-line] circle")).toHaveCount(20);
  await expect(fig.locator("[data-race-curve]")).toHaveCount(4);
  for (const gate of ["next", "second"] as const) {
    const forecast = data.forecast[gate];
    for (const key of ["learned", "shared"] as const) {
      const result = await fig
        .locator('[data-error-line="' + gate + "-" + key + '"] circle title')
        .allTextContents();
      expect(result).toEqual(
        forecast.horizons.map(
          (p) => p.t + " s, " + (100 * p.methods[key]).toFixed(2) + " cm",
        ),
      );
    }
  }
  for (const k of ["refit", "motion", "policy", "dreamer"]) {
    const path = fig.locator('[data-race-curve="' + k + '"]');
    const run = data.curve.lines.find((z) => z.id === k)!;
    const line = data.deadline.find((z) => z.id === k)!;
    expect(run.by[160]).toBe(line.count);
    const d = await path.getAttribute("d");
    const y = Array.from(d!.matchAll(/V([0-9.]+)/g), (m) => Number(m[1]));
    expect(y).toEqual(
      run.by
        .slice(101, 241)
        .map((c) => Number((174 - (162 * c) / run.n).toFixed(3))),
    );
  }
});

test("New median and failure reach the reported times", async ({ page }) => {
  await page.goto(new URL("delayed.html", replayRoot).href);
  await expect(page.locator("#left option")).toHaveCount(data.clip.count);
  await page.locator("#time").press("End");
  await expect(page.locator("#read0")).toContainText(
    data.clip.finish.toFixed(3),
  );
  await expect(page.locator("#read0")).toContainText("8/8");
  if (data.clip.miss) {
    await page.goto(new URL("unrecovered.html", replayRoot).href);
    await page.locator("#time").press("End");
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.gate - 1 + "/8",
    );
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.seconds.toFixed(3),
    );
  }
});
