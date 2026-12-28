import { test, expect, type APIRequestContext } from "@playwright/test";
async function client(request: APIRequestContext) {
  let csrf = (await (await request.get("/api/config")).json()).csrf;
  return {
    get: (p: string) => request.get("/api" + p),
    async post(p: string, data: unknown, method = "post") {
      const r = await request.fetch("/api" + p, {
        method,
        data,
        headers: { "x-csrf-token": csrf },
      });
      const body = await r.json();
      if (body.csrf) csrf = body.csrf;
      return { response: r, body };
    },
  };
}
const customer = () => ({
  name: "Test Buyer",
  email: `buyer-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`,
  password: "Customer-password-123!",
  phone: "+233245678901",
  port: "GH-TEM",
  locale: "en",
});
test("original exterior photos support arrows, keyboard, dragging and mobile without generic 3D", async ({
  page,
}) => {
  await page.route("**/api/vehicles", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const cars = Array.isArray(body) ? body : body.vehicles;
    const car = cars.find((v: { id: string }) => v.id === "kce-demo-santafe");
    car.exteriorFrames = Array.from({ length: 4 }, (_, i) => ({
      id: `test-angle-${i}`,
      url: `/images/hero.png?angle=${i}`,
    }));
    car.photos = car.exteriorFrames.map(
      (frame: { id: string; url: string }) => ({
        ...frame,
        category: "exterior",
      }),
    );
    car.photoCount = car.photos.length;
    car.canViewExterior = true;
    car.canView3D = false;
    await route.fulfill({ response, json: body });
  });
  await page.goto("/cars/kce-demo-santafe");
  await page
    .getByRole("button", { name: "View exterior photos", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Explore the exterior", exact: true }),
  ).toBeVisible();
  await expect(dialog.locator(".exterior-loading")).toHaveCount(0);
  await expect(dialog.locator("model-viewer")).toHaveCount(0);
  const frame = dialog.locator(".exterior-original");
  await expect(frame).toHaveAttribute("src", /angle=0$/);
  await dialog.getByRole("button", { name: "Next photo", exact: true }).click();
  await expect(frame).toHaveAttribute("src", /angle=1$/);
  const stage = dialog.locator(".exterior-stage");
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect(frame).toHaveAttribute("src", /angle=2$/);
  const box = await stage.boundingBox();
  if (!box) throw new Error("Exterior viewer did not render");
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.65);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width * 0.65 - 43,
    box.y + box.height * 0.65,
    { steps: 3 },
  );
  await page.mouse.up();
  await expect(frame).toHaveAttribute("src", /angle=3$/);
  await dialog.getByRole("slider", { name: "Photo angle" }).focus();
  await page.keyboard.press("Home");
  await expect(frame).toHaveAttribute("src", /angle=0$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    dialog.getByText("Original photos only", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("catalog filters, details, quote options and missing freight", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".car-card")).toHaveCount(6);
  await page
    .locator(".tabs")
    .getByRole("button", { name: "SUV", exact: true })
    .click();
  await expect(page.locator(".car-card")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Hyundai Santa Fe", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Hyundai Santa Fe", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View in 3D", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Spare key").check();
  await page.getByLabel("Engine oil & filter").check();
  await page
    .locator(".price-panel")
    .getByRole("button", { name: "Free Quotation" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText("Known subtotal", { exact: true }),
  ).toBeVisible();
  await dialog.getByLabel("Destination port").selectOption("CD-MAT");
  await expect(dialog.locator(".quote-total strong")).toHaveText("$22,230");
  await expect(dialog.locator("s")).toHaveText("$300");
  await dialog.getByLabel("Destination port").selectOption("CL-SAI");
  await expect(
    dialog.getByRole("button", { name: "Request freight rate" }),
  ).toBeVisible();
  await expect(
    dialog.getByText("Freight pending", { exact: true }),
  ).toBeVisible();
});
test("register, save quotation, submit standalone phone service and revisit account", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".account-btn").click();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  const d = customer();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill(d.name);
  await dialog.getByLabel("Email address").fill(d.email);
  await dialog
    .getByLabel("Password (12+ characters)", { exact: true })
    .fill(d.password);
  await dialog.getByLabel("Phone with country code").fill(d.phone);
  await dialog.getByLabel("Destination port").selectOption("GH-TEM");
  await dialog
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Genesis G80", exact: true }).click();
  await page
    .locator(".price-panel")
    .getByRole("button", { name: "Free Quotation" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await page
    .locator(".service-card")
    .filter({
      has: page.getByRole("heading", { name: "Ask the seller", exact: true }),
    })
    .getByRole("button", { name: "Request service", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Your questions 1", exact: true })
    .fill("Are both original keys available?");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Request service", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".account-btn").click();
  await expect(
    page.getByRole("heading", { name: "My quotations", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Genesis G80", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "My requests", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Requested", { exact: true })).toBeVisible();
});
test("quote access is scoped, admin protected, input prices ignored", async ({
  request,
  playwright,
}) => {
  const a = await client(request);
  const reg = await a.post("/auth/register", customer());
  expect(reg.response.status()).toBe(201);
  const q = await a.post("/quotes", {
    vehicleId: "kce-demo-avante",
    port: "CD-MAT",
    options: [],
    locale: "en",
    vehicle: 1,
    total: 1,
  });
  expect(q.body.vehicle).toBe(15100);
  expect(q.body.total).toBe(16600);
  const other = await playwright.request.newContext({
    baseURL: "http://127.0.0.1:3101",
  });
  const b = await client(other);
  expect((await b.get("/quotes/" + q.body.id)).status()).toBe(404);
  expect((await b.get("/admin")).status()).toBe(403);
  expect((await a.get("/admin")).status()).toBe(403);
  const csrfDenied = await request.post("/api/quotes", {
    data: { vehicleId: "kce-demo-avante" },
  });
  expect(csrfDenied.status()).toBe(403);
  await other.dispose();
});
test("service question limits are enforced on the server and payments stay disabled", async ({
  request,
}) => {
  const a = await client(request);
  await a.post("/auth/register", customer());
  for (const questions of [[], Array(11).fill("A question")]) {
    const r = await a.post("/services", {
      vehicleId: "kce-demo-g80",
      kind: "phone",
      questions,
    });
    expect(r.response.status()).toBe(400);
  }
  const ok = await a.post("/services", {
    vehicleId: "kce-demo-g80",
    kind: "phone",
    questions: ["Any warning lights?"],
  });
  expect(ok.response.status()).toBe(201);
  expect(ok.body.amount).toBe(30);
  expect(ok.body.payment).toBe("not_connected");
  const cfg = await (await a.get("/config")).json();
  expect(cfg.paymentsEnabled).toBe(false);
});
test("freight update creates a new quote version and inquiry is visible to operator", async ({
  request,
  playwright,
}) => {
  const buyer = await client(request);
  await buyer.post("/auth/register", customer());
  const q = await buyer.post("/quotes", {
    vehicleId: "kce-demo-g80",
    port: "CL-SAI",
    options: [],
    locale: "en",
  });
  expect(q.body.total).toBeNull();
  const inquiry = await buyer.post("/inquiries", {
    vehicleId: "kce-demo-g80",
    quoteId: q.body.id,
    name: "Test Buyer",
    email: "buyer@example.test",
    phone: "+233245678901",
    message: "Please quote freight to San Antonio",
    kind: "freight",
    locale: "en",
  });
  expect(inquiry.response.status()).toBe(201);
  const op = await playwright.request.newContext({
    baseURL: "http://127.0.0.1:3101",
  });
  const admin = await client(op);
  expect(
    (
      await admin.post("/auth/login", {
        email: "operator@example.test",
        password: "Test-operator-password-123!",
      })
    ).response.status(),
  ).toBe(200);
  const update = await admin.post("/admin/freight", {
    port: "CL-SAI",
    body: "sedan",
    amount: 1700,
    expires: new Date(Date.now() + 7 * 864e5).toISOString(),
  });
  expect(update.body.updated).toBe(1);
  const latest = await (await buyer.get("/quotes/" + q.body.id)).json();
  expect(latest.version).toBe(2);
  expect(latest.freight).toBe(1700);
  expect(latest.total).toBe(q.body.subtotal + 1700);
  const inbox = await (await admin.get("/admin")).json();
  expect(inbox.inquiries.some((r: any) => r.id === inquiry.body.id)).toBe(true);
  expect(
    inbox.notifications.some((r: any) => r.status === "pending_configuration"),
  ).toBe(true);
  await op.dispose();
});
test("public DTO never exposes supplier data; unapproved models are absent", async ({
  request,
}) => {
  const r = await request.get("/api/vehicles");
  expect(r.status()).toBe(200);
  const list = await r.json();
  for (const v of list) {
    expect(v).not.toHaveProperty("sourceUrl");
    expect(v).not.toHaveProperty("sourceProvider");
    expect(v).not.toHaveProperty("krw");
    expect(v.canView3D).toBe(false);
    expect(v.modelUrl).toBeNull();
  }
  expect((await request.get("/models/unapproved.glb")).status()).toBe(404);
});
test("mobile layout and Arabic RTL remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".car-card")).toHaveCount(6);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: /سيارات رائعة.*بدايات جديدة/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/mobile-arabic.png",
    fullPage: true,
  });
});
