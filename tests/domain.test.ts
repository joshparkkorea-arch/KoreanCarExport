import test from "node:test";
import assert from "node:assert/strict";
import {
  optionsFor,
  publicVehicle,
  quoteAmounts,
  vehiclePrice,
} from "../server/domain.js";
import { seedVehicles } from "../server/data.js";
import { missingTranslations } from "../src/i18n.js";
import { mediaMessages } from "../src/media-i18n.js";
import { exteriorMessages } from "../src/exterior-i18n.js";
import type { Vehicle } from "../server/domain.js";
test("all ten customer languages have every declared UI label", () => {
  for (const [locale, missing] of Object.entries(missingTranslations))
    assert.deepEqual(missing, [], locale);
});
function estimatedVehicle(): Vehicle {
  const v = structuredClone(seedVehicles[0]);
  v.demo = false;
  v.photos = Array.from({ length: 20 }, (_, i) => ({
    id: i.toString(16).padStart(32, "0"),
    file: i.toString(16).padStart(32, "0") + ".webp",
    digest: String(i),
    category: "exterior",
    sourceUrl: "https://private-supplier.test/photo/" + i,
  }));
  v.asset3d = {
    kind: "estimated",
    status: "READY",
    sourceVersion: v.sourceVersion,
    url: "/models/estimated.glb",
    approvedBy: "",
    photosEligible: true,
    allSurfacesGenerated: true,
    generatedRegions: [
      "body",
      "roof",
      "windows",
      "front",
      "rear",
      "wheels",
      "underbody",
    ].map((id) => ({
      id,
      label: id,
      position: "0 1 0",
      normal: "0 1 0",
      generated: true,
      evidencePhotoIds: [],
    })),
  };
  return v;
}
function reconstructedVehicle(): Vehicle {
  const v = estimatedVehicle();
  v.asset3d = {
    ...v.asset3d!,
    kind: "reconstructed",
    reconstructionMethod: "multi_view",
    visualMatchApproved: true,
    approvedBy: "photo-reviewer",
    allSurfacesGenerated: false,
    evidencePhotoIds: v.photos!.slice(0, 4).map((p) => p.id),
    generatedRegions: [],
  };
  return v;
}
test("generic estimated geometry is rejected even with twenty photos and approval", () => {
  const v = estimatedVehicle();
  assert.equal(publicVehicle(v, 1400).canView3D, false);
  v.asset3d!.approvedBy = "reviewer";
  v.asset3d!.visualMatchApproved = true;
  v.asset3d!.reconstructionMethod = "multi_view";
  v.asset3d!.evidencePhotoIds = v.photos!.slice(0, 4).map((p) => p.id);
  assert.equal(publicVehicle(v, 1400).canView3D, false);
  assert.equal(publicVehicle(v, 1400).modelUrl, null);
  assert.equal(publicVehicle(v, 1400).modelStatus, "not_available");
});
test("reviewed reconstruction requires twenty distinct photographs", () => {
  const v = reconstructedVehicle();
  assert.equal(publicVehicle(v, 1400).canView3D, true);
  assert.equal(
    publicVehicle({ ...v, photos: v.photos!.slice(0, 19) }, 1400).canView3D,
    false,
  );
  assert.equal(
    publicVehicle(
      { ...v, photos: v.photos!.map((p) => ({ ...p, digest: "duplicate" })) },
      1400,
    ).canView3D,
    false,
  );
  assert.equal(
    publicVehicle(
      {
        ...v,
        photos: v.photos!.map((p) => ({
          ...p,
          id: v.photos![0].id,
          file: v.photos![0].file,
        })),
      },
      1400,
    ).canView3D,
    false,
  );
});
test("reconstruction requires matching evidence, visual review and current photos", () => {
  const v = reconstructedVehicle();
  v.asset3d!.visualMatchApproved = false;
  assert.equal(publicVehicle(v, 1400).canView3D, false);
  v.asset3d!.visualMatchApproved = true;
  v.asset3d!.evidencePhotoIds = ["unrelated-photo", "b", "c", "d"];
  assert.equal(publicVehicle(v, 1400).canView3D, false);
  v.asset3d!.evidencePhotoIds = v.photos!.slice(0, 4).map((p) => p.id);
  v.asset3d!.sourceVersion = "old-photo-set";
  assert.equal(publicVehicle(v, 1400).canView3D, false);
});
test("exterior explorer excludes interior and detail photographs and duplicates", () => {
  const v = estimatedVehicle();
  v.photos![0].viewRole = "exterior-overview";
  v.photos![1].viewRole = "detail";
  v.photos![2].category = "interior";
  v.photos![2].viewRole = "exterior-overview";
  let dto = publicVehicle(v, 1400);
  assert.equal(dto.canViewExterior, false);
  assert.equal(dto.exteriorFrames.length, 1);
  v.photos![3].viewRole = "exterior-overview";
  v.photos!.push({ ...v.photos![0] });
  dto = publicVehicle(v, 1400);
  assert.equal(dto.canViewExterior, true);
  assert.deepEqual(
    dto.exteriorFrames.map((p) => p.id),
    [v.photos![0].id, v.photos![3].id],
  );
});
test("photo and model DTOs reveal only same-site asset paths", () => {
  const dto = publicVehicle(estimatedVehicle(), 1400);
  assert.equal(dto.photos.length, 20);
  assert.ok(
    dto.photos.every((p) => /^\/media\/[a-f0-9]{32}\.webp$/.test(p.url)),
  );
  assert.ok(!JSON.stringify(dto).includes("private-supplier"));
  assert.ok(!JSON.stringify(dto).includes("sourceUrl"));
  assert.ok(!JSON.stringify(dto).includes("digest"));
});
test("generated-region explanations are present in all ten languages", () => {
  for (const messages of [mediaMessages, exteriorMessages])
    for (const locale of Object.keys(messages))
      for (const key of Object.keys(messages.en))
        assert.ok(
          typeof messages[locale][key] === "string" &&
            messages[locale][key].length > 0,
          `${locale}:${key}`,
        );
  assert.equal(Object.keys(mediaMessages).length, 10);
});
test("KRW conversion applies spread, margin and ceiling exactly once", () => {
  assert.equal(vehiclePrice(20_000_000, 1400), 14700);
  assert.equal(vehiclePrice(19_951_500, 1400), 14600);
  assert.equal(vehiclePrice(19_951_501, 1400), 14700);
  for (const n of [0, -1, NaN, Infinity])
    assert.throws(() => vehiclePrice(n, 1400));
  assert.throws(() => vehiclePrice(100, 0));
});
test("quotation preserves exact options and does not round total again", () => {
  const v = { ...seedVehicles[0], krw: 20_000_000 };
  const q = quoteAmounts(v, 1400, ["key", "oil"], 1200);
  assert.equal(q.total, 16530);
  assert.equal(q.brokerage, 100);
  assert.equal(q.comparisonFee, 300);
  assert.equal(quoteAmounts(v, 1400, [], null).total, null);
  assert.equal(quoteAmounts(v, 1400, [], null).subtotal, 15000);
});
test("invalid and duplicate options are rejected by server logic", () => {
  assert.throws(() =>
    quoteAmounts(seedVehicles[0], 1400, ["key", "key"], 1200),
  );
  assert.throws(() => quoteAmounts(seedVehicles[0], 1400, ["fake"], 1200));
  for (const v of [
    { ...seedVehicles[0], fuel: "electric" },
    { ...seedVehicles[0], commercial: true },
    { ...seedVehicles[0], supercar: true },
  ]) {
    assert.equal(
      optionsFor(v).some((x) => x.id === "oil"),
      false,
    );
    assert.throws(() => quoteAmounts(v, 1400, ["oil"], 1200));
  }
});
test("public allowlist never contains supplier metadata or KRW cost", () => {
  const dto = publicVehicle(
    {
      ...seedVehicles[0],
      sourceUrl: "https://supplier.example/private",
      sourceProvider: "SECRET_SUPPLIER",
    },
    1400,
  );
  assert.equal(JSON.stringify(dto).includes("SECRET_SUPPLIER"), false);
  assert.equal(JSON.stringify(dto).includes("supplier.example"), false);
  assert.equal("krw" in dto, false);
  assert.equal("sourceVersion" in dto, false);
});
test("3D is hidden unless eligible, approved, current and safely hosted", () => {
  const base = reconstructedVehicle();
  assert.equal(publicVehicle(base, 1400).canView3D, true);
  for (const change of [
    { status: "GENERATING" },
    { status: "AWAITING_REVIEW" },
    { sourceVersion: "old" },
    { url: "https://supplier.example/model.glb" },
    { approvedBy: "" },
    { photosEligible: false },
  ]) {
    const dto = publicVehicle(
      { ...base, asset3d: { ...base.asset3d!, ...change } },
      1400,
    );
    assert.equal(dto.canView3D, false);
    assert.equal(dto.modelUrl, null);
  }
  assert.equal(
    publicVehicle({ ...base, available: false }, 1400).canView3D,
    false,
  );
});
