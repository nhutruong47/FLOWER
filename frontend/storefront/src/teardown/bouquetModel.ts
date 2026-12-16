/**
 * Pure math & dimensional model for the FlowerChain 3D Bouquet Teardown.
 * Following elvarofficial/teardown rules:
 * - Real dimensions in millimetres, one single source of truth.
 * - Zero Three.js imports in this module: every 3D pose AND every HUD telemetry number
 *   reads from computeBouquetPose(explode).
 */

export type LayerId = "ALL" | "BLOOMS" | "FOLIAGE" | "WRAP" | "RIBBON" | "STEMS";
export type CameraPreset = "THREE_QUARTER" | "TOP" | "SIDE" | "DETAIL";

export interface LayerSpec {
  id: Exclude<LayerId, "ALL">;
  code: string;
  label: string;
  material: string;
  countLabel: string;
  baseOffsetY: number;
  explodeLiftY: number;
  explodeSpread: number;
  description: string;
}

export const BOUQUET_LAYERS: readonly LayerSpec[] = [
  {
    id: "BLOOMS",
    code: "L-01",
    label: "Hoa chính",
    material: "Hồng Đà Lạt / Hoa chủ đạo",
    countLabel: "12 bông tuyển chọn",
    baseOffsetY: 1.15,
    explodeLiftY: 1.55,
    explodeSpread: 0.48,
    description: "Tầng hoa chính tạo khối tròn tự nhiên, giữ độ nở đồng đều và sắc hoa tươi nguyên bản.",
  },
  {
    id: "FOLIAGE",
    code: "L-02",
    label: "Lá phụ & điểm xuyết",
    material: "Lá bạc khuynh diệp",
    countLabel: "10 nhánh vòm",
    baseOffsetY: 0.85,
    explodeLiftY: 0.85,
    explodeSpread: 0.62,
    description: "Vòng lá bạc nâng đỡ tán hoa, tạo chiều sâu thị giác và khoảng thở giữa các cánh hoa.",
  },
  {
    id: "WRAP",
    code: "L-03",
    label: "Giấy gói linen",
    material: "Giấy linen không tẩy 140 gsm",
    countLabel: "2 lớp gấp thủ công",
    baseOffsetY: -0.15,
    explodeLiftY: -0.55,
    explodeSpread: 0.55,
    description: "Lớp giấy gói định hình dáng phễu mềm, bảo vệ cành hoa và giữ ẩm trong quá trình giao.",
  },
  {
    id: "RIBBON",
    code: "L-04",
    label: "Ruy băng lụa",
    material: "Lụa satin dệt 28 mm",
    countLabel: "1 nơ thắt eo",
    baseOffsetY: -0.42,
    explodeLiftY: -1.05,
    explodeSpread: 0.35,
    description: "Dải lụa cố định điểm thắt eo bó hoa và hoàn thiện điểm nhấn thẩm mỹ tinh tế.",
  },
  {
    id: "STEMS",
    code: "L-05",
    label: "Gốc cành & dưỡng ẩm",
    material: "Cành cắt vát 45° + lõi ẩm",
    countLabel: "290 mm chiều dài gốc",
    baseOffsetY: -0.92,
    explodeLiftY: -1.55,
    explodeSpread: 0.2,
    description: "Gốc hoa cắt vát 45° tăng diện tích hút nước, bọc bông giữ ẩm giúp hoa tươi suốt chặng giao.",
  },
] as const;

export interface BouquetPalette {
  name: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: string;
  wrapHex: number;
  ribbonHex: number;
  stemCount: number;
  baseWeightGrams: number;
}

export function paletteForSku(sku?: string): BouquetPalette {
  const code = (sku ?? "").toUpperCase();
  if (code.includes("HYD-BLUE")) {
    return {
      name: "Cẩm tú cầu xanh",
      primaryHex: 0x6b93c4,
      secondaryHex: 0xa6c4e5,
      accentHex: "#365c8c",
      wrapHex: 0xeae4da,
      ribbonHex: 0x365c8c,
      stemCount: 9,
      baseWeightGrams: 720,
    };
  }
  if (code.includes("LILY") || code.includes("WEDDING") || code.includes("DAISY") || code.includes("ORCHID-3")) {
    return {
      name: "Hoa trắng tinh khôi",
      primaryHex: 0xfaf7f2,
      secondaryHex: 0xe6dfd3,
      accentHex: "#556b4d",
      wrapHex: 0xe3dcd0,
      ribbonHex: 0x556b4d,
      stemCount: 12,
      baseWeightGrams: 680,
    };
  }
  if (code.includes("SUN") || code.includes("GOLD")) {
    return {
      name: "Hướng dương rạng rỡ",
      primaryHex: 0xe3a82b,
      secondaryHex: 0xf4cf5d,
      accentHex: "#a86414",
      wrapHex: 0xebe3d5,
      ribbonHex: 0x8f5516,
      stemCount: 11,
      baseWeightGrams: 840,
    };
  }
  if (code.includes("PEONY") || code.includes("PASTEL") || code.includes("TULIP")) {
    return {
      name: "Mẫu đơn & Hồng pastel",
      primaryHex: 0xd98a9a,
      secondaryHex: 0xf0bcc6,
      accentHex: "#9e4256",
      wrapHex: 0xf0e7dc,
      ribbonHex: 0x9e4256,
      stemCount: 15,
      baseWeightGrams: 790,
    };
  }
  if (code.includes("ORCHID-5")) {
    return {
      name: "Lan hồ điệp tím vàng",
      primaryHex: 0x8e3b76,
      secondaryHex: 0xd9a841,
      accentHex: "#7a2c64",
      wrapHex: 0xebe4d8,
      ribbonHex: 0x7a2c64,
      stemCount: 5,
      baseWeightGrams: 1150,
    };
  }
  return {
    name: "Hồng đỏ Đà Lạt",
    primaryHex: 0x8e2438,
    secondaryHex: 0xb53c52,
    accentHex: "#682735",
    wrapHex: 0xe8dfd2,
    ribbonHex: 0x682735,
    stemCount: code.includes("24") ? 24 : 12,
    baseWeightGrams: code.includes("24") ? 1120 : 760,
  };
}

export interface LayerPose {
  y: number;
  spread: number;
  offsetMm: number;
}

export interface BouquetTelemetry {
  explodePct: number;
  totalHeightMm: number;
  crownDiameterMm: number;
  layerGapMm: number;
  stemLengthMm: number;
  weightGrams: number;
  poses: Record<Exclude<LayerId, "ALL">, LayerPose>;
}

/** Deterministic smooth easing matching teardown's state-to-state curve. */
export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Single mathematical source of truth driving both 3D part positions and HUD readouts. */
export function computeBouquetPose(explodeRaw: number, palette: BouquetPalette): BouquetTelemetry {
  const e = easeInOutCubic(explodeRaw);
  const poses = {} as Record<Exclude<LayerId, "ALL">, LayerPose>;

  for (const layer of BOUQUET_LAYERS) {
    const lift = layer.explodeLiftY * e;
    const spread = 1 + layer.explodeSpread * e;
    poses[layer.id] = {
      y: layer.baseOffsetY + lift,
      spread,
      offsetMm: Math.round(Math.abs(lift) * 120),
    };
  }

  return {
    explodePct: Math.round(Math.max(0, Math.min(1, explodeRaw)) * 100),
    totalHeightMm: Math.round(480 + e * 340),
    crownDiameterMm: Math.round(320 + e * 145),
    layerGapMm: Math.round(e * 85),
    stemLengthMm: 290,
    weightGrams: palette.baseWeightGrams,
    poses,
  };
}


/* ---------- Bespoke 3D Composer Options ---------- */

export interface MaterialSwatch {
  id: string;
  label: string;
  hex: number;
  cssHex: string;
  surchargeVnd: number;
}

export const WRAP_SWATCHES: readonly MaterialSwatch[] = [
  { id: "linen-cream", label: "Linen kem", hex: 0xe8dfd2, cssHex: "#e8dfd2", surchargeVnd: 0 },
  { id: "linen-stone", label: "Linen khói", hex: 0xd6d2cc, cssHex: "#d6d2cc", surchargeVnd: 20_000 },
  { id: "linen-obsidian", label: "Linen đen", hex: 0x2a2728, cssHex: "#2a2728", surchargeVnd: 35_000 },
  { id: "linen-blush", label: "Linen phấn", hex: 0xebd8dc, cssHex: "#ebd8dc", surchargeVnd: 25_000 },
];

export const RIBBON_SWATCHES: readonly MaterialSwatch[] = [
  { id: "ribbon-burgundy", label: "Đỏ rượu", hex: 0x682735, cssHex: "#682735", surchargeVnd: 0 },
  { id: "ribbon-pine", label: "Xanh thông", hex: 0x2f4f3c, cssHex: "#2f4f3c", surchargeVnd: 0 },
  { id: "ribbon-obsidian", label: "Đen nhung", hex: 0x1e1c1c, cssHex: "#1e1c1c", surchargeVnd: 15_000 },
  { id: "ribbon-champagne", label: "Champagne", hex: 0xc7a35b, cssHex: "#c7a35b", surchargeVnd: 25_000 },
];

export const BESPOKE_STEM_TIERS = [12, 18, 24] as const;
export type BespokeStemTier = (typeof BESPOKE_STEM_TIERS)[number];

export function estimateBespokePriceVnd(
  stemTier: BespokeStemTier,
  wrap: MaterialSwatch,
  ribbon: MaterialSwatch,
): number {
  const baseByTier: Record<BespokeStemTier, number> = {
    12: 490_000,
    18: 720_000,
    24: 960_000,
  };
  return baseByTier[stemTier] + wrap.surchargeVnd + ribbon.surchargeVnd;
}
