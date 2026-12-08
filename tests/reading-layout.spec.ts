import { test, expect } from "@playwright/test";

test("article contents link to real sections and work on narrow screens", async ({
  page,
  isMobile,
}) => {
  for (const route of [
    "so101-path-learning",
    "smollertts",
    "2026-us-midterm-election-model",
    "my-opinionated-guide-to-starting-research-early",
  ]) {
    await page.goto(`/writings/${route}/`);
    await page.waitForLoadState("networkidle");
    if (isMobile)
      await page.locator(".article-contents-mobile summary").click();
    const contents = page.locator(".article-contents nav:visible");
    const links = contents.getByRole("link");
    expect(await links.count()).toBeGreaterThan(3);
    for (const link of await links.all()) {
      const href = await link.getAttribute("href");
      await expect(page.locator(href!)).toHaveCount(1);
    }
    const link = links.nth(1);
    const href = (await link.getAttribute("href"))!;
    await link.click();
    const heading = page.locator(href);
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    if (isMobile)
      await expect(
        page.locator(".article-contents-mobile"),
      ).not.toHaveAttribute("open");
    else await expect(link).toHaveAttribute("aria-current", "location");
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
