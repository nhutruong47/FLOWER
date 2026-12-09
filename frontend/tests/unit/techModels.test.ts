import { describe, expect, it } from "vitest";
import {
  DEFAULT_RADAR_BRANCHES,
  evaluateBranchRouting,
  generateCardWish,
  haversineKm,
  scoreBouquetsForProfile,
  simulateFreshnessCurve,
} from "../../storefront/src/tech/techModels";

describe("FlowerChain Atelier Tech Models", () => {
  it("scores bouquets using the multi-axis AI Sommelier model", () => {
    const recs = scoreBouquetsForProfile({
      occasion: "GRAND_OPENING",
      tone: "SUNLIT",
      format: "STAND",
      budgetVnd: 700_000,
    });
    expect(recs.length).toBeGreaterThan(3);
    expect(recs[0].item.sku).toBe("FC-BASKET-SUN");
    expect(recs[0].matchScore).toBeGreaterThanOrEqual(85);
    expect(generateCardWish("GRAND_OPENING", recs[0].item.name)).toContain("khai trương");
  });

  it("computes Haversine distance and routes to the nearest branch", () => {
    expect(haversineKm(10.7744, 106.7037, 10.7744, 106.7037)).toBe(0);
    const routes = evaluateBranchRouting(10.7296, 106.7192, DEFAULT_RADAR_BRANCHES);
    expect(routes[0].branch.id).toBe("br-q7");
    expect(routes[0].withinRadius).toBe(true);
    expect(routes[0].distanceKm).toBeLessThan(1.5);
  });

  it("simulates botanical freshness decay curve responding to temperature and sunlight", () => {
    const cool = simulateFreshnessCurve({
      roomTempC: 19,
      waterChangeDays: 1,
      directSunlight: false,
      floralNutrients: true,
    });
    const hot = simulateFreshnessCurve({
      roomTempC: 32,
      waterChangeDays: 4,
      directSunlight: true,
      floralNutrients: false,
    });
    expect(cool.expectedDays).toBeGreaterThan(hot.expectedDays);
    expect(cool.grade).toBe("TỐI ƯU");
    expect(cool.points).toHaveLength(11);
    expect(cool.points[0].vitalityPct).toBe(100);
  });
});
