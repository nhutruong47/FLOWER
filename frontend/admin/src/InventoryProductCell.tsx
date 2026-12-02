import "./inventory-workspace.css";

export function InventoryProductCell({
  name,
  sku,
  imageUrl,
}: {
  name: string;
  sku: string;
  imageUrl?: string;
}) {
  return (
    <div className="admin-inventory-product">
      {imageUrl && <img src={imageUrl} width={44} height={44} alt="" loading="lazy" decoding="async" />}
      <div>
        <strong>{name}</strong>
        <span>{sku}</span>
      </div>
    </div>
  );
}
