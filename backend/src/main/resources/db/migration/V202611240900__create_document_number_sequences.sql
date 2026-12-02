-- Preserve the legacy numeric suffixes and advance beyond numbers already in use.
CREATE SEQUENCE order_number_seq AS bigint START WITH 2001;
CREATE SEQUENCE inventory_document_number_seq AS bigint START WITH 1001;

SELECT setval('order_number_seq', GREATEST(2000, COALESCE(MAX(
    substring(order_number FROM '^ORD-([0-9]+)$')::bigint
), 0))) FROM orders;

SELECT setval('inventory_document_number_seq', GREATEST(1000, COALESCE(MAX(document_suffix), 0)))
FROM (
    SELECT substring(receipt_number FROM '^GR-([0-9]+)$')::bigint AS document_suffix FROM goods_receipts
    UNION ALL
    SELECT substring(transfer_number FROM '^TRF-([0-9]+)$')::bigint AS document_suffix FROM stock_transfers
) AS existing_documents;
