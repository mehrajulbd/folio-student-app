import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";

test("administrator configures, clears and rebuilds the registry", async ({
  page,
  browser,
  request,
}) => {
  // This spec replaces data. Only run it inside the walkthrough's disposable schema.
  const target = new URL(process.env.DATABASE_URL);
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(target.hostname);
  expect(target.searchParams.get("schema")).toMatch(
    /^folio_test_[a-f0-9]{12}$/,
  );
  const db = new PrismaClient();
  const action = "/api/actions/configureRegistry";
  const post = (api, fields) => api.post(action, { form: fields });
  try {
    expect((await post(request, { mode: "clear" })).status()).toBe(401);
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto("/");
    await page.getByRole("button", { name: "Admin", exact: true }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/setup$/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByLabel("Registry currency").selectOption("JPY");
    await page.getByRole("button", { name: "Continue" }).click();
    const courses = page.getByRole("slider", { name: "Courses", exact: true });
    const students = page.getByRole("slider", {
      name: "Students",
      exact: true,
    });
    await expect(courses).toHaveValue("24");
    await expect(students).toHaveValue("72");
    const staffCount = page.getByRole("slider", { name: "Staff accounts", exact: true });
    await expect(staffCount).toHaveValue("23");
    await staffCount.press("Home");
    await staffCount.press("ArrowRight");
    await courses.press("Home");
    await expect(students).toBeDisabled();
    await courses.press("ArrowRight");
    for (let i = 0; i < 8; i++) await students.press("ArrowRight");
    await page.getByRole("button", { name: "Review setup" }).click();
    await expect(page.locator("dl")).toContainText("JPY");
    await page.getByRole("button", { name: "Create registry" }).click();
    await expect(page).toHaveURL(/\/desk$/);
    expect(await db.course.count()).toBe(1);
    expect(await db.student.count()).toBe(8);
    expect((await db.charge.findFirst({ orderBy: { id: "asc" } })).amount).toBe(
      1200,
    );

    const staff = await browser.newContext({ baseURL: process.env.E2E_URL });
    await staff.request.post("/api/actions/login", {
      form: {
        email: "staff@folio.example",
        password: process.env.DEMO_PASSWORD,
      },
    });
    expect((await post(staff.request, { mode: "clear" })).status()).toBe(403);
    const replace = {
      mode: "reseed",
      revision: "1",
      currency: "USD",
      courses: "1",
      students: "73",
      staff: "0",
      confirmation: "RESEED",
    };
    expect((await post(page.request, replace)).status()).toBe(422);
    expect(
      (await post(page.request, { mode: "clear", revision: "1" })).status(),
    ).toBe(422);
    expect(await db.student.count()).toBe(8);
    await page.goto("/desk/settings#database");
    await page.getByText("Clear database", { exact: true }).click();
    await page.getByLabel("Type CLEAR to confirm").fill("CLEAR");
    await page
      .getByRole("button", { name: "Permanently clear database" })
      .click();
    await expect(
      page.getByText("Registry data cleared.", { exact: true }),
    ).toBeVisible();
    expect((await post(staff.request, { mode: "clear" })).status()).toBe(401);
    await staff.close();
    const restart = spawnSync(process.execPath, ["prisma/seed.mjs"], {
      encoding: "utf8",
    });
    expect(restart.status).toBe(0);
    expect(await db.account.count()).toBe(1);
    expect((await db.settings.findFirst()).currency).toBe("USD");
    for (const model of [
      "student",
      "session",
      "programme",
      "course",
      "assessment",
      "charge",
      "entry",
      "review",
      "submission",
      "batch",
      "offering",
    ]) {
      expect(await db[model].count(), model).toBe(model === "session" ? 1 : 0);
    }
    await page.getByRole("link", { name: "Configure seed" }).click();
    await page.getByLabel("Registry currency").selectOption("USD");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Review setup" }).click();
    await page.getByLabel("Type RESEED").fill("RESEED");
    await page.getByRole("button", { name: "Replace registry data" }).click();
    await expect(
      page.getByText("Sample data generated.", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    expect(await db.student.count()).toBe(72);
    expect(await db.course.count()).toBe(24);
    expect(await db.account.count({ where: { role: "STAFF" } })).toBe(23);
    expect(
      (
        await post(page.request, {
          mode: "clear",
          revision: "2",
          confirmation: "CLEAR",
        })
      ).status(),
    ).toBe(422);
    expect(await db.student.count()).toBe(72);
  } finally {
    await db.$disconnect();
  }
});
