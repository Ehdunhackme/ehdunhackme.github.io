import { test, expect } from "@playwright/test";

test("article contents work on desktop and stay hidden on mobile", async ({
  page,
  isMobile,
}) => {
  for (const route of [
    "crazyflie-racing",
    "so101-path-learning",
    "smollertts",
    "2026-us-midterm-election-model",
    "my-opinionated-guide-to-starting-research-early",
  ]) {
    await page.goto(`/writings/${route}/`, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".writing-post-shell h1")).toBeVisible();
    if (isMobile) {
      await expect(page.locator(".article-contents")).toBeHidden();
      await expect(
        page.getByRole("navigation", { name: "Article contents" }),
      ).toHaveCount(0);
      const article = await page.locator(".writing-post-shell").boundingBox();
      const layout = await page.locator(".writing-layout").boundingBox();
      expect(article!.width).toBeCloseTo(layout!.width, 0);
      expect(article!.y - layout!.y).toBeLessThan(48);
    } else {
      const links = page
        .getByRole("navigation", { name: "Article contents" })
        .getByRole("link");
      await expect.poll(() => links.count()).toBeGreaterThan(3);
      expect(
        await links.evaluateAll((elements) =>
          elements
            .map((element) => element.getAttribute("href")!)
            .filter((href) => document.querySelectorAll(href).length !== 1),
        ),
      ).toEqual([]);
      const link = links.nth(1);
      const href = (await link.getAttribute("href"))!;
      await link.click();
      const heading = page.locator(href);
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await expect(link).toHaveAttribute("aria-current", "location");
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("background gets a fresh layout on return visits and respects reduced motion", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const canvas = page.locator("canvas.ambient-network");
  const snapshot = () =>
    canvas.evaluate((el: HTMLCanvasElement, mobile) => {
      if (!mobile) return el.toDataURL();
      // Compare visible pixels, not PNG encodings or viewport dimensions.
      const pixels = el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data;
      return pixels.some((value, index) => index % 4 === 3 && value !== 0)
        ? "visible"
        : "clear";
    }, isMobile);
  const first = await snapshot();
  if (isMobile) expect(first).toBe("clear");
  await expect(canvas).toHaveCSS("animation-name", "none");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const projects = nav.getByRole("link", { name: "Projects", exact: true });
  await (isMobile ? projects.tap() : projects.click());
  await expect(page.locator(".project-board")).toBeVisible();
  const home = nav.getByRole("link", { name: "Home", exact: true });
  await (isMobile ? home.tap() : home.click());
  await expect(page.locator(".home-introduction")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const second = await snapshot();
  // Phones have no spare side margins, so their canvas remains clear.
  expect(second !== first).toBe(!isMobile);
  const still = await snapshot();
  await page.waitForTimeout(250);
  expect(await snapshot()).toBe(still);
});

test("network stays in the side margins even below the content", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of [
    "/",
    "/about/",
    "/contact/",
    "/projects/",
    "/writings/",
    "/writings/crazyflie-racing/",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" });
    for (const bottom of [false, true]) {
      if (bottom) {
        await page.evaluate(() =>
          window.scrollTo({
            top: document.documentElement.scrollHeight,
            behavior: "instant",
          }),
        );
        await page.waitForTimeout(100);
      }
      const pixels = await page
        .locator("canvas.ambient-network")
        .evaluate((el: HTMLCanvasElement) => {
          const rects = [
            document.querySelector("main")!,
            document.querySelector(".site-header")!,
          ].map((e) => e.getBoundingClientRect());
          const scale = el.width / document.documentElement.clientWidth;
          const left = Math.floor(
            (Math.min(...rects.map((r) => r.left)) - 24) * scale,
          );
          const right = Math.ceil(
            (Math.max(...rects.map((r) => r.right)) + 24) * scale,
          );
          const data = el
            .getContext("2d")!
            .getImageData(0, 0, el.width, el.height).data;
          const result = { left: 0, centre: 0, right: 0 };
          for (let y = 0; y < el.height; y++) {
            for (let x = 0; x < el.width; x++) {
              if (!data[(y * el.width + x) * 4 + 3]) continue;
              if (x < left) result.left++;
              else if (x >= right) result.right++;
              else result.centre++;
            }
          }
          return result;
        });
      expect(pixels.centre).toBe(0);
      if (isMobile) {
        expect(pixels.left + pixels.right).toBe(0);
      } else {
        expect(pixels.left).toBeGreaterThan(0);
        expect(pixels.right).toBeGreaterThan(0);
      }
    }
  }
});
