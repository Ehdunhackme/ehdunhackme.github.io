import { test, expect } from "@playwright/test";

test("narrow writing titles keep their width on hover and keyboard focus", async ({
  page,
}) => {
  for (const width of [320, 390, 450, 451, 700, 833]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/writings/");
    await page.waitForLoadState("networkidle");
    for (const view of ["Compact view", "Detailed view"]) {
      await page.getByRole("button", { name: view, exact: true }).click();
      await expect(page.locator("main")).toHaveAttribute(
        "data-view",
        view === "Compact view" ? "compact" : "detailed",
      );
      await page.mouse.move(0, 0);
      const link = page.locator("#writing-arcbench .writing-section-link");
      const title = link.locator(".writing-section-title");
      const initial = (await title.boundingBox())!;
      expect(initial.width).toBeGreaterThan(200);
      for (const state of ["hover", "focus"] as const) {
        if (state === "hover") await link.hover();
        else {
          await page.mouse.move(0, 0);
          await page.keyboard.press("Tab");
          await link.focus();
        }
        const current = (await title.boundingBox())!;
        expect(current.width).toBeCloseTo(initial.width, 0);
        expect(current.height).toBeCloseTo(initial.height, 0);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
});
