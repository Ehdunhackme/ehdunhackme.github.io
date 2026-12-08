import { test, expect } from "@playwright/test";

test("article contents work on desktop and stay hidden on mobile", async ({
  page,
  isMobile,
}) => {
  for (const route of [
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
  const snapshot = async () => {
    // The reading surface covers the phone viewport; expose the margin below it.
    if (isMobile) {
      await page.evaluate(() =>
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "instant",
        }),
      );
      await page.waitForTimeout(100);
    }
    return canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  };
  const first = await snapshot();
  await expect(canvas).toHaveCSS("animation-name", "none");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page.locator(".project-board")).toBeVisible();
  await nav.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.locator(".home-introduction")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const second = await snapshot();
  expect(second !== first).toBe(true);
  const still = await canvas.evaluate((el: HTMLCanvasElement) =>
    el.toDataURL(),
  );
  await page.waitForTimeout(250);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(
    still,
  );
});
