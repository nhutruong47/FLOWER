import { useMemo, useState, type MouseEvent } from "react";
import { formatVnd, type PublicBranchResponse } from "@flowerchain/shared";
import {
  DEFAULT_RADAR_BRANCHES,
  evaluateBranchRouting,
  generateCardWish,
  HCMC_DISTRICT_PRESETS,
  scoreBouquetsForProfile,
  simulateFreshnessCurve,
  type RadarBranchNode,
  type SommelierFormat,
  type SommelierOccasion,
  type SommelierTone,
} from "./techModels";
import "./atelier-tech-lab.css";

export type TechHubTab = "sommelier" | "routing" | "freshness";

interface AtelierTechHubProps {
  branches?: readonly PublicBranchResponse[];
  onInspect3D?: (sku: string) => void;
  onOpenProduct?: (sku: string) => void;
  onOrderDelivery?: () => void;
}

const OCCASION_OPTIONS: ReadonlyArray<{ id: SommelierOccasion; label: string }> = [
  { id: "BIRTHDAY", label: "Sinh nhật" },
  { id: "ROMANCE", label: "Tình yêu / Cầu hôn" },
  { id: "ANNIVERSARY", label: "Kỷ niệm" },
  { id: "GRAND_OPENING", label: "Khai trương" },
  { id: "GRATITUDE", label: "Cảm ơn / Tri ân" },
];

const TONE_OPTIONS: ReadonlyArray<{ id: SommelierTone; label: string; swatch: string }> = [
  { id: "CRIMSON", label: "Đỏ quyến rũ", swatch: "#8e2438" },
  { id: "PASTEL", label: "Pastel tinh tế", swatch: "#d98a9a" },
  { id: "SERENE", label: "Xanh / Tím thanh lịch", swatch: "#5a7ea8" },
  { id: "SUNLIT", label: "Vàng rực rỡ", swatch: "#d99a26" },
];

const FORMAT_OPTIONS: ReadonlyArray<{ id: SommelierFormat; label: string }> = [
  { id: "BOUQUET", label: "Bó hoa thủ công" },
  { id: "BOX", label: "Hộp hoa Couture" },
  { id: "STAND", label: "Giỏ / Chậu sang trọng" },
];

function projectToRadar(lat: number, lng: number, bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) {
  const x = 44 + ((lng - bounds.minLng) / Math.max(0.001, bounds.maxLng - bounds.minLng)) * 412;
  const y = 266 - ((lat - bounds.minLat) / Math.max(0.001, bounds.maxLat - bounds.minLat)) * 222;
  return { x: Math.max(24, Math.min(476, x)), y: Math.max(24, Math.min(276, y)) };
}

export function AtelierTechHub({ branches, onInspect3D, onOpenProduct, onOrderDelivery }: AtelierTechHubProps) {
  const [activeTab, setActiveTab] = useState<TechHubTab>("sommelier");

  // 1. AI Sommelier state
  const [occasion, setOccasion] = useState<SommelierOccasion>("BIRTHDAY");
  const [tone, setTone] = useState<SommelierTone>("PASTEL");
  const [format, setFormat] = useState<SommelierFormat>("BOX");
  const [budgetVnd, setBudgetVnd] = useState(900_000);
  const [copiedWish, setCopiedWish] = useState(false);

  const recommendations = useMemo(
    () => scoreBouquetsForProfile({ occasion, tone, format, budgetVnd }),
    [occasion, tone, format, budgetVnd],
  );
  const topRec = recommendations[0];
  const cardWish = useMemo(() => generateCardWish(occasion, topRec.item.name), [occasion, topRec.item.name]);

  // 2. Geo-Spatial Branch Routing state
  const radarBranches: readonly RadarBranchNode[] = useMemo(() => {
    if (branches && branches.length > 0) {
      return branches.map((b) => ({
        id: b.id,
        name: b.name,
        district: b.district,
        latitude: b.latitude,
        longitude: b.longitude,
        maxDeliveryRadiusKm: ("maxDeliveryRadiusKm" in b && typeof (b as { maxDeliveryRadiusKm?: number }).maxDeliveryRadiusKm === "number")
          ? (b as { maxDeliveryRadiusKm: number }).maxDeliveryRadiusKm
          : 8,
      }));
    }
    return DEFAULT_RADAR_BRANCHES;
  }, [branches]);

  const [pinLat, setPinLat] = useState(HCMC_DISTRICT_PRESETS[0].latitude);
  const [pinLng, setPinLng] = useState(HCMC_DISTRICT_PRESETS[0].longitude);
  const [pinLabel, setPinLabel] = useState(HCMC_DISTRICT_PRESETS[0].label);

  const radarBounds = useMemo(() => {
    const lats = [...radarBranches.map((b) => b.latitude), ...HCMC_DISTRICT_PRESETS.map((p) => p.latitude), pinLat];
    const lngs = [...radarBranches.map((b) => b.longitude), ...HCMC_DISTRICT_PRESETS.map((p) => p.longitude), pinLng];
    const padLat = 0.018;
    const padLng = 0.018;
    return {
      minLat: Math.min(...lats) - padLat,
      maxLat: Math.max(...lats) + padLat,
      minLng: Math.min(...lngs) - padLng,
      maxLng: Math.max(...lngs) + padLng,
    };
  }, [radarBranches, pinLat, pinLng]);

  const routeEvaluations = useMemo(
    () => evaluateBranchRouting(pinLat, pinLng, radarBranches),
    [pinLat, pinLng, radarBranches],
  );
  const bestRoute = routeEvaluations.find((r) => r.withinRadius) ?? routeEvaluations[0];

  function handleRadarClick(ev: MouseEvent<SVGSVGElement>) {
    const rect = ev.currentTarget.getBoundingClientRect();
    const svgX = ((ev.clientX - rect.left) / rect.width) * 500;
    const svgY = ((ev.clientY - rect.top) / rect.height) * 300;
    const normX = Math.max(0, Math.min(1, (svgX - 44) / 412));
    const normY = Math.max(0, Math.min(1, (266 - svgY) / 222));
    const newLng = Number((radarBounds.minLng + normX * (radarBounds.maxLng - radarBounds.minLng)).toFixed(4));
    const newLat = Number((radarBounds.minLat + normY * (radarBounds.maxLat - radarBounds.minLat)).toFixed(4));
    setPinLat(newLat);
    setPinLng(newLng);
    setPinLabel(`Điểm chọn tùy chỉnh (${newLat}, ${newLng})`);
  }

  // 3. Botanical Freshness Model state
  const [roomTempC, setRoomTempC] = useState(23);
  const [waterChangeDays, setWaterChangeDays] = useState(2);
  const [directSunlight, setDirectSunlight] = useState(false);
  const [floralNutrients, setFloralNutrients] = useState(true);

  const freshnessSim = useMemo(
    () => simulateFreshnessCurve({ roomTempC, waterChangeDays, directSunlight, floralNutrients }),
    [roomTempC, waterChangeDays, directSunlight, floralNutrients],
  );

  const curvePath = useMemo(() => {
    return freshnessSim.points
      .map((pt, i) => {
        const x = 44 + (pt.day / 10) * 424;
        const y = 216 - (pt.vitalityPct / 100) * 180;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [freshnessSim]);

  const areaPath = `${curvePath} L468,216 L44,216 Z`;

  return (
    <section className="tech-lab-section" aria-labelledby="tech-lab-title" data-testid="atelier-tech-hub">
      <div className="shop-wrap">
        <div className="tech-lab-header">
          <div>
            <span className="tech-lab-kicker">
              <i className="tech-lab-dot" aria-hidden="true" />
              FLOWERCHAIN INTELLIGENCE LAB · 4 MÔ HÌNH CÔNG NGHỆ THỰC THỜI
            </span>
            <h2 id="tech-lab-title">
              Trải nghiệm hoa tươi bằng <em>mô hình thông minh</em>
            </h2>
            <p className="tech-lab-subtitle">
              Kết hợp mô hình gợi ý đa trục AI Sommelier, thuật toán định tuyến chi nhánh Haversine và mô phỏng độ tươi sinh học Arrhenius ngay trên trình duyệt.
            </p>
          </div>

          <div className="tech-lab-tabs" role="tablist" aria-label="Chọn mô hình công nghệ FlowerChain">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "sommelier"}
              className="tech-lab-tab"
              onClick={() => setActiveTab("sommelier")}
            >
              <span className="tech-tab-index">01</span>
              <span>AI Sommelier</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "routing"}
              className="tech-lab-tab"
              onClick={() => setActiveTab("routing")}
            >
              <span className="tech-tab-index">02</span>
              <span>Radar Định tuyến</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "freshness"}
              className="tech-lab-tab"
              onClick={() => setActiveTab("freshness")}
            >
              <span className="tech-tab-index">03</span>
              <span>Mô phỏng Độ tươi</span>
            </button>
          </div>
        </div>

        {/* PANEL 1: AI FLORAL SOMMELIER */}
        {activeTab === "sommelier" && (
          <div className="tech-panel tech-grid-2" role="tabpanel" data-testid="tech-panel-sommelier">
            <div className="tech-card tech-controls-card">
              <div className="tech-card-head">
                <h3>Tham số đầu vào cho mô hình</h3>
                <span className="tech-mono-badge">COSINE · 4-AXIS VECTOR</span>
              </div>

              <div className="tech-field">
                <span className="tech-label">Dịp tặng hoa</span>
                <div className="tech-chip-row" role="group" aria-label="Chọn dịp tặng hoa">
                  {OCCASION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="tech-chip"
                      aria-pressed={occasion === opt.id}
                      onClick={() => setOccasion(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tech-field">
                <span className="tech-label">Tông sắc & Cảm xúc</span>
                <div className="tech-chip-row" role="group" aria-label="Chọn tông màu">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="tech-chip"
                      aria-pressed={tone === opt.id}
                      onClick={() => setTone(opt.id)}
                    >
                      <span className="tech-swatch" style={{ backgroundColor: opt.swatch }} aria-hidden="true" />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tech-field">
                <span className="tech-label">Kiểu dáng thiết kế</span>
                <div className="tech-chip-row" role="group" aria-label="Chọn kiểu dáng">
                  {FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="tech-chip"
                      aria-pressed={format === opt.id}
                      onClick={() => setFormat(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tech-field">
                <div className="tech-slider-head">
                  <label className="tech-label" htmlFor="sommelier-budget-slider">
                    Ngân sách mục tiêu
                  </label>
                  <strong className="tech-mono-val">{formatVnd(budgetVnd)}</strong>
                </div>
                <input
                  id="sommelier-budget-slider"
                  type="range"
                  min={350_000}
                  max={2_000_000}
                  step={50_000}
                  value={budgetVnd}
                  onChange={(e) => setBudgetVnd(Number(e.target.value))}
                  className="tech-range"
                />
              </div>

              <div className="tech-wish-box">
                <div className="tech-wish-head">
                  <span>Gợi ý lời chúc thiệp cá nhân hóa</span>
                  <button
                    type="button"
                    className="tech-inline-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(cardWish).catch(() => {});
                      setCopiedWish(true);
                      window.setTimeout(() => setCopiedWish(false), 1800);
                    }}
                  >
                    {copiedWish ? "Đã sao chép ✓" : "Sao chép lời chúc"}
                  </button>
                </div>
                <p>“{cardWish}”</p>
              </div>
            </div>

            <div className="tech-card tech-result-card">
              <div className="tech-card-head">
                <h3>Đề xuất tối ưu nhất</h3>
                <span className="tech-score-pill" data-testid="sommelier-match-score">
                  {topRec.matchScore}% phù hợp
                </span>
              </div>

              <div className="tech-top-pick">
                <img src={topRec.item.imageUrl} alt={topRec.item.name} className="tech-top-img" />
                <div className="tech-top-meta">
                  <span className="tech-sku">{topRec.item.sku}</span>
                  <h4>{topRec.item.name}</h4>
                  <div className="tech-price">{formatVnd(topRec.item.priceVnd)}</div>
                  <p>{topRec.reason}</p>
                  <div className="tech-action-row">
                    {onInspect3D && (
                      <button
                        type="button"
                        className="fc-btn fc-btn-secondary"
                        onClick={() => {
                          onInspect3D(topRec.item.sku);
                          document.getElementById("shop-teardown-title")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        Soi 3D tách lớp
                      </button>
                    )}
                    {onOpenProduct && (
                      <button
                        type="button"
                        className="fc-btn fc-btn-primary"
                        onClick={() => onOpenProduct(topRec.item.sku)}
                      >
                        Xem chi tiết →
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="tech-axes-grid" aria-label="Phân tích điểm tương thích 4 trục">
                {[
                  ["Thẩm mỹ & Sắc hoa", topRec.axes.aesthetic],
                  ["Ý nghĩa dịp tặng", topRec.axes.occasionFit],
                  ["Tối ưu ngân sách", topRec.axes.budgetFit],
                  ["Độ bền tươi sinh học", topRec.axes.freshness],
                ].map(([label, score]) => (
                  <div key={String(label)} className="tech-axis-row">
                    <div className="tech-axis-meta">
                      <span>{label}</span>
                      <strong>{score}%</strong>
                    </div>
                    <div className="tech-axis-bar">
                      <div className="tech-axis-fill" style={{ width: `${score}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="tech-alt-list">
                <span className="tech-label">Phương án thay thế xếp hạng #2 & #3</span>
                <div className="tech-alt-grid">
                  {recommendations.slice(1, 3).map((rec) => (
                    <button
                      key={rec.item.sku}
                      type="button"
                      className="tech-alt-card"
                      onClick={() => onOpenProduct?.(rec.item.sku)}
                    >
                      <img src={rec.item.imageUrl} alt={rec.item.name} />
                      <div>
                        <strong>{rec.item.name}</strong>
                        <span>{formatVnd(rec.item.priceVnd)} · {rec.matchScore}%</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PANEL 2: GEO-SPATIAL BRANCH ROUTING RADAR */}
        {activeTab === "routing" && (
          <div className="tech-panel tech-grid-2" role="tabpanel" data-testid="tech-panel-routing">
            <div className="tech-card tech-radar-stage">
              <div className="tech-card-head">
                <h3>Bản đồ Radar Điều phối Chi nhánh</h3>
                <span className="tech-mono-badge">HAVERSINE · REAL-TIME</span>
              </div>
              <p className="tech-hint">
                Nhấn trực tiếp lên bất kỳ vị trí nào trên bản đồ hoặc chọn khu vực bên dưới để mô phỏng thuật toán chọn chi nhánh gần nhất.
              </p>

              <svg
                viewBox="0 0 500 300"
                className="tech-radar-svg"
                role="img"
                aria-label="Bản đồ radar khoảng cách chi nhánh FlowerChain"
                onClick={handleRadarClick}
              >
                <defs>
                  <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#682735" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#682735" stopOpacity="0.02" />
                  </radialGradient>
                </defs>
                {/* Technical coordinate grid */}
                {[60, 120, 180, 240].map((y) => (
                  <line key={`hy-${y}`} x1="0" y1={y} x2="500" y2={y} className="radar-grid-line" />
                ))}
                {[100, 200, 300, 400].map((x) => (
                  <line key={`vx-${x}`} x1={x} y1="0" x2={x} y2="300" className="radar-grid-line" />
                ))}

                {/* Branch nodes & coverage rings */}
                {routeEvaluations.map((ev) => {
                  const pt = projectToRadar(ev.branch.latitude, ev.branch.longitude, radarBounds);
                  const isBest = bestRoute && ev.branch.id === bestRoute.branch.id;
                  return (
                    <g key={ev.branch.id}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isBest ? 62 : 42}
                        fill={isBest ? "url(#radarGlow)" : "none"}
                        className={isBest ? "radar-ring radar-ring--active" : "radar-ring"}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isBest ? 6.5 : 4.5}
                        className={isBest ? "radar-node radar-node--active" : "radar-node"}
                      />
                      <text x={pt.x + 10} y={pt.y + 4} className="radar-label">
                        {ev.branch.district}
                      </text>
                    </g>
                  );
                })}

                {/* Dispatch arc from optimal branch to target pin */}
                {bestRoute && (() => {
                  const bPt = projectToRadar(bestRoute.branch.latitude, bestRoute.branch.longitude, radarBounds);
                  const tPt = projectToRadar(pinLat, pinLng, radarBounds);
                  const midX = (bPt.x + tPt.x) / 2;
                  const midY = Math.min(bPt.y, tPt.y) - 24;
                  return (
                    <>
                      <path
                        d={`M ${bPt.x} ${bPt.y} Q ${midX} ${midY} ${tPt.x} ${tPt.y}`}
                        className="radar-arc"
                      />
                      <circle cx={tPt.x} cy={tPt.y} r="12" className="radar-pin-pulse" />
                      <circle cx={tPt.x} cy={tPt.y} r="5.5" className="radar-pin" />
                    </>
                  );
                })()}
              </svg>

              <div className="tech-chip-row" role="group" aria-label="Chọn khu vực giao hàng mẫu">
                {HCMC_DISTRICT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="tech-chip"
                    aria-pressed={pinLabel === preset.label}
                    onClick={() => {
                      setPinLat(preset.latitude);
                      setPinLng(preset.longitude);
                      setPinLabel(preset.label);
                    }}
                  >
                    {preset.label.split(" (")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="tech-card tech-result-card">
              <div className="tech-card-head">
                <h3>Kết quả định tuyến tối ưu</h3>
                <span className="tech-score-pill">
                  {bestRoute?.withinRadius ? "Trong vùng giao nhanh" : "Ngoài bán kính chuẩn"}
                </span>
              </div>

              <div className="tech-pin-banner">
                <span>Điểm nhận hoa:</span>
                <strong>{pinLabel}</strong>
              </div>

              {bestRoute && (
                <div className="tech-kpi-grid">
                  <div className="tech-kpi">
                    <span>Chi nhánh điều phối</span>
                    <strong>{bestRoute.branch.name}</strong>
                  </div>
                  <div className="tech-kpi">
                    <span>Khoảng cách Haversine</span>
                    <strong>{bestRoute.distanceKm} km</strong>
                  </div>
                  <div className="tech-kpi">
                    <span>Thời gian giao dự kiến</span>
                    <strong>~{bestRoute.estimatedMinutes} phút</strong>
                  </div>
                  <div className="tech-kpi">
                    <span>Chỉ số bảo toàn độ tươi</span>
                    <strong>{bestRoute.coldChainScore}/100</strong>
                  </div>
                </div>
              )}

              <div className="tech-route-table">
                {routeEvaluations.map((ev, idx) => (
                  <div
                    key={ev.branch.id}
                    className={`tech-route-row ${idx === 0 ? "tech-route-row--best" : ""}`}
                  >
                    <div>
                      <strong>{ev.branch.name}</strong>
                      <small>Bán kính phục vụ tối đa {ev.branch.maxDeliveryRadiusKm} km</small>
                    </div>
                    <div className="tech-route-metrics">
                      <span>{ev.distanceKm} km</span>
                      <small>{ev.withinRadius ? `~${formatVnd(ev.estimatedFeeVnd)}` : "Vượt vùng"}</small>
                    </div>
                  </div>
                ))}
              </div>

              {onOrderDelivery && (
                <button type="button" className="fc-btn fc-btn-primary" onClick={onOrderDelivery}>
                  Đặt giao hoa từ {bestRoute?.branch.district ?? "chi nhánh gần nhất"} →
                </button>
              )}
            </div>
          </div>
        )}

        {/* PANEL 3: BOTANICAL FRESHNESS SIMULATOR */}
        {activeTab === "freshness" && (
          <div className="tech-panel tech-grid-2" role="tabpanel" data-testid="tech-panel-freshness">
            <div className="tech-card tech-controls-card">
              <div className="tech-card-head">
                <h3>Thông số môi trường bảo quản</h3>
                <span className="tech-mono-badge">ARRHENIUS DECAY MODEL</span>
              </div>

              <div className="tech-field">
                <div className="tech-slider-head">
                  <label className="tech-label" htmlFor="freshness-temp-slider">
                    Nhiệt độ phòng
                  </label>
                  <strong className="tech-mono-val">{roomTempC}°C</strong>
                </div>
                <input
                  id="freshness-temp-slider"
                  type="range"
                  min={16}
                  max={34}
                  step={1}
                  value={roomTempC}
                  onChange={(e) => setRoomTempC(Number(e.target.value))}
                  className="tech-range"
                />
              </div>

              <div className="tech-field">
                <div className="tech-slider-head">
                  <label className="tech-label" htmlFor="freshness-water-slider">
                    Chu kỳ thay nước sạch
                  </label>
                  <strong className="tech-mono-val">Mỗi {waterChangeDays} ngày</strong>
                </div>
                <input
                  id="freshness-water-slider"
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={waterChangeDays}
                  onChange={(e) => setWaterChangeDays(Number(e.target.value))}
                  className="tech-range"
                />
              </div>

              <div className="tech-toggle-row">
                <button
                  type="button"
                  className="tech-chip"
                  aria-pressed={!directSunlight}
                  onClick={() => setDirectSunlight((v) => !v)}
                >
                  {directSunlight ? "Đang đặt gần nắng trực tiếp" : "Tránh nắng gắt ✓"}
                </button>
                <button
                  type="button"
                  className="tech-chip"
                  aria-pressed={floralNutrients}
                  onClick={() => setFloralNutrients((v) => !v)}
                >
                  {floralNutrients ? "Có gói dưỡng hoa Atelier ✓" : "Không dùng dưỡng hoa"}
                </button>
              </div>

              <div className="tech-wish-box">
                <div className="tech-wish-head">
                  <span>Khuyến nghị từ nghệ nhân cắm hoa</span>
                  <span className="tech-mono-badge">{freshnessSim.grade}</span>
                </div>
                <p>{freshnessSim.tip}</p>
              </div>
            </div>

            <div className="tech-card tech-result-card">
              <div className="tech-card-head">
                <h3>Đường cong dự báo độ tươi (Ngày 0 → 10)</h3>
                <span className="tech-score-pill" data-testid="freshness-expected-days">
                  {freshnessSim.expectedDays} ngày rực rỡ
                </span>
              </div>

              <svg viewBox="0 0 500 250" className="tech-curve-svg" role="img" aria-label="Biểu đồ đường cong độ tươi của hoa theo ngày">
                <defs>
                  <linearGradient id="freshFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#682735" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#682735" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal vitality grid */}
                {[25, 55, 75, 100].map((pct) => {
                  const y = 216 - (pct / 100) * 180;
                  return (
                    <g key={pct}>
                      <line
                        x1="44"
                        y1={y}
                        x2="468"
                        y2={y}
                        className={pct === 55 ? "curve-threshold" : "curve-grid"}
                      />
                      <text x="10" y={y + 4} className="curve-axis-text">
                        {pct}%
                      </text>
                    </g>
                  );
                })}

                {/* Area & vitality curve */}
                <path d={areaPath} fill="url(#freshFill)" />
                <path d={curvePath} className="curve-line" />

                {/* Data points */}
                {freshnessSim.points.map((pt) => {
                  const x = 44 + (pt.day / 10) * 424;
                  const y = 216 - (pt.vitalityPct / 100) * 180;
                  return (
                    <g key={pt.day}>
                      <circle cx={x} cy={y} r="3.6" className="curve-dot" />
                      <text x={x} y="236" textAnchor="middle" className="curve-axis-text">
                        N{pt.day}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <p className="tech-hint">
                Đường đứt nét tại mức <strong>55%</strong> biểu thị ngưỡng thẩm mỹ trưng bày tối ưu của cánh hoa cắt cành.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
