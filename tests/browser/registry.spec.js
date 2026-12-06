import { test, expect, chromium } from "@playwright/test";
import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { strToU8, zipSync } from "fflate";
const login = async (p, label) => {
  await p.goto("/login");
  await p.getByRole("button", { name: label, exact: true }).click();
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    p.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
};
const logout = async (p) => {
  await p.getByRole("button", { name: "Sign out" }).click();
  await expect(
    p.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
};
const nav = (p, n) =>
  p
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: n, exact: true })
    .click();
const tab = (scope, name) =>
  scope.getByRole("tab", { name, exact: true }).click();
const fold = (scope, label) =>
  scope.locator("summary").filter({ hasText: label }).first().click();
const press = (p, n) => p.getByRole("button", { name: n, exact: true }).click();
test("seeded lists expose later records and preserve filters, tabs and full balances", async ({
  page,
}) => {
  const next = async (label) => {
    const pager = page.getByRole("navigation", {
      name: label + " pagination",
      exact: true,
    });
    await pager.getByRole("button", { name: "Next" }).click();
    await expect(pager).toContainText("Page 2 of");
  };
  await login(page, "Admin");
  for (const label of ["Overdue", "Credits", "Due today"]) {
    await tab(page, label);
    await next(label);
  }
  await nav(page, "Students");
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("Enrolled");
  await expect(page).toHaveURL(/status=Enrolled/);
  const register = page.getByRole("navigation", {
    name: "Student register pagination",
  });
  await expect(
    register.getByRole("button", { name: "Previous" }),
  ).toBeDisabled();
  const thirdPage = register.getByRole("button", {
    name: "Page 3",
    exact: true,
  });
  await thirdPage.focus();
  await thirdPage.press("Enter");
  await expect(thirdPage).toHaveAttribute("aria-current", "page");
  await expect(register).toContainText("Page 3 of");
  await expect(register).toContainText("41–60");
  expect(new URL(page.url()).searchParams.get("status")).toBe("Enrolled");
  const sampleName = await page
    .locator(".ledger tbody tr")
    .first()
    .locator("a")
    .innerText();
  const code = sampleName.match(/SMS-\d{4}-\d+/)[0];
  await page.getByRole("searchbox").fill(code);
  await expect(page.locator(".ledger tbody tr")).toHaveCount(1);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  await page.getByRole("searchbox").fill("Asha Sen");
  await page.getByRole("link", { name: /Asha Sen/ }).click();
  await tab(page, "Fees");
  const charge = page.locator(".charge").first();
  const balance = await charge.locator(".charge-title strong").innerText();
  await next("Environmental Science tuition transactions");
  await expect(charge.locator(".charge-title strong")).toHaveText(balance);
  await next("Charges");
  await tab(page, "Marksheet");
  await next("Marksheet");
  await nav(page, "Fees");
  await tab(page, "Recent receipts");
  const receipts = page.getByRole("navigation", {
    name: "Receipts pagination",
  });
  await receipts.getByRole("button", { name: "Page 3", exact: true }).click();
  await expect(receipts).toContainText("Page 3 of");
  await page.reload();
  await expect(
    page.getByRole("tab", { name: "Recent receipts" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: /RCPT-/ }).first().click();
  await expect(
    page.getByRole("heading", { name: "Payment receipt" }),
  ).toBeVisible();
  await nav(page, "Reconciliation");
  await next("Open cases");
  await tab(page, "Decision history");
  await next("Decision history");
  await nav(page, "Settings");
  for (const [name, label] of [
    ["Staff", "Staff"],
    ["Programmes", "Programmes"],
    ["Batches", "Batches"],
    ["Courses", "Courses"],
    ["Offerings", "Course offerings"],
  ]) {
    await tab(page, name);
    await next(label);
  }
  await nav(page, "Assessments");
  await next("Assessments");
  await page
    .getByRole("link", { name: /Field study/ })
    .first()
    .click();
  await next("Roster");
  await tab(page, "Bulk grade import");
  await page.getByLabel("Completed CSV").setInputFiles({
    name: "preview.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "student_id,name,grade\n" + "unknown,Example,50\n".repeat(300),
    ),
  });
  await press(page, "Preview import");
  const preview = page.getByRole("navigation", {
    name: "Import preview pagination",
  });
  await preview.getByText("Jump to page").click();
  const field = preview.getByRole("spinbutton", { name: "Page" });
  await field.fill("16");
  await field.press("Enter");
  expect(await field.evaluate((input) => input.validity.rangeOverflow)).toBe(
    true,
  );
  await field.fill("8");
  await field.press("Enter");
  await expect(
    preview.getByRole("button", { name: "Page 8", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(preview.getByText("…", { exact: true })).toHaveCount(2);
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 740 });
  const lastPage = preview.getByRole("button", {
    name: "Page 15",
    exact: true,
  });
  await lastPage.click();
  await expect(
    preview.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  expect(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.setViewportSize(desktop);
  await logout(page);
  await login(page, "Student · Asha");
  await next("My assessments");
  await nav(page, "My results");
  await next("Published results");
  await logout(page);
});
test("dashboard shortcuts prefill the selected charge and display preferences follow the user", async ({
  page,
}) => {
  await login(page, "Registry staff");
  const summary = page.getByRole("tab", { name: "Summary", exact: true });
  await expect(summary).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Summary" })).toContainText(
    "Registered students",
  );
  await summary.press("ArrowRight");
  await expect(page.getByRole("tabpanel", { name: "Summary" })).toBeHidden();
  const toolbar = page.getByRole("group", { name: "Display options" });
  await toolbar.getByRole("button", { name: "Grid", exact: true }).click();
  await toolbar.getByRole("button", { name: "Compact" }).click();
  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  const reopen = page.getByRole("button", { name: "Open sidebar" });
  await collapse.press("Enter");
  await expect(reopen).toHaveAttribute("aria-expanded", "false");
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Fees" }),
  ).toBeVisible();
  await expect(page.locator(".sidebar")).toHaveCSS("width", "64px");
  for (const queue of ["Overdue", "Due today", "Credits"]) {
    await tab(page, queue);
    const row = page
      .getByRole("tabpanel", { name: queue, exact: true })
      .locator("tbody tr")
      .first();
    const name = await row
      .locator("td:first-child a")
      .evaluate((el) => el.firstChild.textContent);
    const description = await row.locator("td").nth(1).innerText();
    const amount = (await row.locator("strong").innerText()).replace(
      /[^0-9.]/g,
      "",
    );
    const action = row.getByRole("link", {
      name: queue === "Credits" ? "Manage credit" : "Collect payment",
    });
    const target = new URL(await action.getAttribute("href"), page.url());
    await action.click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    if (queue === "Credits") {
      const charge = page.locator(".charge");
      await expect(charge).toHaveCount(1);
      await expect(
        charge.getByRole("heading", { name: description }),
      ).toBeVisible();
      const form = charge.locator("details[open] form").first();
      await expect(form.locator("[name=chargeId]")).toHaveValue(
        target.searchParams.get("credit"),
      );
      if (await form.locator("[name=kind]").count()) {
        await expect(form.locator("[name=kind]")).toHaveValue("Refund");
        await expect(form.locator("[name=amount]")).toHaveValue(amount);
      } else {
        expect(
          Number(await form.locator("[name=amount]").inputValue()),
        ).toBeGreaterThan(0);
      }
    } else {
      await expect(page.locator("[name=chargeId]")).toHaveValue(
        target.searchParams.get("charge"),
      );
      await expect(page.locator("[name=amount]")).toHaveValue(amount);
    }
    await nav(page, "Overview");
  }
  await nav(page, "Students");
  await expect(
    page.getByRole("heading", { name: "Student register" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    toolbar.getByRole("button", { name: "Grid", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    toolbar.getByRole("button", { name: "Compact" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".ledger tbody")).toHaveCSS("display", "grid");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeHidden();
  await reopen.press("Enter");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await toolbar.getByRole("button", { name: "Table", exact: true }).click();
  await expect(page.locator(".ledger tbody")).toHaveCSS(
    "display",
    "table-row-group",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("student register filters immediately and debounces typing", async ({
  page,
}) => {
  await login(page, "Registry staff");
  await nav(page, "Students");
  await expect(
    page.getByRole("heading", { name: "Student register" }),
  ).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search students" });
  const rows = page.locator(".ledger tbody tr");
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();
  const code = await rows.first().locator("small").innerText();
  const programme = await rows.first().getByRole("cell").nth(1).innerText();
  const status = await rows.first().getByRole("cell").nth(3).innerText();
  const clockStart = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: clockStart });
  await page.clock.pauseAt(new Date(clockStart.getTime() + 1000));

  await search.fill("unfinished");
  await page.clock.runFor(150);
  await search.fill(code.toLowerCase());
  await page.clock.runFor(249);
  expect(new URL(page.url()).search).toBe("");
  await expect(rows).toHaveCount(total);
  await page.clock.runFor(1);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(code);
  await expect(search).toBeFocused();
  await page.clock.resume();

  await page
    .getByRole("combobox", { name: "Programme", exact: true })
    .selectOption({ label: programme });
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption(status);
  await expect(page).toHaveURL(/programme=.*status=/);
  await page.reload();
  await expect(search).toHaveValue(code.toLowerCase());
  await expect(rows).toHaveCount(1);
  await search.fill("no such student");
  await search.press("Enter");
  await expect(
    page.getByText("No students match.", { exact: false }),
  ).toBeVisible();
  await search.fill("pending");
  await press(page, "Reset");
  await page.clock.runFor(300);
  await expect(rows).toHaveCount(total);
  await expect(search).toHaveValue("");
  await expect(page).toHaveURL(/\/desk\/students$/);
  await logout(page);
});
async function chooseBatch(
  scope,
  programme,
  batch,
  year = String(new Date().getUTCFullYear()),
) {
  const select = (name) => scope.getByRole("combobox", { name, exact: true });
  await select("Programme").selectOption({ label: programme });
  await select("Batch").selectOption({ label: batch });
  await select("Academic year").selectOption({ label: year });
}
const file = (name = "review.pdf") => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\nreviewer fixture\n%%EOF"),
});
test("keyboard fee collection issues one printable receipt and updates the dashboard", async ({
  page: p,
}, info) => {
  await login(p, "Registry staff");
  const collected = p
    .locator(".financial-kpis > div")
    .filter({ hasText: "Collected today" });
  const before = Number(
    (await collected.locator("strong").innerText()).replace(/[^0-9.]/g, ""),
  );
  await nav(p, "Fees");
  const search = p.getByRole("combobox", { name: "Find a student" });
  await expect(search).toBeFocused();
  await search.fill("missing-student");
  await expect(p.getByText("No students match this search.")).toBeVisible();
  await search.fill("leo");
  const match = p.getByRole("option", { name: /Leo Silva/ });
  await expect(match).toBeVisible();
  const code = (await match.innerText()).match(/SMS-\d{4}-\d+/)[0];
  await search.press("Escape");
  await expect(match).toBeHidden();
  await search.fill(code);
  await expect(match).toBeVisible();
  await search.press("ArrowDown");
  await expect(match).toHaveAttribute("aria-selected", "true");
  await search.press("Enter");
  const amount = p.getByLabel("Amount received (USD)", { exact: true });
  await expect(amount).toBeFocused();
  const form = p.locator(".cashier-form");
  const details = await form.evaluate((el) =>
    Object.fromEntries(new FormData(el)),
  );
  await amount.fill("12.34");
  await amount.press("Enter");
  await expect(
    p.getByRole("heading", { name: "Payment receipt" }),
  ).toBeVisible();
  const receiptURL = p.url();
  const number = await p.locator(".payment-receipt header strong").innerText();
  await expect(p.locator(".payment-receipt")).toContainText("Leo Silva");
  await expect(p.locator(".receipt-total")).toContainText("USD 12.34");
  const replay = await p.request.post("/api/actions/payment", {
    form: { ...details, amount: "12.34" },
  });
  expect((await replay.json()).receiptId).toBe(
    Number(receiptURL.split("/").pop()),
  );
  await p.emulateMedia({ media: "print" });
  await expect(
    p.getByRole("navigation", { name: "Main navigation" }),
  ).toBeHidden();
  await expect(p.getByRole("button", { name: "Print receipt" })).toBeHidden();
  await p.screenshot({ path: info.outputPath("payment-receipt.png") });
  await p.emulateMedia({ media: "screen" });
  await p.getByRole("link", { name: "Recent receipts" }).click();
  await p.getByRole("link", { name: number }).click();
  await expect(p).toHaveURL(receiptURL);
  await nav(p, "Overview");
  await expect(collected).toContainText(
    new Intl.NumberFormat("en", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(before + 12.34),
  );
  await nav(p, "Fees");
  const tabs = p.getByRole("tab", { name: "Collect fees" });
  await tabs.focus();
  await tabs.press("ArrowRight");
  await expect(p.getByRole("tab", { name: "Recent receipts" })).toBeFocused();
  await p.setViewportSize({ width: 320, height: 700 });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await logout(p);
  expect((await p.request.get("/api/fees/students?q=Leo")).status()).toBe(401);
  await login(p, "Student · Maya");
  expect((await p.request.get("/api/fees/students?q=Leo")).status()).toBe(403);
  await p.goto(receiptURL);
  await expect(p).toHaveURL(/\/student$/);
});
test("admin creates registry staff and staff can recover a student's account", async ({
  page: p,
  browser,
}) => {
  const email = "new.staff@review.example";
  const password = randomBytes(16).toString("hex");
  await login(p, "Admin");
  await nav(p, "Settings");
  await tab(p, "Staff");
  await fold(p, "Add staff account");
  const staffForm = p
    .locator("form")
    .filter({ has: p.getByRole("button", { name: "Create staff account" }) });
  await staffForm.getByLabel("Full name").fill("New staff member");
  await staffForm.getByLabel("Email address").fill(email);
  await staffForm.getByLabel("Staff password").fill(password);
  await press(staffForm, "Create staff account");
  await expect(p.getByRole("cell", { name: email })).toBeVisible();
  await logout(p);
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await press(p, "Sign in");
  await nav(p, "Students");
  expect(
    (await p.request.post("/api/actions/createStaff", { form: {} })).status(),
  ).toBe(403);
  await p.getByRole("link", { name: /Ada Brooks/ }).click();
  await fold(p, "Reset student password");
  const studentId = new URL(p.url()).pathname.split("/").pop();
  const learner = await browser.newContext({ baseURL: process.env.E2E_URL });
  try {
    const credentials = {
      email: "ada@folio.example",
      password: process.env.DEMO_PASSWORD,
    };
    const signIn = (password) =>
      learner.request.post("/api/actions/login", {
        form: { ...credentials, password },
      });
    expect((await signIn(credentials.password)).ok()).toBe(true);
    expect(
      (
        await learner.request.post("/api/actions/resetStudentPassword", {
          form: { studentId, password: "learn1" },
        })
      ).status(),
    ).toBe(403);
    for (const password of ["abc12", "abcdef"]) {
      expect(
        (
          await p.request.post("/api/actions/resetStudentPassword", {
            form: { studentId, password },
          })
        ).status(),
      ).toBe(422);
    }
    await p.getByLabel("New password").fill("learn1");
    await press(p, "Reset password");
    await expect(p.getByRole("status")).toContainText("Password reset");
    expect(
      (
        await learner.request.post("/api/actions/upload", { form: {} })
      ).status(),
    ).toBe(401);
    expect((await signIn(credentials.password)).status()).toBe(401);
    expect((await signIn("learn1")).ok()).toBe(true);
  } finally {
    await learner.close();
  }
});

test("course offerings distinguish the same batch name across academic years", async ({
  page: p,
}) => {
  await login(p, "Admin");
  await nav(p, "Settings");
  await tab(p, "Batches");
  await fold(p, "Add batch");
  const batch = p.locator("details").filter({
    has: p.getByRole("button", { name: "Create batch", exact: true }),
  });
  await batch
    .getByLabel("Programme", { exact: true })
    .selectOption({ label: "Design Studies" });
  await batch.getByLabel("Batch name").fill("Design A");
  await batch.getByLabel("Academic year").fill("2100");
  await press(batch, "Create batch");
  await expect(batch.getByRole("status")).toBeVisible();
  await tab(p, "Offerings");
  await fold(p, "Add offering");
  const offering = p.locator("details").filter({
    has: p.getByRole("button", { name: "Create offering", exact: true }),
  });
  await offering
    .getByLabel("Course", { exact: true })
    .selectOption({ label: "Software Engineering" });
  await chooseBatch(offering, "Design Studies", "Design A", "2100");
  await offering
    .getByLabel("Programme", { exact: true })
    .selectOption({ label: "Computing" });
  await expect(offering.getByLabel("Academic year")).toBeDisabled();
  await expect(offering.getByLabel("Batch", { exact: true })).toHaveValue("");
  await chooseBatch(offering, "Design Studies", "Design A", "2100");
  await press(offering, "Create offering");
  await expect(offering.getByRole("status")).toBeVisible();
  await expect(offering.getByLabel("Programme", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    p.getByRole("row").filter({ hasText: "Design A · 2100" }),
  ).toContainText("Software Engineering");
});
test("enrol a student, post a partial payment, reconcile credit and approve a refund", async ({
  page: p,
}) => {
  await login(p, "Registry staff");
  await tab(p, "Credits");
  await expect(
    p.getByRole("heading", { name: "Credits to reconcile" }),
  ).toBeVisible();
  await p.getByRole("link", { name: "Enrol student" }).click();
  await p.getByLabel("Full name").fill("Jamie Reviewer");
  await p.getByLabel("Email address").fill("jamie@review.example");
  await p.getByLabel("Date of birth").fill("2000-05-02");
  await chooseBatch(p, "Design Studies", "Design A");
  await p.getByLabel("Initial sign-in").fill("learn1");
  await press(p, "Create student");
  await expect(
    p.getByRole("heading", { name: "Jamie Reviewer" }),
  ).toBeVisible();
  await expect(p.getByText(/SMS-\d{4}-\d{4}/).first()).toBeVisible();
  await tab(p, "Fees");
  await fold(p, "Record payment");
  await p.getByLabel("Amount (USD)", { exact: true }).first().fill("375");
  await p.getByLabel("Reference number").fill("WALK-01");
  await press(p, "Record payment");
  await expect(p.getByRole("cell", { name: "WALK-01" })).toBeVisible();
  await nav(p, "Students");
  await p.getByLabel("Search students").fill("Jamie");
  await expect(p).toHaveURL(/q=Jamie/);
  await expect(p.getByRole("link", { name: /Jamie Reviewer/ })).toBeVisible();
  await nav(p, "Overview");
  await tab(p, "Credits");
  await p
    .getByRole("link", { name: /Eli Morgan/ })
    .first()
    .click();
  const tuition = p.locator("article.charge").first();
  await fold(tuition, "Apply credit");
  const apply = tuition.locator("form").filter({
    has: p.getByRole("button", { name: "Apply credit", exact: true }),
  });
  await apply.getByLabel("Amount").fill("30");
  await press(apply, "Apply credit");
  await expect(tuition.getByText("USD 70.00", { exact: true })).toBeVisible();
  await fold(tuition, "Request financial review");
  const review = tuition.locator("form").filter({
    has: p.getByRole("button", { name: "Send for admin approval" }),
  });
  await review.getByLabel("Amount").fill("20");
  await review.getByLabel("Reason").fill("Returned to original payment method");
  await press(review, "Send for admin approval");
  await expect(review.getByRole("status")).toBeVisible();
  await logout(p);
  await login(p, "Admin");
  await nav(p, "Reconciliation");
  const item = p
    .locator(".case")
    .filter({ hasText: "Returned to original payment method" });
  await fold(item, "Review case");
  await item
    .getByRole("combobox", { name: "Decision", exact: true })
    .selectOption("approve");
  await item.getByLabel("Decision reason").fill("Refund receipt verified");
  await press(item, "Record decision");
  await expect(
    p.getByText("Approved · Refund receipt verified", { exact: false }),
  ).toBeVisible();
  await item.getByRole("link", { name: "Eli Morgan" }).click();
  await expect(p.getByText("USD 50.00", { exact: true })).toBeVisible();
});
test("mobile submission, failed replacement, CSV preview, partial release, correction and withholding", async ({
  page: p,
  browser,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await login(p, "Student · Maya");
  await expect(
    p.getByRole("heading", { name: "My assessments" }),
  ).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  const portfolio = p
    .locator(".assignment")
    .filter({ has: p.getByRole("heading", { name: "Portfolio study" }) });
  await fold(portfolio, "Submit coursework");
  const source = await browser.newPage();
  await source.setContent(
    '<p>Portfolio cover</p><p style="break-before: page">Portfolio notes</p>',
  );
  const pdf = await source.pdf();
  await source.close();
  await portfolio
    .locator("input[type=file]")
    .setInputFiles({ ...file(), buffer: pdf });
  await press(portfolio, "Preview review.pdf");
  const dialog = p.getByRole("dialog");
  await expect(dialog).toContainText("Portfolio cover");
  await press(dialog, "Next");
  await expect(dialog).toContainText("Portfolio notes");
  await p.keyboard.press("Escape");
  await press(portfolio, "Submit file");
  await expect(portfolio.getByText(/Version 1/)).toBeVisible();
  await press(portfolio, "Preview review.pdf");
  await expect(dialog).toContainText("Portfolio cover");
  await press(dialog, "Close preview");
  const replace = portfolio
    .locator("summary")
    .filter({ hasText: "Replace file" });
  if (!(await portfolio.locator("input[type=file]").isVisible()))
    await replace.click();
  await portfolio
    .locator("input[type=file]")
    .setInputFiles({ ...file(), buffer: Buffer.from("invalid") });
  await press(portfolio, "Replace submission");
  await expect(portfolio.getByRole("alert")).toBeVisible();
  await expect(portfolio.getByText(/Version 1/)).toBeVisible();
  const wordNamespace =
    "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const docx = zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "word/document.xml": strToU8(
      `<w:document xmlns:w="${wordNamespace}"><w:body><w:p><w:r><w:t>Revised portfolio</w:t></w:r></w:p></w:body></w:document>`,
    ),
  });
  await portfolio.locator("input[type=file]").setInputFiles({
    name: "revised.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from(docx),
  });
  await press(portfolio, "Preview revised.docx");
  await expect(
    dialog.frameLocator("iframe").getByText("Revised portfolio"),
  ).toBeVisible();
  await press(dialog, "Close preview");
  await press(portfolio, "Replace submission");
  await expect(portfolio.getByText(/Version 2/)).toBeVisible();
  const href = await portfolio
    .getByRole("link", { name: "revised.docx" })
    .getAttribute("href");
  await nav(p, "My results");
  await expect(p.getByText(/has not been released/)).toBeVisible();
  const staff = await browser.newPage({ baseURL: process.env.E2E_URL });
  try {
    await login(staff, "Registry staff");
    await nav(staff, "Assessments");
    await staff.getByRole("link", { name: /Portfolio study/ }).click();
    await press(staff, "Preview revised.docx");
    const staffDialog = staff.getByRole("dialog");
    await expect(
      staffDialog.frameLocator("iframe").getByText("Revised portfolio"),
    ).toBeVisible();
    const submissionDownload = staff.waitForEvent("download");
    await staffDialog.getByRole("link", { name: "Download original" }).click();
    expect((await submissionDownload).suggestedFilename()).toMatch(
      /^Visual Communication_Design A_\d{4}_Design Studies_Portfolio study_Maya Chen_A\d+_SMS-\d{4}-\d+_v2_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.docx$/,
    );
    await press(staffDialog, "Close preview");
    await tab(staff, "Bulk grade import");
    const downloading = staff.waitForEvent("download");
    await staff.getByRole("link", { name: "Download roster as CSV" }).click();
    const csvDownload = await downloading;
    expect(csvDownload.suggestedFilename()).toMatch(
      /^Visual Communication_Design A_\d{4}_Design Studies_Portfolio study_A\d+_grade-roster\.csv$/,
    );
    const path = await csvDownload.path();
    const csv = (await fs.readFile(path, "utf8"))
      .split("\r\n")
      .map((row) =>
        row.includes("Maya Chen") ? row.replace(/,[^,]*$/, ",69") : row,
      )
      .join("\r\n");
    await staff.getByLabel("Completed CSV").setInputFiles({
      name: "marks.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await press(staff, "Preview marks.csv");
    await expect(staffDialog).toContainText("student_id,name,grade");
    await press(staffDialog, "Close preview");
    await press(staff, "Preview import");
    await expect(staff.getByText("1 changed grades")).toBeVisible();
    await press(staff, "Confirm import");
    await expect(
      staff.getByText("Grades imported. Publication is separate."),
    ).toBeVisible();
    const excelDownload = staff.waitForEvent("download");
    await staff.getByRole("link", { name: "Download roster as Excel" }).click();
    const workbook = new ExcelJS.Workbook();
    const xlsxDownload = await excelDownload;
    expect(xlsxDownload.suggestedFilename()).toBe(csvDownload.suggestedFilename().replace(/\.csv$/, ".xlsx"));
    await workbook.xlsx.readFile(await xlsxDownload.path());
    const sheet = workbook.worksheets[0];
    sheet.eachRow((row, number) => {
      if (number === 1) return;
      expect(row.getCell(3).value).toBeNull();
      if (row.getCell(2).value === "Maya Chen") row.getCell(3).value = 70;
    });
    await staff.getByLabel("Completed CSV or XLSX").setInputFiles({
      name: "marks.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: await workbook.xlsx.writeBuffer(),
    });
    await press(staff, "Preview import");
    await expect(staff.getByText("Maya Chen · 69 → 70")).toBeVisible();
    await press(staff, "Confirm import");
    await expect(staff.getByText("Grades imported. Publication is separate.")).toBeVisible();
    await tab(staff, "Submissions");
    await staff.getByRole("link", { name: /Maya Chen/ }).click();
    await press(staff, "Publish marksheet");
    await expect(
      staff.getByRole("button", { name: "Withhold marksheet" }),
    ).toBeVisible();
    await p.reload();
    await expect(p.getByText("Distinction", { exact: true })).toBeVisible();
    await expect(p.getByText("Pending", { exact: true }).first()).toBeVisible();
    await staff.getByRole("link", { name: "Portfolio study" }).click();
    const row = staff.getByRole("row").filter({ hasText: "Maya Chen" });
    await fold(row, "70 · Distinction");
    await row.getByLabel("Grade for Maya Chen").fill("39");
    await press(row, "Save grade");
    await expect(row.locator("summary")).toHaveText("39 · Fail");
    await p.reload();
    await expect(p.getByText("Distinction", { exact: true })).toBeVisible();
    await tab(staff, "Submissions");
    await staff.getByRole("link", { name: /Maya Chen/ }).click();
    await press(staff, "Republish marksheet");
    await expect(staff.getByRole("status")).toBeVisible();
    await p.reload();
    await expect(p.getByText("Fail", { exact: true })).toBeVisible();
    await press(staff, "Withhold marksheet");
    await expect(
      staff.getByRole("button", { name: "Publish marksheet" }),
    ).toBeVisible();
    await p.reload();
    await expect(p.getByText(/has not been released/)).toBeVisible();
  } finally {
    await staff.close();
  }
  await logout(p);
  await login(p, "Student · Eli");
  expect((await p.request.get(href)).status()).toBe(404);
  expect(
    (
      await p.request.post("/api/actions/grade", {
        form: { submissionId: "1", grade: "100" },
      })
    ).status(),
  ).toBe(403);
});
// Chrome disables PWA installation in incognito. Use a temporary, normal profile.
const installTest = test.extend({
  studentBrowser: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      baseURL: process.env.E2E_URL,
      executablePath: process.env.CHROME_PATH || undefined,
      headless: true,
    });
    try {
      await use(context);
    } finally {
      await context.close();
    }
  },
});
installTest(
  "seeded student states, private offline fallback and install guide",
  async ({ studentBrowser: context }) => {
    const p = context.pages()[0];
    await p.setViewportSize({ width: 360, height: 800 });
    await login(p, "Student · Noor");
    await nav(p, "My results");
    await expect(p.getByText("Merit", { exact: true })).toBeVisible();
    await expect(p.getByText("0", { exact: true })).toBeVisible();
    await nav(p, "My assessments");
    const r = p
      .locator(".assignment")
      .filter({ hasText: "Typography critique" });
    await expect(
      r.getByText("The deadline has passed. Your submission is retained."),
    ).toBeVisible();
    await nav(p, "Install app");
    await expect(
      p.getByRole("heading", { name: "iPhone or iPad" }),
    ).toBeVisible();
    const manifest = await (
      await p.request.get("/student/manifest.webmanifest")
    ).json();
    expect(manifest.display).toBe("standalone");
    for (const i of manifest.icons)
      expect((await p.request.get(i.src)).ok()).toBeTruthy();
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const cdp = await context.newCDPSession(p);
    const installability = await cdp.send("Page.getInstallabilityErrors");
    expect(installability.installabilityErrors).toEqual([]);
    await cdp.detach();
    await context.setOffline(true);
    await p.goto("/student/results");
    await expect(
      p.getByRole("heading", { name: "You’re offline" }),
    ).toBeVisible();
    await context.setOffline(false);
    await p.getByRole("link", { name: "Try again" }).click();
    await expect(
      p.getByRole("heading", { name: "My assessments" }),
    ).toBeVisible();
  },
);
test("staff can move an assessment deadline and the new cutoff applies to uploads", async ({
  page: p,
}) => {
  await login(p, "Registry staff");
  await nav(p, "Assessments");
  await fold(p, "Create assessment");
  await p.getByLabel("Assessment title").fill("Late upload exercise");
  await chooseBatch(p, "Design Studies", "Design A");
  await p
    .getByLabel("Course", { exact: true })
    .selectOption({ label: "Visual Communication" });
  await p.getByLabel("Submission deadline").fill("2099-04-10T12:00");
  await press(p, "Create assessment");
  await expect(
    p.getByRole("heading", { name: "Late upload exercise" }),
  ).toBeVisible();
  await fold(p, "Edit deadline");
  const deadline = p.getByLabel("Submission deadline");
  await expect(deadline).toHaveValue("2099-04-10T12:00");
  await deadline.fill("2024-04-10T12:00");
  await press(p, "Save deadline");
  await expect(p.getByRole("status")).toHaveText("Deadline updated.");
  await p.reload();
  await expect(p.locator(".deadline")).toContainText("10 Apr 2024 · 12:00 UTC");
  await logout(p);
  await login(p, "Student · Maya");
  const task = p
    .locator(".assignment")
    .filter({ hasText: "Late upload exercise" });
  await expect(task.locator(".deadline")).toContainText("10 Apr 2024 · 12:00 UTC");
  await fold(task, "Submit coursework");
  await task.locator("input[type=file]").setInputFiles(file());
  await press(task, "Submit file");
  await expect(task.getByText("Submitted late", { exact: true })).toBeVisible();
  await expect(task.locator("input[type=file]")).toHaveCount(0);
});
test("programme transfer preserves charges, admin approval is auditable and due rules apply prospectively", async ({
  page: p,
}) => {
  await login(p, "Admin");
  await nav(p, "Settings");
  await p.getByLabel("Default due days").fill("12");
  await press(p, "Save rules");
  await expect(p.getByRole("status")).toBeVisible();
  await nav(p, "Students");
  await p.getByRole("link", { name: /Maya Chen/ }).click();
  await fold(p, "Edit enrolment");
  await chooseBatch(p, "Computing", "Computing A");
  await press(p, "Save student");
  await expect(p.getByText(/open reconciliation case/)).toBeVisible();
  await tab(p, "Fees");
  await expect(
    p.getByRole("heading", { name: "Design Studies tuition" }),
  ).toBeVisible();
  await p.getByRole("link", { name: /open reconciliation case/ }).click();
  const row = p.locator(".case").filter({ hasText: "Maya Chen" });
  await expect(row).toContainText("USD 300.00");
  await fold(row, "Review case");
  await row
    .getByRole("combobox", { name: "Decision", exact: true })
    .selectOption("approve");
  await row
    .getByLabel("Decision reason")
    .fill("Verified the new Computing tuition");
  await press(row, "Record decision");
  await expect(p.getByText(/Approved · Verified the new/)).toBeVisible();
  await row.getByRole("link", { name: "Maya Chen" }).click();
  await expect(
    p.getByRole("cell", { name: "Transfer adjustment" }),
  ).toBeVisible();
});
test("concurrent receipts and currency validation preserve ledger balances", async ({
  page: p,
}) => {
  await login(p, "Registry staff");
  await nav(p, "Students");
  await p.getByRole("link", { name: /Iris Park/ }).click();
  await tab(p, "Fees");
  const form = p
    .locator("form")
    .filter({ has: p.locator("input[name=reference]") })
    .first();
  const chargeId = await form.locator("[name=chargeId]").inputValue(),
    date = await form.locator("[name=date]").inputValue();
  const post = (amount, ref, day = date) =>
    p.request.post("/api/actions/payment", {
      form: { chargeId, date: day, amount, reference: ref },
    });
  for (const [value, day] of [
    ["0", date],
    ["-2", date],
    ["0.001", date],
    ["1", "2199-02-02"],
  ])
    expect((await post(value, "INVALID", day)).status()).toBe(422);
  const result = await Promise.all([
    post("50", "SAME"),
    post("50", "SAME"),
    post("10", "OTHER"),
  ]);
  for (const r of result) expect(r.ok()).toBeTruthy();
  await p.reload();
  await expect(p.getByRole("cell", { name: "SAME", exact: true })).toHaveCount(
    1,
  );
  await expect(p.getByText("USD 440.00", { exact: true })).toBeVisible();
});
test("mobile and desktop layouts fit and the reviewer shortcuts are keyboard-accessible", async ({
  page: p,
}, info) => {
  for (const [width, height] of [
    [1365, 850],
    [390, 844],
    [320, 700],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto("/login");
    await p.getByRole("button", { name: "Admin", exact: true }).focus();
    await p.keyboard.press("Enter");
    await expect(p.getByLabel("Email address")).toHaveValue(
      "admin@folio.example",
    );
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (width !== 320)
      await p.screenshot({
        path: info.outputPath("login-" + width + ".png"),
        fullPage: true,
      });
  }
  await p.setViewportSize({ width: 1365, height: 850 });
  await login(p, "Admin");
  await p.screenshot({ path: info.outputPath("overview.png"), fullPage: true });
  await p.setViewportSize({ width: 768, height: 740 });
  const navigation = p.getByRole("navigation", { name: "Main navigation" });
  const navBox = await navigation.boundingBox();
  const header = await p.locator(".page-head").boundingBox();
  expect(navBox.y + navBox.height).toBeLessThanOrEqual(header.y);
  expect(
    await p
      .locator(".financial-kpis")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
  ).toBe(2);
  await p.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(navigation).toBeHidden();
  await p.getByRole("button", { name: "Open sidebar" }).click();
  await expect(navigation).toBeVisible();
  await p.screenshot({ path: info.outputPath("overview-tablet.png") });
  await p.setViewportSize({ width: 1365, height: 850 });
  await nav(p, "Students");
  await p.getByRole("link", { name: "Enrol student" }).click();
  const programme = p.getByRole("combobox", { name: "Programme", exact: true });
  await programme.focus();
  await p.keyboard.press("Space");
  await p.screenshot({ path: info.outputPath("programme-menu.png") });
  await p.keyboard.press("Escape");
  await chooseBatch(p, "Design Studies", "Design A");
  await p.setViewportSize({ width: 360, height: 800 });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await logout(p);
  await login(p, "Student · Noor");
  await p.screenshot({
    path: info.outputPath("student-mobile.png"),
    fullPage: true,
  });
});
