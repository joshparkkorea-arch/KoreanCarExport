export interface Vehicle {
  id: string;
  make: string;
  model: string;
  trim: string;
  year: number;
  km: number;
  krw: number;
  fuel: string;
  body: string;
  location: string;
  color: string;
  engine: string;
  seats: number | null;
  korean: boolean;
  commercial: boolean;
  supercar: boolean;
  photo: number;
  features: string[];
  inspectionVerified: boolean;
  inspectionDate: string;
  oil: "none" | "minor" | "unknown";
  gearboxOil?: "none" | "minor" | "unknown";
  photos?: {
    id: string;
    file: string;
    digest: string;
    category: string;
    viewRole?: "exterior-overview" | "detail";
    sourceUrl: string;
  }[];
  fetchedAt?: string;
  report?: {
    repairs: { part: string; repair: string }[];
    translationComplete: boolean;
    originalRetrieved: boolean;
    files: unknown[];
  };
  repaired: boolean;
  demo: boolean;
  available: boolean;
  sourceUrl: string | null;
  sourceProvider: string | null;
  sourceVersion: string;
  asset3d: null | {
    status: string;
    sourceVersion: string;
    url: string;
    approvedBy: string;
    photosEligible: boolean;
    kind?: "estimated" | "reconstructed";
    allSurfacesGenerated?: boolean;
    photoCount?: number;
    reconstructionMethod?: "multi_view";
    visualMatchApproved?: boolean;
    evidencePhotoIds?: string[];
    generatedRegions?: {
      id: string;
      label: string;
      position: string;
      normal: string;
      generated: boolean;
      evidencePhotoIds: string[];
    }[];
  };
}
export function vehiclePrice(krw: number, rate: number): number {
  if (
    !Number.isSafeInteger(krw) ||
    krw <= 0 ||
    !Number.isFinite(rate) ||
    rate <= 0
  )
    throw new Error("Invalid price or exchange rate");
  const rateUnits = Math.round(rate * 10000);
  const denominator = BigInt(rateUnits + 100000);
  const numerator = BigInt(krw) * 10000n + 450n * denominator;
  const divisor = denominator * 100n;
  return Number((numerator + divisor - 1n) / divisor) * 100;
}
export function optionsFor(v: Vehicle) {
  return [
    { id: "key", price: v.korean ? 130 : 350 },
    { id: "tires", price: 1000 },
    ...(!v.supercar && !v.commercial && v.fuel !== "electric"
      ? [{ id: "oil", price: v.korean ? 200 : 300 }]
      : []),
  ];
}
export function quoteAmounts(
  v: Vehicle,
  rate: number,
  selected: string[],
  freight: number | null,
) {
  if (new Set(selected).size !== selected.length)
    throw new Error("Duplicate option");
  const available = optionsFor(v);
  const options = selected.map((id) => {
    const o = available.find((x) => x.id === id);
    if (!o) throw new Error("Option unavailable");
    return o;
  });
  const vehicle = vehiclePrice(v.krw, rate);
  const subtotal =
    vehicle + 200 + 100 + options.reduce((s, o) => s + o.price, 0);
  return {
    vehicle,
    delivery: 200,
    comparisonFee: 300,
    brokerage: 100,
    options,
    subtotal,
    freight,
    total: freight === null ? null : subtotal + freight,
  };
}
export function publicVehicle(v: Vehicle, rate: number) {
  const photos = (v.photos || []).filter(
    (p) => /^[a-f0-9]{32}$/.test(p.id) && p.file === p.id + ".webp",
  );
  const photoIds = new Set(photos.map((p) => p.id));
  const evidence = v.asset3d?.evidencePhotoIds || [];
  const modelReview =
    v.asset3d?.kind === "reconstructed" &&
    v.asset3d.reconstructionMethod === "multi_view" &&
    v.asset3d.visualMatchApproved === true &&
    v.asset3d.allSurfacesGenerated !== true &&
    !!v.asset3d.approvedBy &&
    photoIds.size >= 20 &&
    new Set(photos.map((p) => p.digest)).size >= 20 &&
    new Set(evidence).size >= 4 &&
    evidence.every((id) => photoIds.has(id));
  const exteriorFrames = Array.from(
    new Map(
      photos
        .filter(
          (p) =>
            p.category === "exterior" && p.viewRole === "exterior-overview",
        )
        .map((p) => [p.id, { id: p.id, url: `/media/${p.id}.webp` }]),
    ).values(),
  );
  const modelReady =
    v.inspectionVerified &&
    v.available &&
    v.asset3d?.status === "READY" &&
    v.asset3d.photosEligible &&
    v.asset3d.sourceVersion === v.sourceVersion &&
    modelReview &&
    /^\/models\/[a-zA-Z0-9_-]+\.glb$/.test(v.asset3d.url);
  return {
    id: v.id,
    make: v.make,
    model: v.model,
    trim: v.trim,
    year: v.year,
    km: v.km,
    price: vehiclePrice(v.krw, rate),
    fuel: v.fuel,
    body: v.body,
    location: v.location,
    color: v.color,
    engine: v.engine,
    seats: v.seats,
    photo: v.photo,
    photos: photos.map((p) => ({
      id: p.id,
      url: `/media/${p.id}.webp`,
      category: p.category,
    })),
    photoCount: photos.length,
    exteriorFrames,
    canViewExterior: exteriorFrames.length >= 2,
    fetchedAt: v.fetchedAt || null,
    features: v.features,
    inspectionDate: v.inspectionDate,
    oil: v.oil,
    gearboxOil: v.gearboxOil || (v.demo ? "none" : "unknown"),
    report: v.report
      ? {
          repairs: v.report.repairs.map((r) => ({
            part: r.part,
            repair: r.repair,
          })),
          translationComplete: v.report.translationComplete,
          originalRetrieved: v.report.originalRetrieved,
        }
      : null,
    repaired: v.repaired,
    demo: v.demo,
    available: v.available,
    options: optionsFor(v),
    canView3D: !!modelReady,
    modelUrl: modelReady ? v.asset3d!.url : null,
    modelKind: modelReady ? "reconstructed" : null,
    generatedRegions: modelReady
      ? (v.asset3d!.generatedRegions || [])
          .filter((r) => r.generated)
          .map((r) => ({
            id: r.id,
            label: r.label,
            position: r.position,
            normal: r.normal,
            generated: r.generated,
          }))
      : [],
    modelStatus: modelReady
      ? "ready"
      : photos.length >= 20
        ? "not_available"
        : "insufficient_photos",
  };
}
