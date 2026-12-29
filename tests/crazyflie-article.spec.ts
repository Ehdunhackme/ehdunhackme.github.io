import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const replayRoot = pathToFileURL(resolve("tests/fixtures/crazyflie") + "/");
import data from "../src/content/crazyflie-examples.json";
import results from "../src/content/crazyflie-results.json";
import pace from "../src/content/crazyflie-pulse.json";
import { expect, test } from "@playwright/test";

const post = "/writings/crazyflie-racing/";
const asset = "/assets/writings/crazyflie/";
const whole = (n: number) => n.toLocaleString("en-US");
const pairCount = 5 * 512;

test("post is searchable and links to GitHub for all project files", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/writings/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Technical", exact: true }).click();
  await page.getByRole("searchbox").fill("DiffDreamer");
  const link = page.locator(".writing-section-link:visible");
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(new RegExp(post + "$"));
  await expect(page.locator("h1")).toHaveText(/Teaching a Crazyflie/);
  for (const name of ["racing"]) {
    const video = page.locator('video[poster="' + asset + name + '.webp"]');
    await expect(video.locator("source")).toHaveAttribute(
      "src",
      asset + name + ".mp4",
    );
  }
  await expect(page.locator(".katex-error")).toHaveCount(0);
  await expect(page.locator("article .katex-display")).toHaveCount(3);
  for (const name of [
    "racing.mp4",
    "racing.webp",
    "architecture.svg",
    "social.jpg",
  ]) {
    const response = await request.head(asset + name);
    expect(response.ok(), name).toBe(true);
    expect(Number(response.headers()["content-length"])).toBeGreaterThan(1000);
  }
  const repo = "https://github.com/Ehdunhackme/Crazyflie-Racing";
  const resources = page.getByRole("navigation", {
    name: "Crazyflie resources",
  });
  await expect(resources.getByRole("link")).toHaveCount(1);
  await expect(
    resources.getByRole("link", { name: "GitHub", exact: true }),
  ).toHaveAttribute("href", repo);
  await expect(
    page.locator(
      'article figcaption a,article a[href^="/assets/writings/crazyflie/"][href*=".html"]',
    ),
  ).toHaveCount(0);
  expect((await request.head(asset + "pace.html")).status()).toBe(404);
  const icon = resources
    .getByRole("link", { name: "GitHub", exact: true })
    .locator("img");
  await expect(icon).toHaveAttribute("src", "/assets/icons/github.svg");
  await expect
    .poll(() =>
      icon.evaluate((n: HTMLImageElement) => n.complete && n.naturalWidth > 0),
    )
    .toBe(true);
  await expect(page.locator("article")).not.toContainText("development races");
  await expect(
    page.locator(
      "article a[download],article a[href$='.zip'],article a[href$='.csv'],article #code",
    ),
  ).toHaveCount(0);
  for (const name of [
    "fly.zip",
    "recount.zip",
    "train-pace.zip",
    "experiments.zip",
    "policies.zip",
    "training-tracks.zip",
    "cyberwave-replay.zip",
    "race-results.csv",
    "paired-results.csv",
    "shared-results.csv",
    "refit-results.csv",
    "pulse-results.csv",
  ]) {
    expect((await request.head(asset + name)).status(), name).toBe(404);
  }
  const missing = await page
    .locator("article a[href^='#']")
    .evaluateAll((links) =>
      links
        .map((n) => n.getAttribute("href")!)
        .filter((v) => !document.getElementById(v.slice(1))),
    );
  expect(missing).toEqual([]);
});

test("The architecture and six controllers are readable before opening the notes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const body = page.locator("article");
  expect(
    await body
      .locator("h2:visible")
      .evaluateAll((nodes) => nodes.map((n) => n.id)),
  ).toEqual([
    "simulation",
    "prediction",
    "pilot",
    "speed",
    "results",
    "notes",
    "references",
    "citation",
  ]);
  await expect(
    body.locator(":scope > section[aria-labelledby=references] ol > li"),
  ).toHaveCount(7);
  await expect(
    body.locator(":scope > section[aria-labelledby=citation] pre"),
  ).toContainText("@misc{chan2026crazyflie,");
  const labels = body.locator(
    "section[aria-labelledby=notes] > details > summary",
  );
  await expect(labels).toHaveCount(3);
  await expect(body.locator("details details")).toHaveCount(0);
  expect(
    await labels.evaluateAll((nodes) =>
      nodes.every((el) => parseFloat(getComputedStyle(el).fontSize) >= 14),
    ),
  ).toBe(true);
  const visible = await body.innerText();
  await expect(
    body.getByRole("heading", { name: "Gate five", exact: true }),
  ).toHaveCount(0);
  await expect(body.locator('a[href="#blackout-forecast"]')).toHaveCount(0);
  expect(visible).toContain(whole(pace.transitions.pulse.both));
  const result = body.getByRole("table", {
    name: "Six racing controllers with a camera blackout",
  });
  await expect(result.locator("tbody tr")).toHaveCount(6);
  for (const id of ["pulse", "old", "motion", "policy", "dreamer", "mpc"]) {
    const row = pace.panels[0].rows.find((q) => q.id === id)!;
    const count = pace.deadline.find((q) => q.id === id)!.count;
    await expect(
      result.locator('tr[data-controller="' + id + '"] td'),
    ).toHaveText([whole(count), whole(row.finished), row.seconds.toFixed(3)]);
  }
  await expect(result.locator('[data-controller="pulse"]')).toContainText(
    "Joint + pace (ours)",
  );
  await expect(body.locator("#sweep")).toBeHidden();
  await body.locator('a[href="#sweep"]').click();
  await expect(body.locator("#sweep")).toBeInViewport();
  await page.goto(post + "#eq-2");
  await expect(body.locator("#eq-2")).toBeInViewport();
  await page.reload();
  await expect(body.locator("#eq-2")).toBeInViewport();
  await page.goto(post + "#ref-diff");
  await expect(body.locator("#ref-diff")).toBeInViewport();
});

test("Only adjacent disclosure rows share a divider throughout the article", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const question = page
    .locator("summary")
    .filter({ hasText: "How I trained the actor and the pace network" });
  for (const width of [320, 390, 720, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const open of [false, true]) {
      const wrongBorders = await page
        .locator("article details")
        .evaluateAll((rows) =>
          rows.flatMap((row) => {
            const style = getComputedStyle(row);
            const expected = row.nextElementSibling?.matches("details")
              ? "1px"
              : "0px";
            return style.borderTopWidth === "0px" &&
              style.borderBottomWidth === expected
              ? []
              : [row.querySelector("summary")?.textContent];
          }),
        );
      expect(wrongBorders).toEqual([]);
      const join = await question.evaluate((el) => {
        const first = el.parentElement as HTMLDetailsElement;
        const next = first.nextElementSibling!;
        const second = next.querySelector(":scope > summary")!;
        return {
          open: first.open,
          next: second.textContent,
          gap:
            next.getBoundingClientRect().top -
            first.getBoundingClientRect().bottom,
          rule:
            parseFloat(getComputedStyle(first).borderBottomWidth) +
            parseFloat(getComputedStyle(next).borderTopWidth),
          inset:
            second.getBoundingClientRect().top -
            next.getBoundingClientRect().top,
        };
      });
      expect(join).toEqual({
        open,
        next: "How gate speed and camera timing affected lap time",
        gap: 0,
        rule: 1,
        inset: 0,
      });
      await question.click();
    }
  }
});

test("All six figures are inline and the finish curves use the recorded starts", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const article = page.locator("article");
  const figures = article.locator('figure[id^="fig-"]');
  expect(
    await figures.evaluateAll((fs) =>
      fs.map((f) => [f.id, !!f.closest("details")]),
    ),
  ).toEqual([1, 2, 3, 4, 5, 6].map((i) => ["fig-" + i, false]));
  for (const f of await figures.all()) {
    await expect(f).toBeVisible();
    expect(await f.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
      true,
    );
    const panel = f.locator(":scope > div").first();
    expect(
      await panel.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toEqual(
      await article
        .locator("#fig-1 > div")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    );
  }
  const diagram = article.locator("#fig-1");
  await expect(diagram.locator("img")).toHaveCount(1);
  await expect(diagram.locator("button")).toHaveCount(0);
  await expect(diagram.locator("img")).toHaveAttribute(
    "src",
    /architecture\.svg/,
  );
  await diagram.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      diagram
        .locator("img")
        .evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBe(840);
  expect(
    await diagram.evaluate((el) => {
      const image = el.querySelector("img")!.getBoundingClientRect();
      const caption = el.querySelector("figcaption")!.getBoundingClientRect();
      return image.width >= el.clientWidth - 4 && caption.top >= image.bottom;
    }),
  ).toBe(true);
  await expect(article.locator("#fig-1 + h3")).toHaveText(
    "Where will the gate be?",
  );
  const flight = article.locator("#flight-inspector");
  await expect(flight).toBeHidden();
  await article
    .getByText("Gate motion, flight dynamics and planning", { exact: true })
    .click();
  for (const name of ["gates", "path"]) {
    const graphic = flight.locator('[data-preview="' + name + '"]');
    await expect(graphic).toBeVisible();
    const inside = await graphic.evaluate((preview) => {
      const shape = preview.getBoundingClientRect();
      const block = preview
        .closest("g[data-index]")!
        .querySelector(":scope > rect")!
        .getBoundingClientRect();
      return (
        shape.width > 20 &&
        shape.height > 6 &&
        shape.left >= block.left - 1 &&
        shape.right <= block.right + 1 &&
        shape.top >= block.top - 1 &&
        shape.bottom <= block.bottom + 1
      );
    });
    expect(inside, name + " stays inside the corresponding stage").toBe(true);
  }
  const fig = article.locator("#fig-6");
  const ticks = fig.locator("[data-axis]");
  await expect(ticks).toHaveCount(11);
  const cases = await ticks.evaluateAll((labels) =>
    labels
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.height > parseFloat(getComputedStyle(el).lineHeight) + 1;
      })
      .map((el) => el.textContent),
  );
  expect(cases).toEqual([]);
  const input = fig.getByRole("slider", { name: "Finish deadline" });
  await expect(input).toHaveAttribute("aria-valuetext", "8.00 seconds");
  await expect(fig.getByRole("button")).toHaveCount(0);
  await expect(fig.locator('[data-completed="pulse"]')).toContainText(
    "Joint + pace (ours)",
  );
  await expect(fig.locator("[data-timing]")).toHaveCount(6);
  const ids = ["pulse", "old", "motion", "policy", "dreamer", "mpc"];
  for (const tick of [160, 140, 152, 200, 100]) {
    await input.fill(String(tick));
    const observed = await fig
      .locator("[data-completed] strong")
      .allTextContents();
    const wrapped = await fig
      .locator("[data-completed] strong")
      .evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return (
              range.getClientRects().length > 1 ||
              node.scrollWidth > node.clientWidth + 1
            );
          })
          .map((node) => node.textContent),
      );
    expect(wrapped).toEqual([]);
    expect(observed).toEqual(
      ids.map((id) =>
        whole(pace.curve.lines.find((row) => row.id === id)!.by[tick]),
      ),
    );
    await expect(input).toHaveAttribute(
      "aria-valuetext",
      (tick * pace.curve.tickSeconds).toFixed(2) + " seconds",
    );
  }
  await input.press("ArrowRight");
  await expect(input).toHaveValue("101");
  for (const id of ids) {
    const path = await fig
      .locator('[data-timing="' + id + '"]')
      .getAttribute("d");
    const series = pace.curve.lines.find((row) => row.id === id)!;
    expect(
      Array.from(path!.matchAll(/V([0-9.]+)/g), (m) => Number(m[1])),
    ).toEqual(
      series.by
        .slice(101, 201)
        .map((c) => Number((250 * (1 - c / series.n)).toFixed(2))),
    );
  }
  await expect(input).toHaveValue("101");
});

test("first three figures use measured runs and fit the page", async ({
  page,
}) => {
  await page.goto(post + "#fig-2");
  await page.waitForLoadState("networkidle");
  await page
    .locator("summary")
    .filter({ hasText: "Gate motion, flight dynamics and planning" })
    .click();
  for (const [id, n] of [
    ["fig-1", 1],
    ["fig-2", 5],
    ["fig-3", 4],
  ] as const) {
    const fig = page.locator("#" + id);
    await expect(fig.getByRole("img")).toHaveCount(n);
    await expect(fig.locator("figcaption")).toContainText(
      "Figure " + id.at(-1) + ".",
    );
  }
  const track = page.locator("#fig-2");
  await expect(track.locator("g[data-model]")).toHaveCount(21);
  await expect(page.locator("#fig-3 g[data-model]")).toHaveCount(6);
  for (const [i, p] of data.plots.entries()) {
    const graph = track.getByRole("img").nth(i);
    await expect(graph.locator("polyline")).toHaveCount(6);
    await expect(graph).toHaveAccessibleName(
      new RegExp(p.speed.toFixed(1) + " m/s"),
    );
    for (const field of ["pred", "truth", "bank"] as const)
      expect(p[field].map((line) => line.length)).toEqual([21, 21]);
    const outside = await graph.evaluate((node) =>
      Array.from(node.querySelectorAll("polyline")).some((line) =>
        Array.from(line.points).some(
          (p) => p.x < 34 || p.x > 209.51 || p.y < 24 || p.y > 159,
        ),
      ),
    );
    expect(outside).toBe(false);
  }
  const labels = await track
    .locator("g[data-model] title")
    .evaluateAll((nodes) =>
      nodes.map((n) => ({
        model: n.parentElement!.getAttribute("data-model"),
        label: n.textContent || "",
      })),
    );
  for (const [i, speed] of results.speeds.entries()) {
    for (const key of [
      "small",
      "mpc",
      "ppo",
      "dreamer",
      "motion",
      "flight",
      "refined",
    ] as const) {
      const row = speed.scores[key];
      const avg = row.gateMeans.reduce((a, b) => a + b) / row.seeds;
      expect(avg).toBeCloseTo(row.gates, 8);
      expect(labels.filter((item) => item.model === key)[i].label).toContain(
        avg.toFixed(3),
      );
    }
  }
  for (const slot of results.revision.precut) {
    const { seen, unseen, none, ended } = slot.count;
    expect(seen + unseen + none + ended).toBe(pairCount);
    expect(slot.mean.gru320).toHaveLength(21);
    expect(slot.mean.bank[20] - slot.mean.gru320[20]).toBeCloseTo(
      slot.reduction["20"].bank.delta,
      8,
    );
  }
  const verification = results.revision.verification[0];
  const later = results.revision.later;
  expect(verification.gap).toBe(1.6);
  expect(verification.stats.refined.finished + later.count).toBe(5 * 1536);
  expect(later.after).toBe(later.count);
  expect(later.first).toBe(6);
  expect(later.layouts).toBe(new Set(later.episodes.map((x) => x.course)).size);
  expect(
    later.episodes.every((x) => x.code === 3 && x.when > x.end && x.gate >= 6),
  ).toBe(true);
  expect(data.clip.passed).toBe(8);
  expect(data.miss.passed).toBeLessThan(8);
  for (const [i, h] of data.density.hist.entries()) {
    expect(
      h.reduce((a, b) => a + b, 0) * data.density.step * data.density.trials +
        data.density.overflow[i],
    ).toBeCloseTo(data.density.trials, 3);
  }
});

test("The race film has an optional motor track, including after seeking", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(post);
  await page.waitForLoadState("networkidle");
  const film = page.locator("article video");
  await expect(film).toHaveCount(1);
  await expect(film).toHaveJSProperty("muted", true);
  await page.getByRole("button", { name: "Turn on motor sound" }).click();
  await expect(film).toHaveJSProperty("muted", false);
  await page.locator(".so-play").click();
  await expect
    .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0.1);
  await page.getByRole("slider", { name: "Video position" }).fill("10.7");
  await expect(film).toHaveJSProperty("muted", false);
  await page.getByRole("button", { name: "Mute motor sound" }).click();
  await expect(film).toHaveJSProperty("muted", true);
});

test("Race conditions and six controllers fit narrow layouts", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(post + "#sweep");
  await page.waitForLoadState("networkidle");
  const table = page.getByRole("table", {
    name: "Joint plus pace across six race conditions",
  });
  await expect(table.locator("tbody tr")).toHaveCount(6);
  const order = [...pace.panels].sort(
    (a, b) => a.speed - b.speed || a.gap - b.gap,
  );
  for (const [i, panel] of order.entries()) {
    const row = panel.rows.find((r) => r.id === pace.main)!;
    await expect(table.locator("tbody tr").nth(i).locator("th,td")).toHaveText([
      panel.speed.toFixed(1),
      panel.gap.toFixed(1),
      whole(row.finished),
      row.seconds.toFixed(3),
    ]);
  }
  await page.evaluate(() =>
    document
      .querySelectorAll<HTMLDetailsElement>("article details")
      .forEach((d) => (d.open = true)),
  );
  for (const width of [320, 360, 390, 620, 748, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const over = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(
        document.querySelectorAll(
          "html,article,article table,article figure,article details,article p,article .so-playerbar",
        ),
      )
        .filter((n) => {
          const bounds = n.getBoundingClientRect();
          return (
            n.scrollWidth > n.clientWidth + 2 ||
            bounds.right > innerWidth + 1 ||
            bounds.left < -1
          );
        })
        .map((n) => [
          n.tagName,
          n.getAttribute("aria-label"),
          n.scrollWidth,
          n.clientWidth,
        ]);
    });
    expect(over, "width " + width).toEqual([]);
  }
});

test("the replay switches between matched decisions and can show an actual failure", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("replay.html", replayRoot).href);
  await expect(page.locator("#load")).toBeHidden({ timeout: 16000 });
  await expect(page.locator("#gates")).toContainText("0 / 8");
  // Pause on the first actual blackout update. Under tracing the next
  // round trip to the browser can exceed the duration of the outage.
  await page.evaluate(() => {
    const status = document.querySelector("#status")!;
    const watch = new MutationObserver(() => {
      if (status.textContent === "Camera off") {
        watch.disconnect();
        document.querySelector<HTMLButtonElement>("#play")!.click();
      }
    });
    watch.observe(status, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await page.locator("#jump").click();
  await expect(page.locator("#status")).toHaveText("Camera off", {
    timeout: 15000,
  });
  await expect(page.locator("#play")).toHaveText("Play");
  const before = await page.locator("#clock").textContent();
  await page.locator("#compare").click();
  await expect(page.locator("#compare")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#clock")).toHaveText(before!);
  await page.locator("#compare").click();
  await expect(page.locator("#compare")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#record").selectOption("4");
  await expect(page.locator("#compare")).toBeHidden();
  await page.locator("#time").evaluate((n) => {
    (n as HTMLInputElement).value = "2000";
    n.dispatchEvent(new Event("input"));
  });
  await expect(page.locator("#status")).toContainText(
    "Missed gate " + (data.miss.passed + 1),
  );
  await page.locator("#record").selectOption("0");
  await page.locator("#time").evaluate((n) => {
    (n as HTMLInputElement).value = "2000";
    n.dispatchEvent(new Event("input"));
  });
  await expect(page.locator("#status")).toHaveText("Finished");
  await expect(page.locator("#gates")).toHaveText("8 / 8 gates");
  await page.locator("#record").selectOption("5");
  await expect(page.locator("#compare")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#time").evaluate((n) => {
    (n as HTMLInputElement).value = "2000";
    n.dispatchEvent(new Event("input"));
  });
  await expect(page.locator("#gates")).toContainText("8 / 8");
  await page.locator("#compare").click();
  await expect(page.locator("#status")).toContainText(
    "Missed gate " + data.wait.gate,
  );
  await expect(page.locator("#compare")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  for (const [hash, option] of [
    ["wait", "5"],
    ["miss", "4"],
    ["compare", "0"],
  ]) {
    await page.goto("about:blank");
    await page.goto(new URL("replay.html", replayRoot).href + "#" + hash);
    await expect(page.locator("#load")).toBeHidden({ timeout: 12000 });
    await expect(page.locator("#record")).toHaveValue(option);
    if (hash !== "miss")
      await expect(page.locator("#compare")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
  }
  expect(errors).toEqual([]);
});
