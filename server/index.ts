import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { compare, hash } from "bcryptjs";
import nodemailer from "nodemailer";
import { z } from "zod";
import { db, demoMode, audit, dataDir } from "./db.js";
import { ports } from "./data.js";
import { publicVehicle, quoteAmounts, type Vehicle } from "./domain.js";

type Row = Record<string, any>;
declare global {
  namespace Express {
    interface Request {
      session: Row;
      user: Row | null;
    }
  }
}
const app = express();
const isProd = process.env.NODE_ENV === "production";
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'wasm-unsafe-eval'",
          ...(!isProd ? ["'unsafe-inline'"] : []),
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'", ...(!isProd ? ["ws:"] : [])],
        workerSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        frameAncestors: [
          "'self'",
          "https://chatgpt.com",
          "https://*.chatgpt.site",
        ],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(express.json({ limit: "32kb" }));
app.get("/health", (_req, res) =>
  res.json({ ok: true, service: "korean-car-export" }),
);
app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    limit: 240,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
function sessionCookie(req: Request, res: Response, raw: string) {
  res.cookie("kce_session", raw, {
    httpOnly: true,
    secure: req.secure || process.env.APP_ORIGIN?.startsWith("https://"),
    sameSite: "lax",
    maxAge: 7 * 864e5,
    path: "/",
  });
}
function newSession(req: Request, res: Response, userId: string | null = null) {
  const raw = randomBytes(32).toString("base64url");
  const token = sha(raw);
  const csrf = randomBytes(24).toString("base64url");
  db.prepare(
    "INSERT INTO sessions(token,user_id,csrf,expires) VALUES(?,?,?,?)",
  ).run(token, userId, csrf, Date.now() + 7 * 864e5);
  sessionCookie(req, res, raw);
  return { token, user_id: userId, csrf };
}
app.use("/api", (req, res, next) => {
  const raw = req.headers.cookie
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("kce_session="))
    ?.slice(12);
  let session = raw
    ? (db
        .prepare("SELECT * FROM sessions WHERE token=? AND expires>?")
        .get(sha(raw), Date.now()) as Row | undefined)
    : undefined;
  if (!session) session = newSession(req, res);
  req.session = session;
  req.user = session.user_id
    ? (db
        .prepare(
          "SELECT id,email,name,phone,address,port,locale,role,created FROM users WHERE id=?",
        )
        .get(session.user_id) as Row)
    : null;
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const token = String(req.headers["x-csrf-token"] || "");
    const expected = String(session.csrf);
    if (
      !/^[A-Za-z0-9_-]+$/.test(token) ||
      Buffer.byteLength(token) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(token), Buffer.from(expected))
    )
      return res
        .status(403)
        .json({ error: "Session expired. Please refresh the page." });
    if (req.headers.origin) {
      try {
        if (
          new URL(req.headers.origin).host !== req.headers.host &&
          req.headers.origin !== process.env.APP_ORIGIN
        )
          return res.status(403).json({ error: "Request origin rejected" });
      } catch {
        return res.sendStatus(403);
      }
    }
  }
  next();
});
const auth = (req: Request, res: Response, next: NextFunction) =>
  req.user
    ? next()
    : res.status(401).json({ error: "Please sign in to continue." });
const admin = (req: Request, res: Response, next: NextFunction) =>
  req.user?.role === "admin"
    ? next()
    : res.status(403).json({ error: "Operator access required." });
const localeSchema = z.enum([
  "en",
  "fr",
  "pt",
  "es",
  "ar",
  "de",
  "pl",
  "ro",
  "uk",
  "tr",
]);
const locale = (x: unknown) => localeSchema.catch("en").parse(x);
const now = () => new Date().toISOString();
const id = () => randomUUID();
const exchangeRate = () => {
  const r = Number(process.env.FX_KRW_PER_USD || 1400);
  if (!Number.isFinite(r) || r <= 0)
    throw new Error("Exchange rate unavailable");
  if (
    !demoMode &&
    (!process.env.FX_VALID_UNTIL ||
      Date.parse(process.env.FX_VALID_UNTIL) < Date.now())
  )
    throw new Error("Exchange rate expired");
  return r;
};
const storedVehicles = () =>
  (db.prepare("SELECT data FROM vehicles").all() as Row[]).map(
    (r) => JSON.parse(r.data) as Vehicle,
  );
const realCatalogue = () =>
  process.env.CATALOG_MODE !== "demo" &&
  (!!db
    .prepare("SELECT value FROM meta WHERE key='catalog_source_active'")
    .get() ||
    !demoMode);
const allVehicles = () =>
  storedVehicles().filter((v) =>
    realCatalogue()
      ? !v.demo && !!v.fetchedAt && Date.now() - Date.parse(v.fetchedAt) < 864e5
      : v.demo,
  );
const findVehicle = (vehicleId: string) => {
  const v = allVehicles().find(
    (x) => x.id === vehicleId && x.inspectionVerified && x.available,
  );
  if (!v)
    throw Object.assign(new Error("Vehicle is unavailable"), { status: 404 });
  return v;
};
const rateFor = (v: Vehicle, port: string) => {
  const f = db
    .prepare("SELECT * FROM freight WHERE port=? AND body=? AND expires>?")
    .get(port, v.body, now()) as Row | undefined;
  return f ? Number(f.amount) : null;
};
const userSafe = (req: Request) => req.user;
const quoteSafe = (q: Row) => ({
  id: q.id,
  vehicleId: q.vehicle_id,
  port: q.port,
  options: JSON.parse(q.options),
  ...JSON.parse(q.data),
  version: q.version,
  status: q.status,
  locale: q.locale,
  created: q.created,
});
function ownQuote(req: Request, quoteId: string): Row {
  const q = db.prepare("SELECT * FROM quotes WHERE id=?").get(quoteId) as
    Row | undefined;
  if (
    !q ||
    (req.user?.role !== "admin" &&
      (q.user_id
        ? q.user_id !== req.user?.id
        : q.owner_token !== req.session.token))
  )
    throw Object.assign(new Error("Quotation not found"), { status: 404 });
  return q;
}
function snapshot(v: Vehicle, port: string, options: string[]) {
  return {
    ...quoteAmounts(v, exchangeRate(), options, rateFor(v, port)),
    vehicleName: `${v.make} ${v.model}`,
    year: v.year,
    photo: v.photo,
    photos: publicVehicle(v, exchangeRate()).photos,
    location: v.location,
    demo: v.demo,
    expiresAt: new Date(Date.now() + 864e5).toISOString(),
    pricingVersion: "1",
    portName: ports.find((p) => p.id === port)?.name || "",
    shipmentMethod: "RoRo",
    departure: "Busan",
  };
}

const mailReady = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.MAIL_FROM,
  );
async function queueMail(
  audience: string,
  to: string,
  subject: string,
  body: string,
) {
  const mailId = id();
  let status = "pending_configuration";
  db.prepare("INSERT INTO outbox VALUES(?,?,?,?,?,?,?)").run(
    mailId,
    audience,
    to,
    subject,
    body,
    status,
    now(),
  );
  if (mailReady() && to) {
    try {
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_PORT === "465",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transport.sendMail({
        from: process.env.MAIL_FROM,
        to,
        subject,
        text: body,
      });
      status = "sent";
    } catch {
      status = "failed";
    }
    db.prepare("UPDATE outbox SET status=? WHERE id=?").run(status, mailId);
  }
  return status;
}
async function notifyOwner(subject: string, body: string, v: Vehicle) {
  return queueMail(
    "operator",
    process.env.OPERATOR_EMAIL || "",
    subject,
    `${body}\n\nInternal vehicle: ${v.id}\nOriginal listing: ${v.sourceUrl || "Not applicable: demonstration vehicle"}\n`,
  );
}
app.get("/api/config", (req, res) =>
  res.json({
    demo: !realCatalogue(),
    inventoryPreview: realCatalogue() && demoMode,
    csrf: req.session.csrf,
    user: userSafe(req),
    ports,
    emailEnabled: mailReady(),
    paymentsEnabled: false,
    currency: "USD",
    locales: localeSchema.options,
  }),
);
const vehicleDTO = (v: Vehicle) => {
  const d = publicVehicle(v, exchangeRate());
  if (
    d.modelUrl &&
    !existsSync(resolve(dataDir, "models", d.modelUrl.split("/").pop()!))
  ) {
    d.canView3D = false;
    d.modelUrl = null;
    d.modelStatus = "not_available";
  }
  return d;
};
app.get("/api/vehicles", (_req, res) =>
  res.json(
    allVehicles()
      .filter((v) => v.available && v.inspectionVerified)
      .map(vehicleDTO),
  ),
);
app.get("/api/vehicles/:id", (req, res) =>
  res.json(vehicleDTO(findVehicle(req.params.id as string))),
);
app.get("/media/:file", (req, res) => {
  const file = String(req.params.file);
  if (!/^[a-f0-9]{32}\.webp$/.test(file)) return res.sendStatus(404);
  const vehicle = allVehicles().find(
    (v) =>
      v.available &&
      v.inspectionVerified &&
      v.photos?.some((p) => p.file === file),
  );
  const path = resolve(dataDir, "photos", file);
  if (!vehicle || !existsSync(path)) return res.sendStatus(404);
  res.setHeader("Cache-Control", "private, max-age=60");
  res.type("webp").sendFile(path, { dotfiles: "allow" });
});
app.get("/models/:file", (req, res) => {
  const file = String(req.params.file);
  if (!/^[a-zA-Z0-9_-]+\.glb$/.test(file)) return res.sendStatus(404);
  const v = allVehicles().find(
    (v) => publicVehicle(v, exchangeRate()).modelUrl === `/models/${file}`,
  );
  const path = resolve(dataDir, "models", file);
  if (!v || !existsSync(path)) return res.sendStatus(404);
  res.setHeader("Cache-Control", "private, max-age=60");
  res.sendFile(path, { dotfiles: "allow" });
});

const authLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z
    .email()
    .max(200)
    .transform((x) => x.toLowerCase()),
  password: z.string().min(12).max(128),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  port: z.string().refine((x) => ports.some((p) => p.id === x)),
  locale: localeSchema.default("en"),
});
function signIn(req: Request, res: Response, user: Row) {
  db.prepare(
    "UPDATE quotes SET user_id=? WHERE owner_token=? AND user_id IS NULL",
  ).run(user.id, req.session.token);
  db.prepare("DELETE FROM sessions WHERE token=?").run(req.session.token);
  req.session = newSession(req, res, user.id);
  req.user = db
    .prepare(
      "SELECT id,email,name,phone,address,port,locale,role,created FROM users WHERE id=?",
    )
    .get(user.id) as Row;
  return { user: req.user, csrf: req.session.csrf };
}
app.post("/api/auth/register", authLimit, async (req, res) => {
  const d = registerSchema.parse(req.body);
  if (db.prepare("SELECT id FROM users WHERE email=?").get(d.email))
    return res
      .status(409)
      .json({ error: "This email is already registered. Please sign in." });
  const uid = id();
  db.prepare(
    "INSERT INTO users(id,email,password,name,phone,port,locale,created) VALUES(?,?,?,?,?,?,?,?)",
  ).run(
    uid,
    d.email,
    await hash(d.password, 12),
    d.name,
    d.phone,
    d.port,
    d.locale,
    now(),
  );
  res.status(201).json(signIn(req, res, { id: uid }));
});
app.post("/api/auth/login", authLimit, async (req, res) => {
  const d = z
    .object({
      email: z.email().transform((x) => x.toLowerCase()),
      password: z.string().max(128),
    })
    .parse(req.body);
  const u = db.prepare("SELECT * FROM users WHERE email=?").get(d.email) as
    Row | undefined;
  if (!u || !(await compare(d.password, u.password)))
    return res.status(401).json({ error: "Email or password is incorrect." });
  res.json(signIn(req, res, u));
});
app.post("/api/auth/logout", (req, res) => {
  db.prepare("DELETE FROM sessions WHERE token=?").run(req.session.token);
  const s = newSession(req, res);
  res.json({ csrf: s.csrf });
});
app.patch("/api/profile", auth, (req, res) => {
  const d = z
    .object({
      name: z.string().min(2).max(100),
      phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
      address: z.string().max(800),
      port: z.string().refine((x) => ports.some((p) => p.id === x)),
      locale: localeSchema,
    })
    .parse(req.body);
  db.prepare(
    "UPDATE users SET name=?,phone=?,address=?,port=?,locale=? WHERE id=?",
  ).run(d.name, d.phone, d.address, d.port, d.locale, req.user!.id);
  res.json({ ok: true });
});
app.get("/api/account", auth, (req, res) =>
  res.json({
    user: req.user,
    quotes: (
      db
        .prepare("SELECT * FROM quotes WHERE user_id=? ORDER BY created DESC")
        .all(req.user!.id) as Row[]
    ).map(quoteSafe),
    services: db
      .prepare("SELECT * FROM services WHERE user_id=? ORDER BY created DESC")
      .all(req.user!.id),
    inquiries: db
      .prepare(
        "SELECT id,vehicle_id,message,kind,status,created FROM inquiries WHERE user_id=? ORDER BY created DESC",
      )
      .all(req.user!.id),
    shipments: db
      .prepare("SELECT * FROM shipments WHERE user_id=? ORDER BY created DESC")
      .all(req.user!.id),
    favorites: (
      db
        .prepare("SELECT vehicle_id FROM favorites WHERE user_id=?")
        .all(req.user!.id) as Row[]
    ).map((x) => x.vehicle_id),
  }),
);
app.post("/api/favorites", auth, (req, res) => {
  const d = z
    .object({ vehicleId: z.string(), saved: z.boolean() })
    .parse(req.body);
  findVehicle(d.vehicleId);
  if (d.saved)
    db.prepare("INSERT OR IGNORE INTO favorites VALUES(?,?)").run(
      req.user!.id,
      d.vehicleId,
    );
  else
    db.prepare("DELETE FROM favorites WHERE user_id=? AND vehicle_id=?").run(
      req.user!.id,
      d.vehicleId,
    );
  res.json({ ok: true });
});

app.post("/api/quotes", (req, res) => {
  const d = z
    .object({
      vehicleId: z.string(),
      port: z.string().refine((x) => x === "" || ports.some((p) => p.id === x)),
      options: z.array(z.enum(["key", "tires", "oil"])).max(3),
      locale: localeSchema,
    })
    .parse(req.body);
  const v = findVehicle(d.vehicleId);
  const data = snapshot(v, d.port, d.options);
  const qid = id();
  db.prepare(
    "INSERT INTO quotes(id,user_id,owner_token,vehicle_id,port,options,data,locale,created) VALUES(?,?,?,?,?,?,?,?,?)",
  ).run(
    qid,
    req.user?.id || null,
    req.session.token,
    v.id,
    d.port,
    JSON.stringify(d.options),
    JSON.stringify(data),
    d.locale,
    now(),
  );
  db.prepare("INSERT INTO quote_versions VALUES(?,?,?,?)").run(
    qid,
    1,
    JSON.stringify(data),
    now(),
  );
  res
    .status(201)
    .json(
      quoteSafe(db.prepare("SELECT * FROM quotes WHERE id=?").get(qid) as Row),
    );
});
app.get("/api/quotes/:id", (req, res) =>
  res.json(quoteSafe(ownQuote(req, req.params.id as string))),
);
app.post(
  "/api/quotes/:id/email",
  auth,
  rateLimit({
    windowMs: 3600_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  async (req, res) => {
    const q = ownQuote(req, req.params.id as string);
    const data = quoteSafe(q);
    const body = [
      `Korean Car Export — Quotation ${q.id}`,
      `${data.vehicleName} (${data.year})`,
      `Vehicle: USD ${data.vehicle}`,
      `Delivery: USD 200`,
      `Brokerage: USD 100 (comparison display USD 300)`,
      `Options: USD ${data.options.reduce((s: number, o: Row) => s + o.price, 0)}`,
      `Destination: ${data.portName || "Not selected"}`,
      `Freight: ${data.freight === null ? "Pending" : `USD ${data.freight}`}`,
      `Total: ${data.total === null ? `Subtotal USD ${data.subtotal}; freight pending` : `USD ${data.total}`}`,
      `Valid until: ${data.expiresAt}`,
      `Duties, destination charges and insurance excluded.`,
      data.demo
        ? "DEMONSTRATION ONLY. Not an offer for sale."
        : "Subject to availability and final confirmation.",
      "Do not remit until a final invoice is issued.",
    ].join("\n");
    const status = await queueMail(
      "customer",
      req.user!.email,
      "Korean Car Export — Your quotation",
      body,
    );
    res.status(202).json({ delivery: status });
  },
);
app.post("/api/inquiries", async (req, res) => {
  const d = z
    .object({
      vehicleId: z.string(),
      quoteId: z.string().optional(),
      name: z.string().trim().min(2).max(100),
      email: z.email().max(200),
      phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
      message: z.string().trim().min(3).max(2000),
      kind: z.enum(["purchase", "freight", "general"]),
      locale: localeSchema,
    })
    .parse(req.body);
  const v = findVehicle(d.vehicleId);
  if (d.quoteId) ownQuote(req, d.quoteId);
  const existing =
    d.kind === "freight"
      ? db
          .prepare(
            "SELECT id FROM inquiries WHERE quote_id=? AND kind='freight' AND status='new'",
          )
          .get(d.quoteId || "")
      : null;
  if (existing) return res.json({ id: (existing as Row).id, duplicate: true });
  const iid = id();
  db.prepare(
    "INSERT INTO inquiries(id,user_id,vehicle_id,quote_id,name,email,phone,message,kind,locale,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
  ).run(
    iid,
    req.user?.id || null,
    v.id,
    d.quoteId || null,
    d.name,
    d.email,
    d.phone,
    d.message,
    d.kind,
    d.locale,
    now(),
  );
  await notifyOwner(
    `New ${d.kind} request`,
    `${d.name}\n${d.email}\n${d.phone}\n${d.message}\nQuote: ${d.quoteId || "—"}`,
    v,
  );
  res.status(201).json({ id: iid });
});
app.post("/api/services", auth, async (req, res) => {
  const d = z
    .object({
      vehicleId: z.string(),
      kind: z.enum(["inspection", "phone"]),
      questions: z.array(z.string().trim().min(1).max(400)).max(10),
    })
    .parse(req.body);
  if (d.kind === "phone" && d.questions.length < 1)
    return res.status(400).json({ error: "Enter between 1 and 10 questions." });
  const v = findVehicle(d.vehicleId);
  const sid = id();
  const amount = d.kind === "inspection" ? 250 : 30;
  db.prepare(
    "INSERT INTO services(id,user_id,vehicle_id,kind,amount,questions,created) VALUES(?,?,?,?,?,?,?)",
  ).run(
    sid,
    req.user!.id,
    v.id,
    d.kind,
    amount,
    JSON.stringify(d.questions),
    now(),
  );
  await notifyOwner(
    `New ${d.kind} service request`,
    `${req.user!.name}\n${req.user!.email}\n${d.questions.join("\n")}\nPayment has not been collected.`,
    v,
  );
  res
    .status(201)
    .json({ id: sid, status: "requested", payment: "not_connected", amount });
});

app.get("/api/admin", admin, (req, res) =>
  res.json({
    customers: db
      .prepare(
        "SELECT id,name,email,phone,address,port,locale,created FROM users WHERE role='customer' ORDER BY created DESC",
      )
      .all(),
    inquiries: db
      .prepare("SELECT * FROM inquiries ORDER BY created DESC LIMIT 500")
      .all(),
    quotes: (
      db
        .prepare("SELECT * FROM quotes ORDER BY created DESC LIMIT 500")
        .all() as Row[]
    ).map(quoteSafe),
    services: db
      .prepare("SELECT * FROM services ORDER BY created DESC LIMIT 500")
      .all(),
    shipments: db
      .prepare("SELECT * FROM shipments ORDER BY created DESC LIMIT 500")
      .all(),
    freight: db.prepare("SELECT * FROM freight ORDER BY port,body").all(),
    vehicles: storedVehicles(),
    catalogSync:
      db.prepare("SELECT value FROM meta WHERE key='catalog_sync'").get() ||
      null,
    notifications: db
      .prepare(
        "SELECT id,audience,recipient,subject,status,created FROM outbox ORDER BY created DESC LIMIT 100",
      )
      .all(),
    audit: db.prepare("SELECT * FROM audit ORDER BY id DESC LIMIT 100").all(),
    demo: demoMode,
    emailReady: mailReady(),
    paymentsReady: false,
    feedReady: realCatalogue(),
  }),
);
app.patch("/api/admin/inquiries/:id", admin, (req, res) => {
  const d = z
    .object({ status: z.enum(["new", "in_progress", "resolved"]) })
    .parse(req.body);
  db.prepare("UPDATE inquiries SET status=? WHERE id=?").run(
    d.status,
    req.params.id as string,
  );
  audit(req.user!.id, "inquiry_status", req.params.id as string);
  res.json({ ok: true });
});
app.post("/api/admin/freight", admin, async (req, res) => {
  const d = z
    .object({
      port: z.string().refine((x) => ports.some((p) => p.id === x)),
      body: z.enum(["sedan", "suv", "van"]),
      amount: z.number().int().min(1).max(50000),
      expires: z.iso.datetime().refine((x) => Date.parse(x) > Date.now()),
    })
    .parse(req.body);
  db.prepare(
    "INSERT INTO freight VALUES(?,?,?,?) ON CONFLICT(port,body) DO UPDATE SET amount=excluded.amount,expires=excluded.expires",
  ).run(d.port, d.body, d.amount, d.expires);
  let updated = 0;
  db.exec("BEGIN");
  try {
    for (const q of db
      .prepare("SELECT * FROM quotes WHERE port=? AND status='indicative'")
      .all(d.port) as Row[]) {
      const v = allVehicles().find((v) => v.id === q.vehicle_id);
      if (
        !v ||
        !v.available ||
        v.body !== d.body ||
        Date.parse(JSON.parse(q.data).expiresAt) < Date.now()
      )
        continue;
      const previous = JSON.parse(q.data);
      const data = {
        ...previous,
        freight: d.amount,
        total: previous.subtotal + d.amount,
      };
      db.prepare("UPDATE quotes SET data=?,version=version+1 WHERE id=?").run(
        JSON.stringify(data),
        q.id,
      );
      db.prepare("INSERT INTO quote_versions VALUES(?,?,?,?)").run(
        q.id,
        q.version + 1,
        JSON.stringify(data),
        now(),
      );
      if (q.user_id) {
        const customer = db
          .prepare("SELECT email FROM users WHERE id=?")
          .get(q.user_id) as Row | undefined;
        if (customer) {
          const oid = id();
          db.prepare("INSERT INTO outbox VALUES(?,?,?,?,?,?,?)").run(
            oid,
            "customer",
            customer.email,
            "Your freight quotation was updated",
            `Please sign in to view quotation ${q.id}, version ${q.version + 1}.`,
            "pending_configuration",
            now(),
          );
        }
      }
      updated++;
    }
    audit(req.user!.id, "freight_update", `${d.port}:${d.body}`);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  res.json({ ok: true, updated });
});
app.post("/api/admin/catalog/refresh", admin, (_req, res) => {
  const started = refreshCatalogue();
  res
    .status(202)
    .json({ started, status: started ? "refreshing" : "already_running" });
});
app.patch("/api/admin/vehicles/:id", admin, (req, res) => {
  const d = z.object({ available: z.boolean() }).parse(req.body);
  const row = db
    .prepare("SELECT data FROM vehicles WHERE id=?")
    .get(req.params.id as string) as Row | undefined;
  if (!row) return res.sendStatus(404);
  const v = JSON.parse(row.data);
  v.available = d.available;
  db.prepare("UPDATE vehicles SET data=? WHERE id=?").run(
    JSON.stringify(v),
    req.params.id as string,
  );
  audit(req.user!.id, "vehicle_visibility", req.params.id as string);
  res.json({ ok: true });
});
app.patch("/api/admin/services/:id", admin, (req, res) => {
  const d = z
    .object({
      status: z.enum(["requested", "reviewing", "cancelled"]),
      result: z.string().max(5000),
    })
    .parse(req.body);
  db.prepare("UPDATE services SET status=?,result=? WHERE id=?").run(
    d.status,
    d.result,
    req.params.id as string,
  );
  audit(req.user!.id, "service_update", req.params.id as string);
  res.json({ ok: true });
});
app.post("/api/admin/shipments", admin, (req, res) => {
  const d = z
    .object({
      quoteId: z.string(),
      vessel: z.string().min(2).max(100),
      etd: z.iso.date(),
      eta: z.iso.date(),
    })
    .parse(req.body);
  if (d.eta < d.etd)
    return res.status(400).json({ error: "Arrival must follow departure." });
  const q = db.prepare("SELECT * FROM quotes WHERE id=?").get(d.quoteId) as
    Row | undefined;
  if (!q?.user_id)
    return res.status(400).json({
      error: "Select a quotation belonging to a registered customer.",
    });
  if (!demoMode)
    return res.status(409).json({
      error:
        "Shipment booking requires a confirmed vehicle order and payment integration.",
    });
  const sid = id();
  db.prepare(
    "INSERT INTO shipments(id,quote_id,user_id,vessel,etd,eta,created) VALUES(?,?,?,?,?,?,?)",
  ).run(sid, q.id, q.user_id, d.vessel, d.etd, d.eta, now());
  audit(req.user!.id, "demo_shipment", sid);
  res.status(201).json({ id: sid });
});
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "Endpoint not found" }),
);
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError)
    return res.status(400).json({
      error: err.issues
        .map((x) => `${x.path.join(".")}: ${x.message}`)
        .join("; "),
    });
  const e = err as Error & { status?: number };
  console.error(e.name, e.message);
  res.status(e.status || 400).json({
    error: e.status
      ? e.message
      : "Unable to complete this request. Check your input or try again.",
  });
});
if (isProd) {
  app.use(express.static(resolve("dist"), { index: false, maxAge: "1h" }));
  app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: {
      middlewareMode: true,
      allowedHosts: process.env.CODEX_PREVIEW_HOST
        ? [process.env.CODEX_PREVIEW_HOST]
        : [],
    },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", (error?: Error) => {
  if (error) {
    console.error("Unable to start Korean Car Export:", error.message);
    process.exit(1);
  }
  console.log(
    `Korean Car Export running on port ${port}; catalog=${demoMode ? "demonstration" : "live"}`,
  );
});

let syncRunning = false;
function refreshCatalogue() {
  if (syncRunning) return false;
  syncRunning = true;
  const child = spawn(
    "python3",
    [resolve("scripts/sync_catalog.py"), "--limit", "8"],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATA_DIR: dataDir },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  child.on("error", () => {
    syncRunning = false;
    console.error("Catalogue refresh could not start");
  });
  child.on("close", (code) => {
    syncRunning = false;
    if (code)
      console.error(
        "Catalogue refresh incomplete; retaining recent verified records",
      );
  });
  return true;
}
if (process.env.CATALOG_MODE !== "demo") {
  const timer = setInterval(() => {
    if (realCatalogue()) refreshCatalogue();
  }, 15 * 60_000);
  timer.unref();
}
