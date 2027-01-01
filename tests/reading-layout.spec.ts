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

test("the page background stays solid across routes", async ({ page }) => {
  await page.route("https://chert.dunlichan.com/**", (route) => route.abort());
  for (const path of [
    "/",
    "/about/",
    "/contact/",
    "/projects/",
    "/projects/chert/",
    "/writings/",
    "/writings/2026-us-midterm-election-model/",
    "/writings/crazyflie-racing/",
    "/writings/my-opinionated-guide-to-starting-research-early/",
    "/writings/rather-be-dumb-in-motion/",
    "/writings/smollertts/",
    "/writings/so101-path-learning/",
  ]) {
    const response = await page.goto(path, { waitUntil: "load" });
    expect(response?.status(), path).toBe(200);
    const shell = page.locator(".site-shell, .demo-shell");
    await expect(shell).toBeVisible();
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(20, 20, 20)",
    );
    for (const surface of [page.locator("html"), page.locator("body"), shell]) {
      await expect(surface).toHaveCSS("background-image", "none");
    }
    await expect(shell.locator(":scope > canvas, .network-tail")).toHaveCount(
      0,
    );
  }
});
