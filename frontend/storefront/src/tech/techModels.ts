/**
 * Pure domain & mathematical models powering the FlowerChain Atelier Tech Lab:
 * 1. Multi-Axis Botanical Sommelier Scoring Model (weighted cosine similarity)
 * 2. Geo-Spatial Haversine Multi-Branch Fulfillment Routing Engine
 * 3. Arrhenius-inspired Botanical Vase-Life & Cold-Chain Freshness Decay Model
 */

export type SommelierOccasion = "BIRTHDAY" | "ROMANCE" | "GRAND_OPENING" | "GRATITUDE" | "ANNIVERSARY";
export type SommelierTone = "CRIMSON" | "PASTEL" | "SUNLIT" | "SERENE";
export type SommelierFormat = "BOUQUET" | "BOX" | "STAND";

export interface SommelierProfile {
  occasion: SommelierOccasion;
  tone: SommelierTone;
  format: SommelierFormat;
  budgetVnd: number;
}

export interface SommelierCatalogItem {
  sku: string;
  name: string;
  priceVnd: number;
  imageUrl: string;
  format: SommelierFormat;
  tone: SommelierTone;
  occasions: readonly SommelierOccasion[];
  vaseLifeDays: number;
  signatureNote: string;
  /** 4-axis botanical vector: [romance, energy, elegance, longevity] in 0..1 */
  vector: readonly [number, number, number, number];
}

export interface SommelierRecommendation {
  item: SommelierCatalogItem;
  matchScore: number;
  axes: {
    aesthetic: number;
    occasionFit: number;
    freshness: number;
    budgetFit: number;
  };
  reason: string;
}

export const SOMMELIER_CATALOG: readonly SommelierCatalogItem[] = [
  {
    sku: "FC-ROSE-RED-12",
    name: "Bó hồng đỏ 12 bông",
    priceVnd: 450_000,
    imageUrl: "/images/sample/crimson-roses.webp",
    format: "BOUQUET",
    tone: "CRIMSON",
    occasions: ["ROMANCE", "ANNIVERSARY", "BIRTHDAY"],
    vaseLifeDays: 6.5,
    signatureNote: "Hồng đỏ Đà Lạt cánh dày, gói linen không tẩy thủ công.",
    vector: [0.96, 0.72, 0.85, 0.78],
  },
  {
    sku: "FC-BOX-PEONY",
    name: "Hộp hoa mẫu đơn pastel",
    priceVnd: 920_000,
    imageUrl: "/images/sample/peony-box.webp",
    format: "BOX",
    tone: "PASTEL",
    occasions: ["BIRTHDAY", "ANNIVERSARY", "ROMANCE", "GRATITUDE"],
    vaseLifeDays: 7.2,
    signatureNote: "Mẫu đơn hồng phấn phối hồng kem trong hộp trụ couture.",
    vector: [0.88, 0.58, 0.98, 0.84],
  },
  {
    sku: "FC-HYD-BLUE",
    name: "Bó cẩm tú cầu xanh",
    priceVnd: 580_000,
    imageUrl: "/images/sample/blue-hydrangea.webp",
    format: "BOUQUET",
    tone: "SERENE",
    occasions: ["GRATITUDE", "BIRTHDAY", "ANNIVERSARY"],
    vaseLifeDays: 7.8,
    signatureNote: "Cẩm tú cầu xanh dịu mắt, giữ nước tốt cùng lá khuynh diệp.",
    vector: [0.64, 0.52, 0.92, 0.89],
  },
  {
    sku: "FC-BASKET-SUN",
    name: "Giỏ hướng dương nắng mai",
    priceVnd: 690_000,
    imageUrl: "/images/sample/sunflower-basket.webp",
    format: "STAND",
    tone: "SUNLIT",
    occasions: ["GRAND_OPENING", "BIRTHDAY", "GRATITUDE"],
    vaseLifeDays: 8.4,
    signatureNote: "Hướng dương vàng rực mang năng lượng khai trương & chúc mừng.",
    vector: [0.45, 0.98, 0.76, 0.92],
  },
  {
    sku: "FC-ORCHID-5",
    name: "Chậu lan hồ điệp tím vàng 5 cành",
    priceVnd: 1_850_000,
    imageUrl: "/images/sample/purple-gold-orchids.webp",
    format: "STAND",
    tone: "SERENE",
    occasions: ["GRAND_OPENING", "GRATITUDE", "ANNIVERSARY"],
    vaseLifeDays: 21,
    signatureNote: "Lan hồ điệp cao cấp chơi bền 3 tuần, lý tưởng tặng đối tác.",
    vector: [0.55, 0.75, 0.99, 1.0],
  },
  {
    sku: "FC-TULIP-BOX",
    name: "Hộp tulip hồng Hà Lan",
    priceVnd: 1_150_000,
    imageUrl: "/images/sample/tulip-box.webp",
    format: "BOX",
    tone: "PASTEL",
    occasions: ["ROMANCE", "BIRTHDAY", "ANNIVERSARY"],
    vaseLifeDays: 6.8,
    signatureNote: "Tulip nhập khẩu dáng thanh mảnh, sắc hồng phấn tinh khiết.",
    vector: [0.92, 0.62, 0.95, 0.8],
  },
];

const OCCASION_VECTORS: Record<SommelierOccasion, readonly [number, number, number, number]> = {
  BIRTHDAY: [0.75, 0.88, 0.82, 0.75],
  ROMANCE: [0.98, 0.65, 0.9, 0.72],
  GRAND_OPENING: [0.4, 0.96, 0.94, 0.96],
  GRATITUDE: [0.62, 0.68, 0.92, 0.88],
  ANNIVERSARY: [0.92, 0.62, 0.96, 0.85],
};

function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export function scoreBouquetsForProfile(profile: SommelierProfile): SommelierRecommendation[] {
  const targetVec = OCCASION_VECTORS[profile.occasion];

  return SOMMELIER_CATALOG.map((item) => {
    const cos = cosineSimilarity(targetVec, item.vector);
    const toneBonus = item.tone === profile.tone ? 1.0 : 0.72;
    const formatBonus = item.format === profile.format ? 1.0 : 0.78;
    const aesthetic = Math.round(Math.min(100, (cos * 0.55 + toneBonus * 0.3 + formatBonus * 0.15) * 100));

    const occasionFit = item.occasions.includes(profile.occasion)
      ? Math.round(92 + cos * 8)
      : Math.round(68 + cos * 16);

    const freshness = Math.round(Math.min(100, 62 + (Math.min(item.vaseLifeDays, 12) / 12) * 38));

    const ratio = item.priceVnd / Math.max(profile.budgetVnd, 200_000);
    const budgetDiff = Math.abs(1 - ratio);
    const budgetFit = Math.round(Math.max(45, Math.min(100, (1 - budgetDiff * 0.75) * 100)));

    const matchScore = Math.round(aesthetic * 0.34 + occasionFit * 0.3 + budgetFit * 0.24 + freshness * 0.12);

    const reasons: string[] = [];
    if (item.tone === profile.tone) reasons.push("đúng bảng màu bạn chọn");
    if (item.format === profile.format) reasons.push("đúng kiểu dáng cắm");
    if (ratio <= 1.08) reasons.push("nằm gọn trong ngân sách");
    if (item.vaseLifeDays >= 8) reasons.push(`độ tươi bền tới ${item.vaseLifeDays} ngày`);

    return {
      item,
      matchScore,
      axes: { aesthetic, occasionFit, freshness, budgetFit },
      reason: reasons.length > 0 ? `Nổi bật vì ${reasons.join(", ")}.` : item.signatureNote,
    };
  }).sort((a, b) => b.matchScore - a.matchScore);
}

export function generateCardWish(occasion: SommelierOccasion, bouquetName: string): string {
  switch (occasion) {
    case "BIRTHDAY":
      return `Chúc mừng sinh nhật thật rực rỡ! Mong ${bouquetName.toLowerCase()} này mang đến cho bạn một tuổi mới ngập tràn niềm vui và bình an.`;
    case "ROMANCE":
      return `Gửi đến người đặc biệt nhất — từng cánh hoa trong ${bouquetName.toLowerCase()} là lời cảm ơn vì đã luôn ở bên anh/em.`;
    case "GRAND_OPENING":
      return `Chúc mừng khai trương hồng phát! Kính chúc quý doanh nghiệp vạn sự hanh thông, tài lộc dồi dào và phát triển bền vững.`;
    case "GRATITUDE":
      return `Xin gửi lời cảm ơn chân thành nhất. Mong sắc hoa tươi từ FlowerChain thay lời tri ân sâu sắc đến bạn.`;
    case "ANNIVERSARY":
      return `Chúc mừng ngày kỷ niệm đáng nhớ của chúng ta! Mong hành trình phía trước luôn ngọt ngào và rực rỡ như ngày đầu.`;
  }
}

/* ---------- 2. Geo-Spatial Branch Routing Model ---------- */

export interface RadarBranchNode {
  id: string;
  name: string;
  district: string;
  latitude: number;
  longitude: number;
  maxDeliveryRadiusKm: number;
}

export interface DistrictPreset {
  label: string;
  latitude: number;
  longitude: number;
}

export const HCMC_DISTRICT_PRESETS: readonly DistrictPreset[] = [
  { label: "Quận 1 (Nguyễn Huệ)", latitude: 10.7744, longitude: 106.7037 },
  { label: "Quận 3 (Võ Văn Tần)", latitude: 10.7765, longitude: 106.6881 },
  { label: "Phú Nhuận (Phan Xích Long)", latitude: 10.7992, longitude: 106.6865 },
  { label: "Bình Thạnh (Landmark 81)", latitude: 10.7951, longitude: 106.7218 },
  { label: "TP. Thủ Đức (Thảo Điền)", latitude: 10.8045, longitude: 106.7396 },
  { label: "Quận 7 (Phú Mỹ Hưng)", latitude: 10.7296, longitude: 106.7192 },
];

export const DEFAULT_RADAR_BRANCHES: readonly RadarBranchNode[] = [
  { id: "br-q1", name: "FlowerChain Quận 1", district: "Quận 1", latitude: 10.7756, longitude: 106.7004, maxDeliveryRadiusKm: 8 },
  { id: "br-pn", name: "FlowerChain Phú Nhuận", district: "Phú Nhuận", latitude: 10.7975, longitude: 106.6838, maxDeliveryRadiusKm: 9 },
  { id: "br-td", name: "FlowerChain Thảo Điền", district: "TP. Thủ Đức", latitude: 10.8032, longitude: 106.7365, maxDeliveryRadiusKm: 10 },
  { id: "br-q7", name: "FlowerChain Quận 7", district: "Quận 7", latitude: 10.7324, longitude: 106.7161, maxDeliveryRadiusKm: 9 },
];

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface BranchRouteEvaluation {
  branch: RadarBranchNode;
  distanceKm: number;
  withinRadius: boolean;
  estimatedMinutes: number;
  estimatedFeeVnd: number;
  coldChainScore: number;
}

export function evaluateBranchRouting(
  targetLat: number,
  targetLng: number,
  branches: readonly RadarBranchNode[],
): BranchRouteEvaluation[] {
  return branches
    .map((branch) => {
      const distanceKm = Number(haversineKm(targetLat, targetLng, branch.latitude, branch.longitude).toFixed(2));
      const withinRadius = distanceKm <= branch.maxDeliveryRadiusKm;
      const estimatedMinutes = Math.max(18, Math.round(14 + distanceKm * 5.2));
      const estimatedFeeVnd = distanceKm <= 2 ? 20_000 : Math.round((20_000 + (distanceKm - 2) * 5_500) / 1000) * 1000;
      const coldChainScore = Math.max(76, Math.min(99, Math.round(100 - distanceKm * 1.9)));
      return { branch, distanceKm, withinRadius, estimatedMinutes, estimatedFeeVnd, coldChainScore };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/* ---------- 3. Botanical Freshness & Cold-Chain Decay Model ---------- */

export interface FreshnessParams {
  roomTempC: number; // 16..34
  waterChangeDays: number; // 1..4
  directSunlight: boolean;
  floralNutrients: boolean;
}

export interface FreshnessPoint {
  day: number;
  vitalityPct: number;
}

export interface FreshnessSimulation {
  expectedDays: number;
  grade: "TỐI ƯU" | "TỐT" | "CẦN ĐIỀU CHỈNH";
  points: FreshnessPoint[];
  tip: string;
}

export function simulateFreshnessCurve(params: FreshnessParams): FreshnessSimulation {
  // Base decay rate at 22°C with regular water change
  const tempFactor = Math.exp((params.roomTempC - 21) * 0.085);
  const waterFactor = 1 + (params.waterChangeDays - 1) * 0.16;
  const sunFactor = params.directSunlight ? 1.38 : 1.0;
  const nutrientFactor = params.floralNutrients ? 0.78 : 1.0;

  const k = 0.082 * tempFactor * waterFactor * sunFactor * nutrientFactor;

  const points: FreshnessPoint[] = [];
  for (let day = 0; day <= 10; day++) {
    // Sigmoid-weighted exponential botanical vitality retention
    const raw = 100 * Math.exp(-Math.pow(k * day, 1.35));
    points.push({ day, vitalityPct: Math.max(5, Math.round(raw)) });
  }

  // Expected optimal display days (vitality >= 55%)
  const optimalDays = Math.max(2.0, Math.min(11.5, Number((0.68 / k).toFixed(1))));

  let grade: FreshnessSimulation["grade"] = "TỐT";
  let tip = "Môi trường lý tưởng cho hoa tươi. Hãy cắt vát gốc 1 cm mỗi lần thay nước.";
  if (optimalDays >= 7.0) {
    grade = "TỐI ƯU";
    tip = "Điều kiện bảo quản chuẩn Atelier! Hoa giữ sắc và độ căng cánh tối đa suốt tuần.";
  } else if (optimalDays < 4.8) {
    grade = "CẦN ĐIỀU CHỈNH";
    tip = params.directSunlight
      ? "Nên chuyển bình hoa ra khỏi nắng gắt và giảm nhiệt độ phòng xuống dưới 25°C."
      : "Hãy thay nước sạch mỗi 1–2 ngày và thêm gói dưỡng hoa để kéo dài độ tươi.";
  }

  return { expectedDays: optimalDays, grade, points, tip };
}
