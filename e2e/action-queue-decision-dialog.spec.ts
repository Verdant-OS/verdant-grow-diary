// Browser proof for the Action Queue decision pop-ups at phone size.
//
// SAFETY:
// - Uses a fake session and obviously synthetic grow data.
// - Intercepts every Supabase auth, REST, RPC and edge-function request.
// - Performs no real writes, AI calls, alerts, Action Queue changes, or device control.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { CURRENT_AGREEMENT_LIST } from "../src/constants/agreements";

const PHONE = { width: 393, height: 852 };
const KEYBOARD_OPEN_HEIGHT = 460;
const MOCKED_PROJECT = "chromium-mocked";
const SESSION_KEY = "sb-knkwiiywfkbqznbxwqfh-auth-token";
const FAKE_USER = {
  id: "77777777-7777-4777-8777-777777777777",
  aud: "authenticated",
  email: "action-popup@example.invalid",
  email_confirmed_at: "2020-01-01T00:00:00.000Z",
  confirmed_at: "2020-01-01T00:00:00.000Z",
  user_metadata: { email_verified: true },
};
const GROW_ID = "11111111-1111-4111-8111-111111111111";
const TENT_ID = "22222222-2222-4222-8222-222222222222";
const PLANT_ID = "33333333-3333-4333-8333-333333333333";
const ACTION_ID = "44444444-4444-4444-8444-444444444444";
const SHORT_REASON = "Leaf edges are curling near the light";
const LONG_REASON = `${"Leaf edges curled a little more after each light change. ".repeat(40)}${"Unbroken".repeat(30)}`;
const CREATED_AT = "2026-12-30T10:00:00.000Z";

const AGREEMENT_ROWS = CURRENT_AGREEMENT_LIST.map((agreement) => ({
  agreement_type: agreement.type,
  version: agreement.version,
}));

async function openApp(page: Page, path: string, reason: string) {
  await page.setViewportSize(PHONE);
  await page.addInitScript(
    ({ key, user }) => {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          access_token: "FAKE-ACCESS-TOKEN-NOT-REAL",
          refresh_token: "FAKE-REFRESH-TOKEN-NOT-REAL",
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        }),
      );
    },
    { key: SESSION_KEY, user: FAKE_USER },
  );

  const tables: Record<string, unknown[]> = {
    user_agreement_acceptances: AGREEMENT_ROWS,
    grows: [
      {
        id: GROW_ID,
        name: "Winter run",
        stage: "flower",
        is_archived: false,
        created_at: CREATED_AT,
      },
    ],
    tents: [
      {
        id: TENT_ID,
        grow_id: GROW_ID,
        name: "Flower 5x5",
        is_archived: false,
        created_at: CREATED_AT,
      },
    ],
    plants: [
      {
        id: PLANT_ID,
        grow_id: GROW_ID,
        tent_id: TENT_ID,
        name: "Blue Dream 2",
        is_archived: false,
      },
    ],
  };
  const actionRows = [
    {
      id: ACTION_ID,
      grow_id: GROW_ID,
      tent_id: TENT_ID,
      plant_id: PLANT_ID,
      source: "ai_doctor",
      action_type: "raise_light",
      target_metric: "Light height",
      target_device: null,
      suggested_change: "Raise the light 2 inches",
      reason,
      risk_level: "medium",
      status: "pending_approval",
      approved_at: null,
      rejected_at: null,
      completed_at: null,
      created_at: CREATED_AT,
      updated_at: CREATED_AT,
      originating_timeline_events: [],
    },
  ];
  const transitions: unknown[] = [];

  await page.route(/\/auth\/v1\//, (route, request) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: /\/user/i.test(request.url()) ? JSON.stringify(FAKE_USER) : "{}",
    }),
  );
  await page.route(/\/rest\/v1\//, (route, request) => {
    const table = new URL(request.url()).pathname.split("/rest/v1/")[1] ?? "";
    if (table === "rpc/action_queue_transition") {
      transitions.push(request.postDataJSON());
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "synthetic failure" }),
      });
    }
    const rows = table === "action_queue" ? actionRows : (tables[table] ?? []);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "access-control-expose-headers": "content-range",
        "content-range": rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0",
      },
      body: JSON.stringify(rows),
    });
  });
  await page.route(/\/functions\/v1\//, (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: "{}" }),
  );
  await page.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
  await page.goto(path);
  return transitions;
}

async function openApprove(page: Page) {
  const opener = page.getByRole("button", { name: "Approve action: Raise Light" });
  await expect(opener).toBeVisible({ timeout: 30_000 });
  await opener.click();
  const popup = page.getByRole("dialog", { name: "Approve Action" });
  await expect(popup).toBeVisible();
  // Let the open animation finish so measured boxes are final.
  await popup.evaluate((el) => Promise.all(el.getAnimations().map((item) => item.finished)));
  return { opener, popup };
}

async function expectInside(target: Locator, bottom: number) {
  const box = await target.boundingBox();
  if (!box) throw new Error("expected a visible box");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(bottom);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
}

test.describe("Action Queue decision pop-up at 393x852", () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== MOCKED_PROJECT,
      `phone-size proof runs once, under the ${MOCKED_PROJECT} project`,
    );
  });

  for (const [name, path] of [
    ["list", "/actions"],
    ["detail", `/actions/${ACTION_ID}`],
  ] as const) {
    test(`${name} page shows the decision and keeps the note when a save fails`, async ({
      page,
    }) => {
      const transitions = await openApp(page, path, SHORT_REASON);
      const { opener, popup } = await openApprove(page);

      await expect(popup).toContainText(
        "Plant: Blue Dream 2 · Tent: Flower 5x5 · Grow: Winter run",
      );
      await expect(popup).toContainText("Raise the light 2 inches");
      await expect(popup).toContainText("Medium risk");
      await expect(popup).toContainText(SHORT_REASON);
      await expect(popup.getByRole("heading", { name: "Approve Action" })).toBeFocused();
      await expectInside(popup, PHONE.height);
      await page.screenshot({ path: test.info().outputPath(`${name}-approve.png`) });

      await popup.getByRole("textbox").fill("Checked with the light meter");
      await popup.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(popup.getByRole("alert")).toContainText("Your note is still here.");
      await expect(popup.getByRole("textbox")).toHaveValue("Checked with the light meter");
      expect(transitions).toHaveLength(1);
      await expectInside(popup, PHONE.height);
      await page.screenshot({ path: test.info().outputPath(`${name}-save-failed.png`) });

      await page.keyboard.press("Escape");
      await expect(popup).toBeHidden();
      await expect(opener).toBeFocused();
    });

    test(`${name} page keeps the buttons on screen with a very long reason`, async ({ page }) => {
      await openApp(page, path, LONG_REASON);
      const { popup } = await openApprove(page);
      const confirm = popup.getByRole("button", { name: "Approve", exact: true });
      const dismiss = popup.getByRole("button", { name: "Cancel", exact: true });
      const details = popup.getByRole("region", { name: "Action details" });

      await expectInside(popup, PHONE.height);
      await expectInside(confirm, PHONE.height);
      await expectInside(dismiss, PHONE.height);
      const overflow = await details.evaluate((el) => ({
        vertical: el.scrollHeight - el.clientHeight,
        horizontal: el.scrollWidth - el.clientWidth,
      }));
      expect(overflow.vertical, "the long reason scrolls inside the pop-up").toBeGreaterThan(0);
      expect(overflow.horizontal, "nothing is pushed off the side").toBeLessThanOrEqual(0);
      await page.screenshot({ path: test.info().outputPath(`${name}-long-reason.png`) });

      // Chromium has no on-screen keyboard here, so report the smaller visual
      // viewport a phone reports when one opens.
      await popup.getByRole("textbox").focus();
      await page.evaluate((height) => {
        const viewport = window.visualViewport;
        if (!viewport) throw new Error("visualViewport missing");
        Object.defineProperty(viewport, "height", { configurable: true, get: () => height });
        viewport.dispatchEvent(new Event("resize"));
      }, KEYBOARD_OPEN_HEIGHT);
      await expect
        .poll(async () => {
          const box = await popup.boundingBox();
          return box ? box.y + box.height : Number.POSITIVE_INFINITY;
        })
        .toBeLessThanOrEqual(KEYBOARD_OPEN_HEIGHT);
      await expectInside(confirm, KEYBOARD_OPEN_HEIGHT);
      await expect(popup.getByRole("textbox")).toBeInViewport();
      await page.screenshot({
        path: test.info().outputPath(`${name}-keyboard.png`),
        clip: { x: 0, y: 0, width: PHONE.width, height: KEYBOARD_OPEN_HEIGHT },
      });
    });
  }
});
