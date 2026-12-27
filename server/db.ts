import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { hashSync } from "bcryptjs";
import { seedVehicles } from "./data.js";
export const dataDir = resolve(process.env.DATA_DIR || ".data");
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(resolve(dataDir, "kce.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,name TEXT NOT NULL,phone TEXT DEFAULT '',address TEXT DEFAULT '',port TEXT DEFAULT '',locale TEXT DEFAULT 'en',role TEXT DEFAULT 'customer',created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT,csrf TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS vehicles(id TEXT PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS freight(port TEXT NOT NULL,body TEXT NOT NULL,amount INTEGER NOT NULL,expires TEXT NOT NULL,PRIMARY KEY(port,body));
CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY,user_id TEXT,owner_token TEXT NOT NULL,vehicle_id TEXT NOT NULL,port TEXT NOT NULL,options TEXT NOT NULL,data TEXT NOT NULL,version INTEGER DEFAULT 1,status TEXT DEFAULT 'indicative',locale TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quote_versions(id TEXT NOT NULL,version INTEGER NOT NULL,data TEXT NOT NULL,created TEXT NOT NULL,PRIMARY KEY(id,version));
CREATE TABLE IF NOT EXISTS inquiries(id TEXT PRIMARY KEY,user_id TEXT,vehicle_id TEXT NOT NULL,quote_id TEXT,name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL,message TEXT NOT NULL,kind TEXT NOT NULL,status TEXT DEFAULT 'new',locale TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS services(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,vehicle_id TEXT NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,questions TEXT NOT NULL,status TEXT DEFAULT 'requested',result TEXT DEFAULT '',created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shipments(id TEXT PRIMARY KEY,quote_id TEXT NOT NULL,user_id TEXT NOT NULL,vessel TEXT NOT NULL,etd TEXT NOT NULL,eta TEXT NOT NULL,status TEXT DEFAULT 'booked',created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS favorites(user_id TEXT NOT NULL,vehicle_id TEXT NOT NULL,PRIMARY KEY(user_id,vehicle_id));
CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY,audience TEXT NOT NULL,recipient TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,status TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,user_id TEXT,action TEXT NOT NULL,object_id TEXT,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
export const demoMode = process.env.CATALOG_MODE !== "live";
if (!db.prepare("SELECT key FROM meta WHERE key='seeded'").get()) {
  if (demoMode) {
    const insert = db.prepare("INSERT INTO vehicles(id,data) VALUES(?,?)");
    for (const v of seedVehicles) insert.run(v.id, JSON.stringify(v));
    const freight = db.prepare(
      "INSERT INTO freight(port,body,amount,expires) VALUES(?,?,?,?)",
    );
    for (const [port, amount] of [
      ["GH-TEM", 1300],
      ["AO-LAD", 1600],
      ["CD-MAT", 1200],
      ["AE-JEA", 950],
      ["GE-PTI", 1500],
    ] as const)
      for (const body of ["sedan", "suv", "van"])
        freight.run(
          port,
          body,
          amount + (body === "van" ? 200 : 0),
          new Date(Date.now() + 30 * 864e5).toISOString(),
        );
  }
  db.prepare("INSERT INTO meta VALUES('seeded','1')").run();
}
if (!db.prepare("SELECT id FROM users WHERE role='admin'").get()) {
  const email = process.env.ADMIN_EMAIL || "owner@kce.local";
  const password =
    process.env.ADMIN_PASSWORD || randomBytes(24).toString("base64url");
  if (password.length < 14)
    throw new Error("ADMIN_PASSWORD must be at least 14 characters");
  db.prepare(
    "INSERT INTO users(id,email,password,name,role,created) VALUES(?,?,?,?,?,?)",
  ).run(
    "owner",
    email,
    hashSync(password, 12),
    "KCE Operations",
    "admin",
    new Date().toISOString(),
  );
  if (!process.env.ADMIN_PASSWORD)
    writeFileSync(
      resolve(dataDir, "admin-access.txt"),
      `Private operator access\nURL: /admin\nEmail: ${email}\nPassword: ${password}\n\nDo not publish this file.\n`,
      { mode: 0o600 },
    );
}
export const audit = (user: string | null, action: string, object: string) =>
  db
    .prepare(
      "INSERT INTO audit(user_id,action,object_id,created) VALUES(?,?,?,?)",
    )
    .run(user, action, object, new Date().toISOString());
