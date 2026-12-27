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
  seats: number;
  korean: boolean;
  commercial: boolean;
  supercar: boolean;
  photo: number;
  features: string[];
  inspectionVerified: boolean;
  inspectionDate: string;
  oil: "none" | "minor";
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
  const modelReady =
    v.inspectionVerified &&
    v.available &&
    v.asset3d?.status === "READY" &&
    v.asset3d.photosEligible &&
    v.asset3d.sourceVersion === v.sourceVersion &&
    !!v.asset3d.approvedBy &&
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
    features: v.features,
    inspectionDate: v.inspectionDate,
    oil: v.oil,
    repaired: v.repaired,
    demo: v.demo,
    available: v.available,
    options: optionsFor(v),
    canView3D: !!modelReady,
    modelUrl: modelReady ? v.asset3d!.url : null,
  };
}
