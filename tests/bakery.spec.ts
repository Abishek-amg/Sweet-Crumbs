import { test, expect } from "@playwright/test";

function getFutureNonMondayISO(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  if (d.getDay() === 1) {
    d.setDate(d.getDate() + 1);
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getPastDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 2);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

test.describe("Sweet Crumbs Bakery E2E", () => {
  test("Menu page displays items and filters by category", async ({ page }) => {
    await page.goto("/menu");
    await expect(page.getByRole("heading", { name: "Our Daily Menu" })).toBeVisible();

    // Wait for menu items to load
    const cards = page.locator("h2");
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    const allCount = await cards.count();
    expect(allCount).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Drinks", exact: true }).click();
    const drinksCount = await cards.count();
    expect(drinksCount).toBeGreaterThan(0);
    expect(drinksCount).toBeLessThanOrEqual(allCount);

    await page.getByRole("button", { name: "All", exact: true }).click();
    expect(await cards.count()).toBe(allCount);
  });

  test("Signup validation and real signup flow", async ({ page }) => {
    await page.goto("/signup");

    // Password mismatch validation
    await page.fill("#email", "mismatch@test.com");
    await page.fill("#password", "secret123");
    await page.fill("#confirmPassword", "different123");
    await page.click('button[type="submit"]');
    await expect(page.getByText("Passwords do not match.")).toBeVisible();

    // Valid signup with unique email
    const uniqueEmail = `qa_${Date.now()}@gmail.com`;
    await page.fill("#email", uniqueEmail);
    await page.fill("#password", "testpass123");
    await page.fill("#confirmPassword", "testpass123");
    await page.click('button[type="submit"]');

    // Should redirect directly to /my-bookings when auto-confirmed
    await expect(page).toHaveURL(/\/my-bookings/, { timeout: 15_000 });
  });

  test("Customer login, blocked from /admin, invalid & valid booking, My Bookings, and Admin confirm/delete", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const guestName = `QA Guest ${Date.now()}`;
    const bookingDate = getFutureNonMondayISO(12);

    // 1. Invalid login shows error
    await page.goto("/login");
    await page.fill("#email", "user@test.com");
    await page.fill("#password", "wrongpass");
    await page.click('button[type="submit"]');
    await expect(page.getByText(/invalid login credentials/i)).toBeVisible({
      timeout: 10_000,
    });

    // 2. Customer login
    await page.fill("#password", "user123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/my-bookings/, { timeout: 15_000 });

    // 3. Customer blocked from /admin
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin/, { timeout: 10_000 });

    // 4. Booking validation (past date)
    await page.goto("/book");
    await page.fill("#name", guestName);
    await page.fill("#phone", "5551234567");
    await page.fill("#bookingDate", getPastDateISO());
    await page.fill("#bookingTime", "11:30");
    await page.fill("#guests", "2");
    await page.evaluate(() => {
      document.querySelector("form")?.setAttribute("novalidate", "true");
    });
    await page.click('button[type="submit"]');
    await expect(page.getByText(/cannot be in the past/i)).toBeVisible();

    // Invalid guest count (0)
    await page.fill("#bookingDate", bookingDate);
    await page.fill("#guests", "0");
    await page.click('button[type="submit"]');
    await expect(page.getByText(/between 1 and 20/i)).toBeVisible();

    // 5. Valid booking submission
    await page.fill("#guests", "3");
    await page.click('button[type="submit"]');
    await expect(page.getByText(/pending confirmation/i)).toBeVisible({
      timeout: 15_000,
    });

    // 6. Verify booking in My Bookings
    await page.getByRole("button", { name: "My Bookings" }).click();
    await expect(page).toHaveURL(/\/my-bookings/);
    await expect(page.getByText(guestName)).toBeVisible({ timeout: 15_000 });

    // Logout customer -> lands on Home, then navigate to /login for admin
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
    await page.goto("/login");

    // 7. Admin login
    await page.fill("#email", "admin@test.com");
    await page.fill("#password", "admin123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    // Admin navbar only shows Overview, Bookings, Menu
    const navLinks = await page.locator("header nav a").allInnerTexts();
    expect(navLinks).toEqual(["Overview", "Bookings", "Menu"]);

    // 8. Admin confirms & deletes the test booking
    await page.locator('main a[href="/admin/bookings"]').click();
    await expect(page).toHaveURL(/\/admin\/bookings/);

    const row = page.locator("tbody tr", { hasText: guestName });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.getByRole("button", { name: "Confirm" }).click();
    await expect(row.getByText("confirmed")).toBeVisible({ timeout: 10_000 });

    page.once("dialog", (dialog) => dialog.accept());
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(row).toHaveCount(0, { timeout: 10_000 });
  });

  test("Mobile view has no horizontal overflow and toggles mobile menu", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const path of ["/", "/menu", "/login"]) {
      await page.goto(path);
      await page.waitForTimeout(800);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${path}`).toBe(false);
    }

    // Mobile hamburger menu opens and shows links
    await page.goto("/");
    await page.getByRole("button", { name: "Toggle menu" }).click();
    await expect(page.getByRole("link", { name: "Menu" }).last()).toBeVisible();
  });
});
