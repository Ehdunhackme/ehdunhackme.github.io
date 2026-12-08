import { test, expect } from "@playwright/test";

test("journey stays expanded and does not dim other entries", async ({
  page,
}) => {
  await page.goto("/about/");
  const entries = page.locator(".timeline-item");
  await expect(entries).toHaveCount(7);
  for (const entry of await entries.all()) {
    await expect(entry.locator(".timeline-entry")).toBeVisible();
  }
  await expect(page.locator(".timeline-toggle")).toHaveCount(0);
  await entries.first().hover();
  await expect(entries.last()).toHaveCSS("opacity", "1");
  await expect(page.locator(".timeline[data-focus-managed]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("photo controls pause motion and handle consecutive navigation", async ({
  page,
}) => {
  await page.goto("/about/");
  const gallery = page.locator(".timeline-gallery").first();
  await gallery.scrollIntoViewIfNeeded();
  const track = gallery.locator(".timeline-gallery-track");
  await gallery.getByRole("button", { name: "Pause slideshow" }).click();
  await expect(
    gallery.getByRole("button", { name: "Play slideshow" }),
  ).toBeVisible();
  const position = await track.evaluate((el) => el.scrollLeft);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(700);
  expect(
    Math.abs((await track.evaluate((el) => el.scrollLeft)) - position),
  ).toBeLessThan(2);
  await gallery.getByRole("button", { name: "Next image" }).click();
  await gallery.getByRole("button", { name: "Next image" }).click();
  await expect(gallery.locator(".timeline-gallery-position")).toHaveText(
    "3 / 14",
  );
  await gallery.getByRole("button", { name: "Previous image" }).click();
  await expect(gallery.locator(".timeline-gallery-position")).toHaveText(
    "2 / 14",
  );
  await track.focus();
  await page.keyboard.press("ArrowRight");
  await expect(gallery.locator(".timeline-gallery-position")).toHaveText(
    "3 / 14",
  );
  await gallery.getByRole("button", { name: "Play slideshow" }).click();
  await expect(
    gallery.getByRole("button", { name: "Pause slideshow" }),
  ).toBeVisible();
});

test("photos stay still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  const gallery = page.locator(".timeline-gallery").first();
  await gallery.scrollIntoViewIfNeeded();
  await expect(
    gallery.getByRole("button", { name: "Pause slideshow" }),
  ).toBeHidden();
  await gallery.getByRole("button", { name: "Next image" }).click();
  await expect(gallery.locator(".timeline-gallery-position")).toHaveText(
    "2 / 14",
  );
  const track = gallery.locator(".timeline-gallery-track");
  await expect(track).toHaveCSS("scroll-behavior", "auto");
});
