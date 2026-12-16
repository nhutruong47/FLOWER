import { useEffect, useMemo, useRef, useState } from "react";
import { formatVnd } from "@flowerchain/shared";
import { SOMMELIER_CATALOG } from "./tech/techModels";
import "./spotlight-palette.css";

interface SpotlightEntry {
  id: string;
  group: "Mẫu hoa tuyển chọn" | "Trải nghiệm & Công nghệ" | "Điều hướng nhanh";
  title: string;
  subtitle: string;
  keywords: string;
  onSelect: () => void;
}

interface SpotlightPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenProduct: (sku: string) => void;
  onNavigate: (path: string) => void;
  onInspect3D: (sku: string) => void;
}

export function SpotlightPalette({
  open,
  onClose,
  onOpenProduct,
  onNavigate,
  onInspect3D,
}: SpotlightPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const entries: SpotlightEntry[] = useMemo(() => {
    const products: SpotlightEntry[] = SOMMELIER_CATALOG.map((item) => ({
      id: `sku-${item.sku}`,
      group: "Mẫu hoa tuyển chọn",
      title: item.name,
      subtitle: `${item.sku} · ${formatVnd(item.priceVnd)}`,
      keywords: `${item.name} ${item.sku} ${item.signatureNote}`.toLowerCase(),
      onSelect: () => {
        onOpenProduct(item.sku);
        onClose();
      },
    }));

    const experiences: SpotlightEntry[] = [
      {
        id: "exp-3d-bespoke",
        group: "Trải nghiệm & Công nghệ",
        title: "Tự phối bó hoa 3D (Bespoke Studio)",
        subtitle: "Chọn số cành, giấy linen 140gsm và ruy băng trực tiếp trên mô hình 3D",
        keywords: "3d bespoke tu phoi tach lop cad xray",
        onSelect: () => {
          onInspect3D("FC-ROSE-RED-12");
          onNavigate("/");
          onClose();
          window.setTimeout(() => document.getElementById("shop-teardown-title")?.scrollIntoView({ behavior: "smooth" }), 120);
        },
      },
      {
        id: "exp-sommelier",
        group: "Trải nghiệm & Công nghệ",
        title: "AI Floral Sommelier · Gợi ý hoa theo dịp & ngân sách",
        subtitle: "Chấm điểm 4 trục và tạo lời chúc thiệp cá nhân hóa",
        keywords: "ai sommelier goi y dip tang ngan sach thiep",
        onSelect: () => {
          onNavigate("/");
          onClose();
          window.setTimeout(() => document.getElementById("tech-lab-title")?.scrollIntoView({ behavior: "smooth" }), 120);
        },
      },
    ];

    const nav: SpotlightEntry[] = [
      {
        id: "nav-catalog",
        group: "Điều hướng nhanh",
        title: "Danh mục hoa theo chi nhánh",
        subtitle: "Xem toàn bộ mẫu hoa và tồn kho thực tế",
        keywords: "danh muc catalog hoa tuoi",
        onSelect: () => {
          onNavigate("/bouquets");
          onClose();
        },
      },
      {
        id: "nav-order",
        group: "Điều hướng nhanh",
        title: "Đặt giao hoa tận nơi",
        subtitle: "Tự động định vị tọa độ và chọn chi nhánh gần nhất",
        keywords: "dat giao hoa checkout dat hang",
        onSelect: () => {
          onNavigate("/order-delivery");
          onClose();
        },
      },
      {
        id: "nav-saved",
        group: "Điều hướng nhanh",
        title: "Mẫu hoa đã lưu yêu thích",
        subtitle: "Danh sách sản phẩm bạn đã đánh dấu",
        keywords: "yeu thich wishlist da luu",
        onSelect: () => {
          onNavigate("/saved");
          onClose();
        },
      },
    ];

    return [...products, ...experiences, ...nav];
  }, [onClose, onInspect3D, onNavigate, onOpenProduct]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => e.title.toLowerCase().includes(q) || e.keywords.includes(q));
  }, [entries, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        onClose();
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (ev.key === "Enter" && filtered[activeIndex]) {
        ev.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="spotlight-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh FlowerChain"
      data-testid="spotlight-palette"
      onClick={onClose}
    >
      <div className="spotlight-panel" onClick={(e) => e.stopPropagation()}>
        <div className="spotlight-input-row">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Tìm mẫu hoa, mã SKU, 3D Bespoke hoặc đặt giao hoa"
            aria-label="Tìm kiếm nhanh"
            className="spotlight-input"
          />
          <kbd className="spotlight-kbd">Esc</kbd>
        </div>

        <div className="spotlight-list" role="listbox">
          {filtered.length === 0 ? (
            <p className="spotlight-empty">Không tìm thấy kết quả phù hợp với “{query}”.</p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className={`spotlight-item ${idx === activeIndex ? "spotlight-item--active" : ""}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={item.onSelect}
              >
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </div>
                <small>{item.group}</small>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
