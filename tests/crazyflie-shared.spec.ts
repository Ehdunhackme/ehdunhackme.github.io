import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import { test, expect } from "@playwright/test";
import data from "../src/content/crazyflie-shared.json";

const url = "/writings/crazyflie-racing/";
const dir = "/assets/writings/crazyflie/";
const count = (n: number) => n.toLocaleString("en-US");

test("The crossgate archive covers the measured conditions", async ({
  request,
}) => {
  const path = "/assets/writings/crazyflie/crossgate.zip";
  expect((await request.head(path)).status()).toBe(404);
  const rows = data.panels.flatMap<
    (typeof data.panels)[number]["rows"][number]
  >((panel) => panel.rows);
  expect(rows).toHaveLength(89);
  for (const row of rows) {
    expect(row.n).toBe(10240);
    expect(row.gates * row.n).toBeCloseTo(row.total, 6);
    expect(row.total).toBeGreaterThanOrEqual(8 * row.finished);
    expect(row.pct).toBeCloseTo((100 * row.finished) / row.n, 7);
  }
});

test("The flight replay and the filmed median have the same crossing time", async ({
  page,
}) => {
  await page.goto(new URL("shared.html", replayRoot).href);
  await expect(page.locator("#left option")).toHaveCount(data.clip.count);
  await page.locator("#time").press("End");
  await expect(page.locator("#read0")).toContainText(
    data.clip.finish.toFixed(3),
  );
  await expect(page.locator("#read0")).toContainText("8/8");
  if (data.clip.miss) {
    await page.goto(new URL("miss-gate.html", replayRoot).href);
    await page.locator("#time").press("End");
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.gate - 1 + "/8",
    );
    await expect(page.locator("#read0")).toContainText(
      data.clip.miss.seconds.toFixed(3),
    );
  }
});
