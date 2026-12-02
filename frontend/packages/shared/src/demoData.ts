/// <reference types="vite/client" />

import type {
  AdminBranchResponse,
  AuditLogResponse,
  BranchInventoryItemResponse,
  CategoryResponse,
  InventoryMovementResponse,
  OrderDetailResponse,
  OrderQuoteRequest,
  OrderQuoteResponse,
  PublicBranchResponse,
  RevenueReportResponse,
  StaffUserResponse,
  StockTransferResponse,
  StorefrontProductResponse,
} from "./types";
import crimsonRoses from "./assets/catalog/crimson-roses.webp";
import orientalLilies from "./assets/catalog/oriental-lilies.webp";
import blueHydrangeas from "./assets/catalog/blue-hydrangeas.webp";
import whiteOrchids from "./assets/catalog/white-orchids.webp";

export const DEMO_BRANCHES: AdminBranchResponse[] = [
  {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    code: "HCM-D1",
    name: "District 1 Flagship Atelier",
    streetAddress: "18 Nguyen Hue Boulevard",
    district: "District 1",
    city: "Ho Chi Minh City",
    phone: "028-3822-1001",
    latitude: 10.7731,
    longitude: 106.703,
    maxDeliveryRadiusKm: 8,
    operatingHours: "07:00 – 21:00",
    status: "ACTIVE",
    createdAt: "2026-11-24T01:00:00Z",
    updatedAt: "2026-11-24T01:00:00Z",
  },
  {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002",
    code: "HCM-BT",
    name: "Binh Thanh Botanical Garden Shop",
    streetAddress: "142 Dien Bien Phu Street",
    district: "Binh Thanh",
    city: "Ho Chi Minh City",
    phone: "028-3822-1002",
    latitude: 10.7992,
    longitude: 106.7058,
    maxDeliveryRadiusKm: 10,
    operatingHours: "07:00 – 21:00",
    status: "ACTIVE",
    createdAt: "2026-11-24T01:00:00Z",
    updatedAt: "2026-11-24T01:00:00Z",
  },
  {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003",
    code: "HCM-TD",
    name: "Thao Dien River Conservatory",
    streetAddress: "45 Xuan Thuy Street",
    district: "Thu Duc City",
    city: "Ho Chi Minh City",
    phone: "028-3822-1003",
    latitude: 10.8035,
    longitude: 106.7335,
    maxDeliveryRadiusKm: 12,
    operatingHours: "07:30 – 20:30",
    status: "ACTIVE",
    createdAt: "2026-11-24T01:00:00Z",
    updatedAt: "2026-11-24T01:00:00Z",
  },
];

export const DEMO_CATEGORIES: CategoryResponse[] = [
  {
    id: "cccccccc-0000-0000-0000-000000000001",
    slug: "seasonal-bouquets",
    name: "Seasonal hand-tied bouquets",
    description: "Daily field cuts wrapped in unbleached linen paper",
    displayOrder: 1,
    status: "ACTIVE",
  },
  {
    id: "cccccccc-0000-0000-0000-000000000002",
    slug: "ceramic-vases",
    name: "Ceramic vase arrangements",
    description: "Architectural stems arranged in stoneware vessels",
    displayOrder: 2,
    status: "ACTIVE",
  },
  {
    id: "cccccccc-0000-0000-0000-000000000003",
    slug: "orchids-botanicals",
    name: "Planted orchids & botanicals",
    description: "Long-blooming Phalaenopsis and mossy root pots",
    displayOrder: 3,
    status: "ACTIVE",
  },
];

interface ProductCatalogSeed {
  productId: string;
  sku: string;
  name: string;
  description: string;
  imageUrl: string;
  unitLabel: string;
  categoryId: string;
  branchPrices: Record<string, { price: string; availableStock: number; reservedStock: number }>;
}

export const DEMO_PRODUCT_SEEDS: ProductCatalogSeed[] = [
  {
    productId: "550e8400-e29b-41d4-a716-446655440010",
    sku: "RRB-01",
    name: "Da Lat Crimson Garden Rose Bouquet",
    description: "Twelve highland garden roses paired with silver dollar eucalyptus and meadow fern.",
    imageUrl: crimsonRoses,
    unitLabel: "BOUQUET",
    categoryId: "cccccccc-0000-0000-0000-000000000001",
    branchPrices: {
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001": { price: "450000.00", availableStock: 12, reservedStock: 2 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002": { price: "470000.00", availableStock: 8, reservedStock: 1 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003": { price: "490000.00", availableStock: 5, reservedStock: 0 },
    },
  },
  {
    productId: "550e8400-e29b-41d4-a716-446655440011",
    sku: "MLV-02",
    name: "Morning White Oriental Lily Vase",
    description: "Fragrant double-petal white lilies arranged in a hand-thrown Bat Trang stoneware cylinder.",
    imageUrl: orientalLilies,
    unitLabel: "VASE",
    categoryId: "cccccccc-0000-0000-0000-000000000002",
    branchPrices: {
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001": { price: "620000.00", availableStock: 5, reservedStock: 1 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002": { price: "600000.00", availableStock: 9, reservedStock: 0 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003": { price: "640000.00", availableStock: 4, reservedStock: 0 },
    },
  },
  {
    productId: "550e8400-e29b-41d4-a716-446655440012",
    sku: "CHB-04",
    name: "Cloud Hydrangea & Chamomile Bunch",
    description: "Full-headed blue-green hydrangeas softened with wild feverfew chamomile stems.",
    imageUrl: blueHydrangeas,
    unitLabel: "BOUQUET",
    categoryId: "cccccccc-0000-0000-0000-000000000001",
    branchPrices: {
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001": { price: "540000.00", availableStock: 0, reservedStock: 2 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002": { price: "560000.00", availableStock: 7, reservedStock: 0 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003": { price: "550000.00", availableStock: 6, reservedStock: 1 },
    },
  },
  {
    productId: "550e8400-e29b-41d4-a716-446655440013",
    sku: "POP-09",
    name: "Triple-Stem White Phalaenopsis Planter",
    description: "Three cascading orchid spikes planted in forest sheet moss and unglazed terracotta.",
    imageUrl: whiteOrchids,
    unitLabel: "POT",
    categoryId: "cccccccc-0000-0000-0000-000000000003",
    branchPrices: {
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001": { price: "1250000.00", availableStock: 4, reservedStock: 0 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002": { price: "1250000.00", availableStock: 3, reservedStock: 1 },
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003": { price: "1280000.00", availableStock: 6, reservedStock: 0 },
    },
  },
];

export function getStorefrontProductsForBranch(
  branchId: string,
  categoryId?: string,
  query?: string
): StorefrontProductResponse[] {
  const q = (query ?? "").trim().toLowerCase();
  return DEMO_PRODUCT_SEEDS.filter((p) => !categoryId || p.categoryId === categoryId)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    .map((p) => {
      const bp =
        p.branchPrices[branchId] ??
        p.branchPrices["aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001"];
      return {
        productId: p.productId,
        sku: p.sku,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        unitLabel: p.unitLabel,
        categoryId: p.categoryId,
        branchId,
        unitPrice: bp.price,
        currencyCode: "VND",
        availableStock: bp.availableStock,
        inStock: bp.availableStock > 0,
      };
    });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateDemoOrderQuote(req: OrderQuoteRequest): OrderQuoteResponse {
  const activeBranches = DEMO_BRANCHES.filter((b) => b.status === "ACTIVE");
  let selectedBranch: PublicBranchResponse | undefined;

  if (req.fulfilmentType === "PICKUP") {
    selectedBranch = activeBranches.find((b) => b.id === req.pickupBranchId) ?? activeBranches[0];
  } else {
    const lat = req.deliveryLatitude ?? 10.776;
    const lng = req.deliveryLongitude ?? 106.701;
    const sorted = [...activeBranches].sort(
      (a, b) =>
        haversineKm(lat, lng, a.latitude, a.longitude) -
        haversineKm(lat, lng, b.latitude, b.longitude)
    );
    selectedBranch =
      sorted.find((branch) =>
        req.items.every((item) => {
          const seed = DEMO_PRODUCT_SEEDS.find((s) => s.productId === item.productId);
          const stock = seed?.branchPrices[branch.id]?.availableStock ?? 0;
          return stock >= item.quantity;
        })
      ) ?? sorted[0];
  }

  let subtotal = 0;
  let priceChanged = false;
  const lines = req.items.map((item) => {
    const seed =
      DEMO_PRODUCT_SEEDS.find((s) => s.productId === item.productId) ?? DEMO_PRODUCT_SEEDS[0];
    const branchPriceStr =
      seed.branchPrices[selectedBranch.id]?.price ?? "450000.00";
    const browsingPriceStr = req.browsingBranchId
      ? seed.branchPrices[req.browsingBranchId]?.price ?? branchPriceStr
      : branchPriceStr;

    if (browsingPriceStr !== branchPriceStr) {
      priceChanged = true;
    }
    const unitPriceNum = Number.parseFloat(branchPriceStr);
    const lineTotalNum = unitPriceNum * item.quantity;
    subtotal += lineTotalNum;
    return {
      productId: seed.productId,
      skuSnapshot: seed.sku,
      productNameSnapshot: seed.name,
      unitPriceSnapshot: unitPriceNum.toFixed(2),
      quantity: item.quantity,
      lineTotalSnapshot: lineTotalNum.toFixed(2),
    };
  });

  const deliveryFeeNum = req.fulfilmentType === "DELIVERY" ? 35000 : 0;
  const totalNum = subtotal + deliveryFeeNum;

  return {
    processingBranchId: selectedBranch.id,
    processingBranchName: selectedBranch.name,
    priceChangedFromBrowsingBranch: priceChanged,
    itemsSubtotal: subtotal.toFixed(2),
    deliveryFee: deliveryFeeNum.toFixed(2),
    totalAmount: totalNum.toFixed(2),
    currencyCode: "VND",
    lines,
  };
}

export const DEMO_ORDERS: OrderDetailResponse[] = [
  {
    id: "7f9c2d10-3a4b-4c5d-8e6f-112233445566",
    orderNumber: "ORD-20261124-0001",
    customerId: "11111111-2222-3333-4444-555555555555",
    processingBranchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    fulfilmentType: "DELIVERY",
    status: "CONFIRMED",
    paymentStatus: "PAID",
    itemsSubtotal: "900000.00",
    deliveryFee: "35000.00",
    discountAmount: "0.00",
    totalAmount: "935000.00",
    currencyCode: "VND",
    recipientName: "Nguyen Thi Lan",
    recipientPhone: "0909123456",
    deliveryStreetAddress: "123 Nguyen Hue",
    deliveryDistrict: "District 1",
    deliveryCity: "Ho Chi Minh City",
    lines: [
      {
        productId: "550e8400-e29b-41d4-a716-446655440010",
        skuSnapshot: "RRB-01",
        productNameSnapshot: "Da Lat Crimson Garden Rose Bouquet",
        unitPriceSnapshot: "450000.00",
        quantity: 2,
        lineTotalSnapshot: "900000.00",
      },
    ],
    createdAt: "2026-11-24T08:30:00Z",
    updatedAt: "2026-11-24T08:31:00Z",
  },
  {
    id: "7f9c2d10-3a4b-4c5d-8e6f-112233445567",
    orderNumber: "ORD-20261124-0002",
    customerId: "11111111-2222-3333-4444-555555555555",
    processingBranchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002",
    fulfilmentType: "PICKUP",
    status: "READY_FOR_PICKUP",
    paymentStatus: "PAID",
    itemsSubtotal: "600000.00",
    deliveryFee: "0.00",
    discountAmount: "0.00",
    totalAmount: "600000.00",
    currencyCode: "VND",
    recipientName: "Tran Minh Khoa",
    recipientPhone: "0912345678",
    lines: [
      {
        productId: "550e8400-e29b-41d4-a716-446655440011",
        skuSnapshot: "MLV-02",
        productNameSnapshot: "Morning White Oriental Lily Vase",
        unitPriceSnapshot: "600000.00",
        quantity: 1,
        lineTotalSnapshot: "600000.00",
      },
    ],
    createdAt: "2026-11-24T09:10:00Z",
    updatedAt: "2026-11-24T09:40:00Z",
  },
];

export const DEMO_STAFF_PROFILES: Record<string, StaffUserResponse> = {
  HEAD_OFFICE: {
    id: "99999999-0000-0000-0000-000000000001",
    email: "minh.tran@flowerchain.vn",
    fullName: "Tran Minh (Head Office Admin)",
    phone: "0909000111",
    status: "ACTIVE",
    roles: ["HEAD_OFFICE_ADMIN"],
    globalAccess: true,
    authorizedBranchIds: [],
  },
  BRANCH_A_MANAGER: {
    id: "99999999-0000-0000-0000-000000000002",
    email: "lan.nguyen.d1@flowerchain.vn",
    fullName: "Nguyen Lan (District 1 Manager)",
    phone: "0909000222",
    status: "ACTIVE",
    roles: ["BRANCH_MANAGER"],
    globalAccess: false,
    authorizedBranchIds: ["aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001"],
  },
  BRANCH_B_INVENTORY: {
    id: "99999999-0000-0000-0000-000000000003",
    email: "huy.le.bt@flowerchain.vn",
    fullName: "Le Huy (Binh Thanh Inventory)",
    phone: "0909000333",
    status: "ACTIVE",
    roles: ["INVENTORY_STAFF"],
    globalAccess: false,
    authorizedBranchIds: ["aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002"],
  },
};

export function getDemoBranchInventory(branchId: string): BranchInventoryItemResponse[] {
  return DEMO_PRODUCT_SEEDS.map((p) => {
    const bp = p.branchPrices[branchId] ?? { price: "450000.00", availableStock: 0, reservedStock: 0 };
    return {
      branchId,
      productId: p.productId,
      sku: p.sku,
      productName: p.name,
      availableStock: bp.availableStock,
      reservedStock: bp.reservedStock,
      updatedAt: "2026-11-24T09:15:00Z",
    };
  });
}

export const DEMO_MOVEMENTS: InventoryMovementResponse[] = [
  {
    id: "dddddddd-0000-0000-0000-000000000001",
    branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    productId: "550e8400-e29b-41d4-a716-446655440010",
    reasonCode: "GOODS_RECEIPT",
    quantityDelta: 15,
    availableAfter: 15,
    reservedAfter: 0,
    sourceDocumentType: "GOODS_RECEIPT",
    sourceDocumentId: "eeeeeeee-0000-0000-0000-000000000001",
    actorId: "99999999-0000-0000-0000-000000000002",
    actorType: "STAFF",
    note: "Morning arrival from Da Lat Highland Farm (GR-1001)",
    createdAt: "2026-11-24T07:15:00Z",
  },
  {
    id: "dddddddd-0000-0000-0000-000000000002",
    branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    productId: "550e8400-e29b-41d4-a716-446655440010",
    reasonCode: "ORDER_RESERVED",
    quantityDelta: -2,
    availableAfter: 13,
    reservedAfter: 2,
    sourceDocumentType: "ORDER",
    sourceDocumentId: "7f9c2d10-3a4b-4c5d-8e6f-112233445566",
    actorId: "11111111-2222-3333-4444-555555555555",
    actorType: "CUSTOMER",
    note: "Reserved for order ORD-20261124-0001",
    createdAt: "2026-11-24T08:30:00Z",
  },
  {
    id: "dddddddd-0000-0000-0000-000000000003",
    branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    productId: "550e8400-e29b-41d4-a716-446655440010",
    reasonCode: "SPOILAGE",
    quantityDelta: -1,
    availableAfter: 12,
    reservedAfter: 2,
    sourceDocumentType: "STOCK_ADJUSTMENT",
    sourceDocumentId: "eeeeeeee-0000-0000-0000-000000000003",
    actorId: "99999999-0000-0000-0000-000000000002",
    actorType: "STAFF",
    note: "Bruised outer petals removed during morning inspection",
    createdAt: "2026-11-24T08:50:00Z",
  },
];

export const DEMO_STOCK_TRANSFERS: StockTransferResponse[] = [
  {
    id: "ffffffff-0000-0000-0000-000000000001",
    transferNumber: "TRF-1009",
    sourceBranchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002",
    targetBranchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    status: "IN_TRANSIT",
    lines: [
      {
        productId: "550e8400-e29b-41d4-a716-446655440012",
        requestedQuantity: 4,
        dispatchedQuantity: 4,
      },
    ],
    createdAt: "2026-11-24T08:15:00Z",
  },
];

export const DEMO_REVENUE_REPORT: RevenueReportResponse = {
  from: "2026-11-01T00:00:00Z",
  to: "2026-11-24T23:59:59Z",
  currencyCode: "VND",
  totalChainRevenue: "48650000.00",
  totalChainOrders: 52,
  branches: [
    {
      branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
      branchName: "District 1 Flagship Atelier",
      completedOrdersCount: 22,
      deliveryOrdersCount: 15,
      pickupOrdersCount: 7,
      grossRevenue: "21400000.00",
    },
    {
      branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002",
      branchName: "Binh Thanh Botanical Garden Shop",
      completedOrdersCount: 16,
      deliveryOrdersCount: 10,
      pickupOrdersCount: 6,
      grossRevenue: "14850000.00",
    },
    {
      branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0003",
      branchName: "Thao Dien River Conservatory",
      completedOrdersCount: 14,
      deliveryOrdersCount: 9,
      pickupOrdersCount: 5,
      grossRevenue: "12400000.00",
    },
  ],
};

export const DEMO_AUDIT_LOGS: AuditLogResponse[] = [
  {
    id: "aaaa0000-0000-0000-0000-000000000001",
    category: "PRICE_CHANGE",
    action: "BRANCH_PRICE_UPSERTED",
    branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    targetEntityType: "BRANCH_PRODUCT_PRICE",
    targetEntityId: "550e8400-e29b-41d4-a716-446655440010",
    actorId: "99999999-0000-0000-0000-000000000002",
    actorType: "STAFF",
    oldValues: { unitPrice: "430000.00", isSellable: true },
    newValues: { unitPrice: "450000.00", isSellable: true },
    createdAt: "2026-11-24T07:45:00Z",
  },
  {
    id: "aaaa0000-0000-0000-0000-000000000002",
    category: "ORDER_STATUS",
    action: "ORDER_PAID_WEBHOOK",
    branchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001",
    targetEntityType: "ORDER",
    targetEntityId: "7f9c2d10-3a4b-4c5d-8e6f-112233445566",
    actorType: "WEBHOOK",
    oldValues: { status: "PENDING_PAYMENT", paymentStatus: "UNPAID" },
    newValues: { status: "CONFIRMED", paymentStatus: "PAID" },
    createdAt: "2026-11-24T08:31:00Z",
  },
];
