import { expect, test, type Locator, type Page } from "@playwright/test";

// Public layout only. Use the mocked browser project and do not invoke a tool.
test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: "block" });

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("A page origin is required for the public browser checks.");
  const origin = new URL(baseURL).origin;
  await page.route("**/*", (route) => {
    const request = route.request();
    return request.method() === "GET" && new URL(request.url()).origin === origin
      ? route.continue()
      : route.abort();
  });
});

async function expectPageToFit(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const layout = await page.evaluate(() => ({
    available: document.documentElement.clientWidth,
    used: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
  }));
  expect(layout.used).toBeLessThanOrEqual(layout.available + 1);
}

async function expectToolTextToFit(card: Locator) {
  await expect(card.locator("h3 + p")).toBeVisible();
  const overflow = await card.evaluate((el) => {
    const style = getComputedStyle(el);
    const start = el.getBoundingClientRect().left + el.clientLeft;
    const left = start + parseFloat(style.paddingLeft);
    const right = start + el.clientWidth - parseFloat(style.paddingRight);

    // Measure the text itself. A narrow box can still let a long identifier spill out.
    return Array.from(el.querySelectorAll("h3, h3 + p"), (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      return Math.max(left - text.left, text.right - right);
    });
  });
  expect(overflow).toHaveLength(2);
  for (const pixels of overflow) expect(pixels).toBeLessThanOrEqual(1);
}

async function expectLocalScroll(container: Locator) {
  await expect(container).toBeVisible();
  const sizes = await container.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
    return {
      right: el.getBoundingClientRect().right,
      viewport: document.documentElement.clientWidth,
      offset: el.scrollLeft,
    };
  });
  expect(sizes.right).toBeLessThanOrEqual(sizes.viewport + 1);
  expect(sizes.offset).toBeGreaterThan(0);
}

for (const width of [320, 390]) {
  test.describe(`public pages at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("Sour Diesel keeps the wide comparison table inside the sidebar", async ({ page }) => {
      await page.goto("/cultivars/sour-diesel");
      await expect(page.getByRole("heading", { level: 1, name: "Sour Diesel" })).toBeVisible();
      const table = page
        .locator("aside table")
        .filter({ has: page.getByRole("columnheader", { name: "Seed type", exact: true }) });
      await expect(table).toHaveCount(1);
      await expectPageToFit(page);
      await expectLocalScroll(table.locator(".."));
    });

    test("MCP wraps the long issuer and tool labels but keeps the code scrollable", async ({
      page,
    }) => {
      await page.goto("/docs/mcp-api");
      await expect(page.locator("#endpoint li code").first()).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "get_latest_sensor_snapshot", level: 2 }),
      ).toBeVisible();
      const button = page.getByTestId("tool-explorer-run-get_latest_sensor_snapshot");
      await expect(button).toBeVisible();
      await expectPageToFit(page);
      const sensor = page.getByTestId("tool-explorer-get_latest_sensor_snapshot");
      await expect(
        sensor.getByRole("heading", { level: 3, name: "get_latest_sensor_snapshot", exact: true }),
      ).toBeVisible();
      await expect(sensor.locator("h3 code")).toHaveText("get_latest_sensor_snapshot");
      await expectToolTextToFit(sensor);
      expect(
        await button.evaluate(
          (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
        ),
      ).toBe(true);
      await expectLocalScroll(page.locator("#endpoint pre"));
    });
  });
}

test.describe("Sour Diesel on desktop", () => {
  test.use({ viewport: { width: 1366, height: 850 } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/cultivars/sour-diesel");
    await expect(page.getByRole("heading", { level: 1, name: "Sour Diesel" })).toBeVisible();
    await expectPageToFit(page);
  });

  test("the first Sources click brings its heading into view", async ({ page }) => {
    await page.getByRole("link", { name: "Sources", exact: true }).click();
    await expect(page).toHaveURL(/#sources$/);
    const heading = page.locator("#sources").getByRole("heading", { name: /^Sources/ });
    await expect(heading).toBeInViewport({ ratio: 1 });
  });

  test("Tab reveals the second comparison table and the arrow key scrolls it", async ({ page }) => {
    const tables = page.locator("aside table");
    const lineage = tables.filter({ has: page.getByRole("columnheader", { name: "Claim" }) });
    const comparison = tables.filter({
      has: page.getByRole("columnheader", { name: "Seed type" }),
    });
    const first = lineage.locator("..");
    const second = comparison.locator("..");

    // WebKit skips scroll containers without an explicit tab stop.
    await page.getByRole("link", { name: "Sources", exact: true }).focus();
    for (const [region, name] of [
      [first, "Lineage claims"],
      [second, "Same name, different plant"],
    ] as const) {
      await expect(region).toHaveAttribute("tabindex", "0");
      await expect(region).toHaveRole("region");
      await expect(region).toHaveAccessibleName(name);
      await page.keyboard.press("Tab");
      await expect(region).toBeFocused();
      await expect(region).toBeInViewport({ ratio: 0.5 });
      const scrollLeft = () => region.evaluate((el) => el.scrollLeft);
      const start = await scrollLeft();
      await page.keyboard.press("ArrowRight");
      await expect.poll(scrollLeft).toBeGreaterThan(start);
    }
  });
});
