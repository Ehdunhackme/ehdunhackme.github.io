import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import { test, expect, type Page } from "@playwright/test";
import tape from "../src/content/crazyflie-optics.json";
import results from "../src/content/crazyflie-pulse.json";

const post = "/writings/crazyflie-racing/";
const root = "/assets/writings/crazyflie/";
const race = 'figure[aria-label="Race video"]';
// Check the exact decoded image and slider. WebKit can advance the paused
// media clock while it resolves a seek, so verify the initial request there.
async function checkStill(page: Page, tick: number) {
  const video = page.locator(race + " video");
  await expect(video).toHaveAttribute("data-logged-frame", String(tick));
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) => v.style.backgroundImage),
    )
    .toContain(root + "at-" + tick + ".webp");
  await expect(page.locator(race + " .so-seek")).toHaveValue(
    String((tick + 70) / 10),
  );
  if (page.context().browser()?.browserType().name() !== "webkit")
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeCloseTo((tick + 70) / 10, 2);
}
const ready = async (page: Page, reduced = true) => {
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const f = page.locator("#flight-inspector");
  await page
    .getByText("Gate motion, flight dynamics and planning", { exact: true })
    .click();
  await f.scrollIntoViewIfNeeded();
  await expect(page.locator(race + " + h2#simulation")).toHaveCount(1);
  await expect(f).toHaveAttribute("data-view", "race");
  return f;
};
test("The close-ups come from the same camera and the same scored finish as the film", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const f = await ready(page);
  expect(tape.fixture).toBe(false);
  expect(tape.stop - tape.start).toBe(16);
  expect(tape.start).toBe(Math.round(results.clip.start * 10));
  expect(tape.frames).toHaveLength(Math.ceil(results.clip.finish * 10 - 1e-6));
  expect(tape.frames[tape.initial].first.eta).not.toBeNull();
  expect(tape.initial).toBeLessThan(tape.start);
  await expect(page.locator("#fig-1 img")).toHaveCount(1);
  const film = page.locator(race + " video");
  await expect(film.locator("source")).toHaveAttribute(
    "src",
    root + "racing.mp4",
  );
  await expect(page.locator("figure figcaption a")).toHaveCount(0);
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.duration))
    .toBeCloseTo(14.8, 2);
  await expect(f).toHaveAttribute("data-frame", String(tape.initial));
  await expect(f.getByRole("button", { name: "Play stages" })).toBeVisible();
  const observed = tape.outcome[tape.initial]!;
  expect(observed).not.toBeNull();
  await f.getByRole("button", { name: "Check error" }).click();
  await expect(f.locator('[data-reference="recorded"]')).toHaveCount(1);
  await expect(f.locator("section")).toContainText(
    (100 * observed.plane).toFixed(1) + " cm",
  );
  await expect(f.locator("section")).toContainText(
    (100 * observed.depth).toFixed(1) + " cm",
  );
  await f.getByRole("button", { name: "Show plan" }).click();
  await expect(f.locator('[data-reference="estimate"]')).toHaveCount(1);
  const select = f.locator("g[data-index]");
  await expect(select).toHaveCount(5);
  await select.first().click();
  await expect(f.locator("[data-mask]")).toHaveCount(2);
  await expect(
    f.locator("[data-mask]").first().locator("path").first(),
  ).toBeVisible();
  const gap = f.getByRole("button", { name: "Blackout", exact: true });
  await gap.click();
  await expect(f).toHaveAttribute("data-frame", String(tape.mid));
  await expect(f.locator("[data-mask] path")).toHaveCount(0);
  await expect(f).toContainText("Forced blackout");
  await checkStill(page, tape.mid);
  const first = f.locator('[data-index="0"]');
  await first.press("ArrowRight");
  await expect(select.nth(1)).toBeFocused();
  await expect(f).toHaveAttribute("data-step", "1");
  await expect(f.locator("section")).toContainText(
    "Gate " + tape.frames[tape.mid].first.number,
  );
  await select.nth(1).press("End");
  await expect(f).toHaveAttribute("data-step", "4");
  await expect(select.last()).toBeFocused();
  await select.last().press("ArrowRight");
  await expect(first).toBeFocused();
  await f.getByRole("button", { name: "Last image" }).click();
  await expect(f).toHaveAttribute("data-frame", String(tape.initial));
  const slider = f.getByRole("slider", { name: "Inspect a flight decision" });
  for (const k of [
    tape.stop - 1,
    tape.stop,
    tape.start - 1,
    0,
    tape.frames.length - 1,
  ]) {
    await slider.fill(String(k));
    await expect(f).toHaveAttribute("data-frame", String(k));
    const labels = new Set(
      tape.frames[k].camera.map((x) => x % 10).filter(Boolean),
    );
    await expect(f.locator("[data-mask]").first().locator("path")).toHaveCount(
      labels.size,
    );
    await checkStill(page, k);
  }
  // Let the last slider command reach the decoder before testing a separate
  // direct seek that deliberately bypasses the custom controls.
  await expect
    .poll(
      () =>
        film.evaluate(
          (v: HTMLVideoElement) =>
            !v.seeking && v.dataset.seekTarget === undefined,
        ),
      { timeout: 14000 },
    )
    .toBe(true);
  await film.evaluate((v: HTMLVideoElement) => {
    v.currentTime = 8.21;
  });
  await expect(f).toHaveAttribute("data-frame", "12");
  await page.locator(race + " .so-play").click();
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(8.35);
  await page.locator(race + " .so-play").click();
  const decoded = await film.evaluate((v: HTMLVideoElement) => ({
    paused: v.paused,
    frame: [v.videoWidth, v.videoHeight],
    box: [v.clientWidth, v.clientHeight],
  }));
  expect(decoded.paused).toBe(true);
  // Windows WebKit may report the downscaled playback surface as videoWidth.
  // Verify the coded size independently in the H.264 sample description.
  const header = await page.request.get(root + "racing.mp4", {
    headers: { Range: "bytes=0-4095" },
  });
  expect(header.status()).toBe(206);
  const bytes = await header.body();
  const stsd = bytes.indexOf("stsd");
  expect(stsd).toBeGreaterThan(0);
  const avc = bytes.indexOf("avc1", stsd);
  expect(avc).toBeGreaterThan(stsd);
  expect([bytes.readUInt16BE(avc + 28), bytes.readUInt16BE(avc + 30)]).toEqual([
    1920, 1080,
  ]);
  if (
    page.context().browser()?.browserType().name() === "webkit" &&
    decoded.frame[0] !== 1920
  ) {
    expect(decoded.frame).toEqual(decoded.box);
    expect(decoded.frame[0]).toBeGreaterThan(300);
    expect(
      Math.abs((decoded.frame[0] * 9) / 16 - decoded.frame[1]),
    ).toBeLessThan(1);
  } else expect(decoded.frame).toEqual([1920, 1080]);
  const stop = await film.evaluate((v: HTMLVideoElement) =>
    Math.floor((v.currentTime - 7) * 10 + 1e-5),
  );
  await expect(f).toHaveAttribute("data-frame", String(stop));
  expect(errors).toEqual([]);
});

test("All three diagrams support direct inspection and keyboard navigation", async ({
  page,
}) => {
  const f = await ready(page);
  const views = f.getByRole("group", { name: "Flight and training diagrams" });
  for (const [i, k] of ["race", "actor", "pace"].entries()) {
    await views.getByRole("button").nth(i).click();
    await expect(f).toHaveAttribute("data-view", k);
    const items = f.locator("g[data-index]");
    await expect(items).toHaveCount(5);
    for (let j = 0; j < 5; j++) {
      await items.nth(j).click();
      await expect(items.nth(j)).toHaveAttribute("aria-pressed", "true");
      await expect(f.getByRole("img")).toBeVisible();
      await expect(f.getByRole("img")).toHaveAccessibleName(/\S/);
      await expect(f).toHaveAttribute("data-step", String(j));
      if (k === "pace" && j === 3)
        await expect(f.locator("section")).toContainText(
          tape.pace.gain.toFixed(3),
        );
      if (k === "actor" && j === 3)
        await expect(f.locator("section")).toContainText(
          Math.abs(tape.actor.cost).toFixed(3),
        );
      expect(await f.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(
        true,
      );
    }
    await f.getByRole("button", { name: "Next stage" }).click();
    await expect(f).toHaveAttribute("data-step", "0");
    await f.getByRole("button", { name: "Previous stage" }).click();
    await expect(f).toHaveAttribute("data-step", "4");
    if (k === "actor")
      await expect(f.locator("section polyline")).toHaveCount(2);
    if (k === "pace") await expect(f.locator("section")).toContainText("1.1 s");
  }
  await f.getByRole("button", { name: "Play stages" }).click();
  await expect(f).toHaveAttribute("data-step", "0", { timeout: 12000 });
  await f.getByRole("button", { name: "Pause stages" }).click();
  await expect(f.getByRole("button", { name: "Play stages" })).toBeVisible();
});

test("Hiding the forecast only changes the joint pilot's display", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(new URL("pace.html", replayRoot).href);
  await expect(page.locator("#load")).toBeHidden({ timeout: 40000 });
  const control = page.locator("#predicted");
  await expect(control).toBeChecked();
  const ix = tape.frames.find(
    (f) =>
      f.tick >= tape.start &&
      f.tick < tape.stop &&
      f.first.center &&
      f.first.center[0] - f.pose[0] > 0.65,
  );
  expect(ix).toBeDefined();
  await page.locator("#time").evaluate(
    (el, t) => {
      const r = el as HTMLInputElement;
      const total = Number(
        r.getAttribute("aria-valuetext")!.split(" of ")[1].split(" ")[0],
      );
      r.value = String(Math.round((Number(r.max) * t) / total));
      r.dispatchEvent(new Event("input"));
    },
    ix!.tick / 10 + 0.015,
  );
  await expect(page.locator("#view0")).toHaveText("Camera off");
  await expect(page.locator("#sensor0")).toHaveAttribute("data-rim", "true");
  await expect(page.locator("#sensor1")).toHaveAttribute("data-rim", "false");
  const original = await page.locator("#clock").textContent();
  await control.uncheck();
  await expect(page.locator("#sensor0")).toHaveAttribute("data-rim", "false");
  await expect(page.locator("#clock")).toHaveText(original!);
  await control.check();
  await expect(page.locator("#sensor0")).toHaveAttribute("data-rim", "true");
  await page.locator("#left").selectOption("2");
  await expect(control).toBeDisabled();
});

test("The direct link opens the logged forecast in the middle of the blackout", async ({
  page,
}) => {
  const f = await ready(page);

  const outcome = tape.outcome[tape.mid]!;
  const check = async () => {
    await expect(f).toHaveAttribute("data-step", "1");
    await expect(f).toHaveAttribute("data-view", "race");
    await expect(f).toHaveAttribute("data-frame", String(tape.mid));
    await expect(f.locator('[data-reference="recorded"]')).toHaveCount(1);
    await expect(f.locator("section")).toContainText(
      outcome.time.toFixed(3) + " s",
    );
    await expect(f.locator("section")).toContainText(
      (100 * outcome.plane).toFixed(1) + " cm",
    );
    await expect(f.locator("section")).toContainText(
      (1000 * Math.abs(outcome.lag)).toFixed(0) + " ms",
    );
    await checkStill(page, tape.mid);
  };
  await f.getByRole("button", { name: /Train pace/ }).click();
  await page.goto(post + "#blackout-forecast");
  await check();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await check();
});

test("Links to Figure 1B and 1C open the corresponding training plots", async ({
  page,
}) => {
  const fig = await ready(page);
  for (const [hash, view, phrase] of [
    ["actor-gradients", "actor", "Two gradients, one actor"],
    ["pace-intervention", "pace", "What did it learn?"],
  ]) {
    const link = page.locator('article a[href="#' + hash + '"]');
    await link.click();
    await expect(fig).toHaveAttribute("data-view", view);
    await expect(fig.locator("#" + hash)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(fig).toHaveAttribute("data-step", "4");
    await expect(fig.locator("section")).toContainText(phrase);
    await fig.getByRole("button", { name: "Previous stage" }).click();
    await expect(fig).toHaveAttribute("data-step", "3");
    await link.click();
    await expect(fig).toHaveAttribute("data-step", "4");
  }
});

test("Scrolling back to an explicitly selected decision keeps it paused", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const film = page.locator(race + " video");
  const center = (el: Element) =>
    el.scrollIntoView({ block: "center", behavior: "instant" });
  await film.evaluate(center);
  await expect
    .poll(() =>
      film.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0.05),
    )
    .toBe(true);
  await page.locator("#prediction").evaluate(center);
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.paused))
    .toBe(true);
  await page.goto(post + "#blackout-forecast");
  await checkStill(page, tape.mid);
  await film.evaluate(center);
  await expect(film).toBeInViewport();
  await page.evaluate(async () => {
    for (let i = 0; i < 16; i++) await new Promise(requestAnimationFrame);
  });
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.paused))
    .toBe(true);
  await checkStill(page, tape.mid);
  await expect(page.locator("#flight-inspector")).toHaveAttribute(
    "data-frame",
    String(tape.mid),
  );
  await page.locator(race + " .so-play").click();
  await expect
    .poll(() =>
      film.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 10.8),
    )
    .toBe(true);
  await expect(film).not.toHaveAttribute("data-logged-frame", /./);
});

test("Cached videos that load before hydration can still seek and drive the live figure", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Delay the app bundle, never the video. First load and reload can deliver
  // the MP4 header before React has registered a single event listener.
  let release!: () => void;
  const readyForReact = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async (route) => {
    await readyForReact;
    await route.continue();
  });
  try {
    await page.goto(post, { waitUntil: "commit" });
    await page.waitForFunction(
      () => {
        const films = Array.from(document.querySelectorAll("article video"));
        return (
          films.length === 1 &&
          films.every((v) => (v as HTMLVideoElement).duration > 7)
        );
      },
      undefined,
      { timeout: 16000 },
    );
  } finally {
    release();
  }
  await page.waitForLoadState("load");
  const sliders = page.getByRole("slider", { name: "Video position" });
  await expect(sliders).toHaveCount(1);
  for (let i = 0; i < 1; i++) {
    const duration = await page
      .locator("article video")
      .nth(i)
      .evaluate((v: HTMLVideoElement) => v.duration);
    await expect(sliders.nth(i)).toBeEnabled();
    await expect(sliders.nth(i)).toHaveAttribute("max", String(duration));
  }
  const film = page.locator(race + " video");
  const fig = page.locator("#flight-inspector");
  await page.locator("article video").evaluateAll((nodes) => {
    for (const v of nodes as HTMLVideoElement[]) {
      v.addEventListener(
        "filmseek",
        () => (v.dataset.requested = v.dataset.seekTarget),
      );
    }
  });
  await sliders
    .first()
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await sliders.first().fill("9.7");
  await expect(fig).toHaveAttribute("data-frame", "27");
  await checkStill(page, 27);
  await page.locator(race + " select").selectOption("0.5");
  await page.locator(race + " .so-play").click();
  await page.waitForFunction(
    ({ start, stop, selector }) => {
      const v = document.querySelector<HTMLVideoElement>(selector)!;
      const i = Number(
        document.querySelector("#flight-inspector")!.getAttribute("data-frame"),
      );
      return (
        !v.paused &&
        i >= start &&
        i < stop &&
        Math.abs(v.currentTime - 7 - i / 10) < 0.16
      );
    },
    { start: tape.start, stop: tape.stop, selector: race + " video" },
    { timeout: 12500 },
  );
  await page.locator(race + " .so-play").click();
  await sliders.first().fill("10.7");
  await expect(fig).toHaveAttribute("data-frame", "37");
  await expect(film).not.toHaveAttribute("data-logged-frame", "27");
  await checkStill(page, 37);
  await expect
    .poll(async () => Number(await film.getAttribute("data-requested")))
    .toBeCloseTo(10.7, 2);
  for (const tick of [44, 45, 29, 28, 45]) {
    await sliders.first().fill(String((tick + 70) / 10));
    await checkStill(page, tick);
    await expect(fig).toHaveAttribute("data-frame", String(tick));
    await expect
      .poll(async () => Number(await film.getAttribute("data-requested")))
      .toBeCloseTo((tick + 70) / 10, 2);
  }
  await page.locator(race + " .so-play").click();
  await expect(film).not.toHaveAttribute("data-logged-frame", /./);
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.style.backgroundImage))
    .toBe("");
  await page.locator(race + " .so-play").click();
  expect(errors).toEqual([]);
});
