-- FlowerChain SAMPLE DATA for local development only (TASK-024).
--
-- * Loaded by run-local.bat into the local development database (a name ending in "_dev").
-- * It is NOT a Flyway migration and is not packaged in the application jar, so it never reaches a
--   shared, staging or production database.
-- * Every name, address, phone number, price and quantity below is invented sample data. None of it is
--   an approved business rule.
-- * Demo accounts all use the password "FlowerDemo#2026" (bcrypt hash below). They exist only in
--   local development databases.
-- * Safe to run again: existing rows are kept, and stock is only seeded for branch/product pairs that
--   have no inventory row yet. Every seeded stock change gets a goods receipt and an inventory
--   movement, so the audit trail stays complete (REQ-008).

SET client_encoding TO 'UTF8';
BEGIN;

-- Branches (REQ-001). Coordinates are approximate city-centre points used for delivery coverage.
INSERT INTO branches (id, code, name, street_address, district, city, phone, latitude, longitude,
                      max_delivery_radius_km, operating_hours, status)
VALUES
    (md5('fc-seed:branch:HCM-Q1')::uuid, 'HCM-Q1', 'FlowerChain Quận 1', '12 Nguyễn Huệ', 'Quận 1',
     'TP. Hồ Chí Minh', '0900 000 001', 10.774400, 106.703700, 8.00, '07:00-21:00', 'ACTIVE'),
    (md5('fc-seed:branch:HCM-Q3')::uuid, 'HCM-Q3', 'FlowerChain Quận 3', '45 Võ Văn Tần', 'Quận 3',
     'TP. Hồ Chí Minh', '0900 000 002', 10.776900, 106.690000, 8.00, '07:00-21:00', 'ACTIVE'),
    (md5('fc-seed:branch:HCM-TD')::uuid, 'HCM-TD', 'FlowerChain Thủ Đức', '200 Võ Văn Ngân', 'TP. Thủ Đức',
     'TP. Hồ Chí Minh', '0900 000 003', 10.850500, 106.771900, 10.00, '08:00-20:00', 'ACTIVE'),
    (md5('fc-seed:branch:HN-HK')::uuid, 'HN-HK', 'FlowerChain Hoàn Kiếm', '8 Tràng Tiền', 'Hoàn Kiếm',
     'Hà Nội', '0900 000 004', 21.024500, 105.856100, 10.00, '07:30-21:00', 'ACTIVE')
ON CONFLICT DO NOTHING;

-- Staff accounts (password: FlowerDemo#2026).
INSERT INTO staff_users (id, email, password_hash, full_name, phone, status)
VALUES
    (md5('fc-seed:staff:owner')::uuid, 'owner@flowerchain.local', '{bcrypt}$2a$10$.eUXY2EWpXTK1BEtAZKr2eOOEPe5f7s64iXrWJ6r/jLcO4vIDap7.',
     'Chủ chuỗi (mẫu)', '0900 000 100', 'ACTIVE'),
    (md5('fc-seed:staff:quanly.q1')::uuid, 'quanly.q1@flowerchain.local', '{bcrypt}$2a$10$.eUXY2EWpXTK1BEtAZKr2eOOEPe5f7s64iXrWJ6r/jLcO4vIDap7.',
     'Quản lý Quận 1 (mẫu)', '0900 000 101', 'ACTIVE'),
    (md5('fc-seed:staff:quanly.hn')::uuid, 'quanly.hn@flowerchain.local', '{bcrypt}$2a$10$.eUXY2EWpXTK1BEtAZKr2eOOEPe5f7s64iXrWJ6r/jLcO4vIDap7.',
     'Quản lý Hoàn Kiếm (mẫu)', '0900 000 102', 'ACTIVE'),
    (md5('fc-seed:staff:giaohang.q1')::uuid, 'giaohang.q1@flowerchain.local', '{bcrypt}$2a$10$.eUXY2EWpXTK1BEtAZKr2eOOEPe5f7s64iXrWJ6r/jLcO4vIDap7.',
     'Nhân viên giao hàng Quận 1 (mẫu)', '0900 000 103', 'ACTIVE')
ON CONFLICT DO NOTHING;

INSERT INTO staff_user_roles (id, staff_user_id, role_code)
SELECT md5('fc-seed:role:' || r.email || ':' || r.role_code)::uuid, s.id, r.role_code
FROM (VALUES ('owner@flowerchain.local', 'SYSTEM_OWNER'),
             ('quanly.q1@flowerchain.local', 'BRANCH_MANAGER'),
             ('quanly.hn@flowerchain.local', 'BRANCH_MANAGER'),
             ('giaohang.q1@flowerchain.local', 'DELIVERY_STAFF')) AS r(email, role_code)
JOIN staff_users s ON s.email = r.email
ON CONFLICT DO NOTHING;

-- Branch-scoped staff only see their own branch (REQ-011). The owner has global access through the role.
INSERT INTO staff_branch_assignments (id, staff_user_id, branch_id)
SELECT md5('fc-seed:assign:' || a.email || ':' || a.branch_code)::uuid, s.id, b.id
FROM (VALUES ('quanly.q1@flowerchain.local', 'HCM-Q1'),
             ('quanly.hn@flowerchain.local', 'HN-HK'),
             ('giaohang.q1@flowerchain.local', 'HCM-Q1')) AS a(email, branch_code)
JOIN staff_users s ON s.email = a.email
JOIN branches b ON b.code = a.branch_code
ON CONFLICT DO NOTHING;

-- Customer account (password: FlowerDemo#2026) with one saved address near the Quận 1 branch.
INSERT INTO customers (id, email, password_hash, full_name, phone, status)
VALUES (md5('fc-seed:customer:khach')::uuid, 'khach@flowerchain.local', '{bcrypt}$2a$10$.eUXY2EWpXTK1BEtAZKr2eOOEPe5f7s64iXrWJ6r/jLcO4vIDap7.',
        'Khách hàng mẫu', '0900 000 999', 'ACTIVE')
ON CONFLICT DO NOTHING;

INSERT INTO customer_addresses (id, customer_id, label, recipient_name, recipient_phone, street_address,
                                district, city, latitude, longitude, is_default)
SELECT md5('fc-seed:address:khach:home')::uuid, c.id, 'Nhà', 'Khách hàng mẫu', '0900 000 999',
       '30 Lê Lợi', 'Quận 1', 'TP. Hồ Chí Minh', 10.773000, 106.700500, true
FROM customers c
WHERE c.email = 'khach@flowerchain.local'
ON CONFLICT DO NOTHING;

-- Central catalog (REQ-003): 6 categories, 16 products with unique daylight photos.
INSERT INTO product_categories (id, slug, name, description, display_order, status)
VALUES
    (md5('fc-seed:category:hoa-bo')::uuid, 'hoa-bo', 'Hoa bó', 'Bó hoa tươi gói giấy linen thủ công (dữ liệu mẫu).', 1, 'ACTIVE'),
    (md5('fc-seed:category:hoa-gio')::uuid, 'hoa-gio', 'Giỏ hoa', 'Giỏ mây cắm hoa tươi phối lá xanh (dữ liệu mẫu).', 2, 'ACTIVE'),
    (md5('fc-seed:category:hop-hoa')::uuid, 'hop-hoa', 'Hộp hoa cao cấp', 'Hộp hoa quà tặng sang trọng, sẵn sàng trao tay (dữ liệu mẫu).', 3, 'ACTIVE'),
    (md5('fc-seed:category:hoa-chuc-mung')::uuid, 'hoa-chuc-mung', 'Hoa chúc mừng',
     'Kệ hoa khai trương, chúc mừng đối tác (dữ liệu mẫu).', 4, 'ACTIVE'),
    (md5('fc-seed:category:lan-ho-diep')::uuid, 'lan-ho-diep', 'Lan hồ điệp', 'Chậu lan hồ điệp trưng bày bền đẹp (dữ liệu mẫu).', 5, 'ACTIVE'),
    (md5('fc-seed:category:hoa-su-kien')::uuid, 'hoa-su-kien', 'Hoa sinh nhật & Cưới', 'Bó hoa sinh nhật và hoa cưới cầm tay tinh tế (dữ liệu mẫu).', 6, 'ACTIVE')
ON CONFLICT DO NOTHING;

INSERT INTO products (id, category_id, sku, name, description, image_url, unit_label, status)
SELECT md5('fc-seed:product:' || p.sku)::uuid, c.id, p.sku, p.name, p.description, p.image_url, p.unit_label, 'ACTIVE'
FROM (VALUES
        ('FC-ROSE-RED-12', 'hoa-bo', 'Bó hồng đỏ 12 bông', '12 bông hồng đỏ Đà Lạt tuyển chọn, phối lá bạc và giấy gói linen tự nhiên.',
         '/images/sample/crimson-roses.webp', 'BOUQUET'),
        ('FC-ROSE-RED-24', 'hoa-bo', 'Bó hồng đỏ 24 bông cao cấp', '24 bông hồng đỏ thắm, phối lá khuynh diệp và ruy băng lụa đỏ rượu.',
         '/images/sample/red-roses-24.jpg', 'BOUQUET'),
        ('FC-HYD-BLUE', 'hoa-bo', 'Bó cẩm tú cầu xanh', 'Cẩm tú cầu xanh Đà Lạt bông tròn lớn phối hoa baby trắng thanh lịch.',
         '/images/sample/blue-hydrangeas.webp', 'BOUQUET'),
        ('FC-LILY-WHITE', 'hoa-bo', 'Bó ly trắng thơm', '5 cành ly trắng kép nhiều nụ, hương thơm dịu nhẹ, bền hoa 5–7 ngày.',
         '/images/sample/oriental-lilies.webp', 'BOUQUET'),
        ('FC-BASKET-MIX', 'hoa-gio', 'Giỏ hồng và ly trắng', 'Giỏ mây đan thủ công cắm hồng đỏ, ly trắng và lá dương xỉ tươi.',
         '/images/sample/rose-lily-basket.jpg', 'BASKET'),
        ('FC-BASKET-SUN', 'hoa-gio', 'Giỏ hướng dương rạng rỡ', 'Giỏ hướng dương vàng tươi kết hợp cúc họa mi trắng mang năng lượng tích cực.',
         '/images/sample/sunflower-basket.jpg', 'BASKET'),
        ('FC-BASKET-PASTEL', 'hoa-gio', 'Giỏ hoa pastel Đà Lạt', 'Hồng pastel, cát tường kem và phi yến tím cắm giỏ mây phong cách vườn Âu.',
         '/images/sample/pastel-basket.jpg', 'BASKET'),
        ('FC-BOX-PEONY', 'hop-hoa', 'Hộp hoa mẫu đơn hồng', 'Hộp tròn kem sang trọng cắm mẫu đơn hồng phấn và hoa hồng đào nhập khẩu.',
         '/images/sample/peony-box.jpg', 'BOX'),
        ('FC-BOX-TULIP', 'hop-hoa', 'Hộp tulip Hà Lan mix màu', 'Hộp chữ nhật tối giản với 15 cành tulip Hà Lan tông cam san hô, vàng bơ và hồng.',
         '/images/sample/tulip-box.jpg', 'BOX'),
        ('FC-BOX-VELVET', 'hop-hoa', 'Hộp hồng nhung thượng hạng', 'Hộp quà xanh rêu trầm xếp chặt hồng nhung đỏ đậm dành tặng dịp kỷ niệm.',
         '/images/sample/velvet-rose-box.jpg', 'BOX'),
        ('FC-STAND-OPEN', 'hoa-chuc-mung', 'Kệ hoa khai trương đại cát', 'Kệ gỗ hai tầng phối hồng đỏ, đồng tiền san hô và ly trắng chúc mừng khai trương.',
         '/images/sample/grand-opening-stand.jpg', 'STAND'),
        ('FC-STAND-GOLD', 'hoa-chuc-mung', 'Kệ hoa hướng dương tài lộc', 'Kệ hai tầng tông vàng rực rỡ từ hướng dương, lan vũ nữ và lá trầu bà.',
         '/images/sample/golden-stand.jpg', 'STAND'),
        ('FC-ORCHID-3', 'lan-ho-diep', 'Lan hồ điệp trắng 3 cành', 'Chậu sứ trắng men mờ gồm 3 cành lan hồ điệp trắng tinh khôi, bền 4–6 tuần.',
         '/images/sample/white-orchids.webp', 'POT'),
        ('FC-ORCHID-5', 'lan-ho-diep', 'Lan hồ điệp tím vàng 5 cành', 'Chậu sứ lớn gồm 5 cành lan hồ điệp tím cánh bướm và vàng hoàng gia sang trọng.',
         '/images/sample/purple-gold-orchids.jpg', 'POT'),
        ('FC-BIRTHDAY-DAISY', 'hoa-su-kien', 'Bó cúc tana & baby sinh nhật', 'Cúc tana nhỏ xinh kết hợp baby trắng gói giấy xanh xô thơm trẻ trung.',
         '/images/sample/daisy-birthday.jpg', 'BOUQUET'),
        ('FC-WEDDING-CALLA', 'hoa-su-kien', 'Bó hoa cưới rum trắng', '12 cành hoa rum trắng dáng thanh thoát buộc ruy băng lụa ngà cho cô dâu.',
         '/images/sample/wedding-calla.jpg', 'BOUQUET')
     ) AS p(sku, category_slug, name, description, image_url, unit_label)
JOIN product_categories c ON c.slug = p.category_slug
ON CONFLICT (sku) DO UPDATE
SET category_id = EXCLUDED.category_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url,
    unit_label = EXCLUDED.unit_label;

-- Branch prices in VND (REQ-004): each branch has its own prices. Gaps are deliberate:
-- the opening stand is not sold in Hà Nội, and the 5-stem orchid is listed but not sellable in Quận 3.
INSERT INTO branch_product_prices (id, branch_id, product_id, unit_price, currency_code, is_sellable)
SELECT md5('fc-seed:price:' || x.branch_code || ':' || x.sku)::uuid, b.id, p.id, x.unit_price, 'VND', x.sellable
FROM (VALUES
        ('HCM-Q1', 'FC-ROSE-RED-12', 450000.00, true),   ('HCM-Q1', 'FC-ROSE-RED-24', 850000.00, true),
        ('HCM-Q1', 'FC-HYD-BLUE', 550000.00, true),      ('HCM-Q1', 'FC-LILY-WHITE', 420000.00, true),
        ('HCM-Q1', 'FC-BASKET-MIX', 750000.00, true),    ('HCM-Q1', 'FC-BASKET-SUN', 680000.00, true),
        ('HCM-Q1', 'FC-BASKET-PASTEL', 820000.00, true), ('HCM-Q1', 'FC-BOX-PEONY', 1350000.00, true),
        ('HCM-Q1', 'FC-BOX-TULIP', 1150000.00, true),    ('HCM-Q1', 'FC-BOX-VELVET', 980000.00, true),
        ('HCM-Q1', 'FC-STAND-OPEN', 1800000.00, true),   ('HCM-Q1', 'FC-STAND-GOLD', 1950000.00, true),
        ('HCM-Q1', 'FC-ORCHID-3', 1200000.00, true),     ('HCM-Q1', 'FC-ORCHID-5', 1900000.00, true),
        ('HCM-Q1', 'FC-BIRTHDAY-DAISY', 390000.00, true),('HCM-Q1', 'FC-WEDDING-CALLA', 920000.00, true),

        ('HCM-Q3', 'FC-ROSE-RED-12', 440000.00, true),   ('HCM-Q3', 'FC-ROSE-RED-24', 830000.00, true),
        ('HCM-Q3', 'FC-HYD-BLUE', 540000.00, true),      ('HCM-Q3', 'FC-LILY-WHITE', 420000.00, true),
        ('HCM-Q3', 'FC-BASKET-MIX', 740000.00, true),    ('HCM-Q3', 'FC-BASKET-SUN', 660000.00, true),
        ('HCM-Q3', 'FC-BASKET-PASTEL', 800000.00, true), ('HCM-Q3', 'FC-BOX-PEONY', 1320000.00, true),
        ('HCM-Q3', 'FC-BOX-TULIP', 1120000.00, true),    ('HCM-Q3', 'FC-BOX-VELVET', 960000.00, true),
        ('HCM-Q3', 'FC-STAND-OPEN', 1750000.00, true),   ('HCM-Q3', 'FC-STAND-GOLD', 1900000.00, true),
        ('HCM-Q3', 'FC-ORCHID-3', 1150000.00, true),     ('HCM-Q3', 'FC-ORCHID-5', 1850000.00, false),
        ('HCM-Q3', 'FC-BIRTHDAY-DAISY', 380000.00, true),('HCM-Q3', 'FC-WEDDING-CALLA', 900000.00, true),

        ('HCM-TD', 'FC-ROSE-RED-12', 420000.00, true),   ('HCM-TD', 'FC-ROSE-RED-24', 800000.00, true),
        ('HCM-TD', 'FC-HYD-BLUE', 520000.00, true),      ('HCM-TD', 'FC-LILY-WHITE', 400000.00, true),
        ('HCM-TD', 'FC-BASKET-MIX', 700000.00, true),    ('HCM-TD', 'FC-BASKET-SUN', 640000.00, true),
        ('HCM-TD', 'FC-BASKET-PASTEL', 780000.00, true), ('HCM-TD', 'FC-BOX-PEONY', 1290000.00, true),
        ('HCM-TD', 'FC-BOX-TULIP', 1080000.00, true),    ('HCM-TD', 'FC-BOX-VELVET', 940000.00, true),
        ('HCM-TD', 'FC-STAND-OPEN', 1650000.00, true),   ('HCM-TD', 'FC-STAND-GOLD', 1820000.00, true),
        ('HCM-TD', 'FC-ORCHID-3', 1100000.00, true),     ('HCM-TD', 'FC-ORCHID-5', 1800000.00, true),
        ('HCM-TD', 'FC-BIRTHDAY-DAISY', 360000.00, true),('HCM-TD', 'FC-WEDDING-CALLA', 880000.00, true),

        ('HN-HK', 'FC-ROSE-RED-12', 480000.00, true),    ('HN-HK', 'FC-ROSE-RED-24', 900000.00, true),
        ('HN-HK', 'FC-HYD-BLUE', 590000.00, true),       ('HN-HK', 'FC-LILY-WHITE', 450000.00, true),
        ('HN-HK', 'FC-BASKET-MIX', 790000.00, true),     ('HN-HK', 'FC-BASKET-SUN', 720000.00, true),
        ('HN-HK', 'FC-BASKET-PASTEL', 860000.00, true),  ('HN-HK', 'FC-BOX-PEONY', 1420000.00, true),
        ('HN-HK', 'FC-BOX-TULIP', 1220000.00, true),     ('HN-HK', 'FC-BOX-VELVET', 1050000.00, true),
        ('HN-HK', 'FC-STAND-GOLD', 2050000.00, true),    ('HN-HK', 'FC-ORCHID-3', 1250000.00, true),
        ('HN-HK', 'FC-ORCHID-5', 1990000.00, true),      ('HN-HK', 'FC-BIRTHDAY-DAISY', 410000.00, true),
        ('HN-HK', 'FC-WEDDING-CALLA', 980000.00, true)
     ) AS x(branch_code, sku, unit_price, sellable)
JOIN branches b ON b.code = x.branch_code
JOIN products p ON p.sku = x.sku
ON CONFLICT DO NOTHING;

-- Opening stock (REQ-002, REQ-007, REQ-008): one goods receipt per branch, one receipt line and one
-- GOODS_RECEIPT inventory movement per product. Some products are deliberately out of stock.
CREATE TEMP TABLE seed_stock (branch_code varchar(32), sku varchar(64), qty integer) ON COMMIT DROP;
INSERT INTO seed_stock (branch_code, sku, qty) VALUES
    ('HCM-Q1', 'FC-ROSE-RED-12', 20),   ('HCM-Q1', 'FC-ROSE-RED-24', 8),    ('HCM-Q1', 'FC-HYD-BLUE', 12),
    ('HCM-Q1', 'FC-LILY-WHITE', 15),    ('HCM-Q1', 'FC-BASKET-MIX', 6),     ('HCM-Q1', 'FC-BASKET-SUN', 9),
    ('HCM-Q1', 'FC-BASKET-PASTEL', 7),  ('HCM-Q1', 'FC-BOX-PEONY', 5),      ('HCM-Q1', 'FC-BOX-TULIP', 6),
    ('HCM-Q1', 'FC-BOX-VELVET', 8),     ('HCM-Q1', 'FC-STAND-OPEN', 3),     ('HCM-Q1', 'FC-STAND-GOLD', 4),
    ('HCM-Q1', 'FC-ORCHID-3', 5),       ('HCM-Q1', 'FC-ORCHID-5', 2),       ('HCM-Q1', 'FC-BIRTHDAY-DAISY', 14),
    ('HCM-Q1', 'FC-WEDDING-CALLA', 4),

    ('HCM-Q3', 'FC-ROSE-RED-12', 10),   ('HCM-Q3', 'FC-ROSE-RED-24', 4),    ('HCM-Q3', 'FC-HYD-BLUE', 6),
    ('HCM-Q3', 'FC-BASKET-MIX', 3),     ('HCM-Q3', 'FC-BASKET-SUN', 7),     ('HCM-Q3', 'FC-BASKET-PASTEL', 5),
    ('HCM-Q3', 'FC-BOX-PEONY', 4),      ('HCM-Q3', 'FC-BOX-TULIP', 5),      ('HCM-Q3', 'FC-BOX-VELVET', 6),
    ('HCM-Q3', 'FC-STAND-GOLD', 2),     ('HCM-Q3', 'FC-ORCHID-3', 4),       ('HCM-Q3', 'FC-BIRTHDAY-DAISY', 11),
    ('HCM-Q3', 'FC-WEDDING-CALLA', 3),

    ('HCM-TD', 'FC-ROSE-RED-12', 25),   ('HCM-TD', 'FC-ROSE-RED-24', 10),   ('HCM-TD', 'FC-HYD-BLUE', 8),
    ('HCM-TD', 'FC-LILY-WHITE', 12),    ('HCM-TD', 'FC-BASKET-MIX', 5),     ('HCM-TD', 'FC-BASKET-SUN', 10),
    ('HCM-TD', 'FC-BASKET-PASTEL', 6),  ('HCM-TD', 'FC-BOX-PEONY', 4),      ('HCM-TD', 'FC-BOX-TULIP', 7),
    ('HCM-TD', 'FC-BOX-VELVET', 9),     ('HCM-TD', 'FC-STAND-OPEN', 2),     ('HCM-TD', 'FC-STAND-GOLD', 3),
    ('HCM-TD', 'FC-ORCHID-3', 6),       ('HCM-TD', 'FC-ORCHID-5', 3),       ('HCM-TD', 'FC-BIRTHDAY-DAISY', 16),
    ('HCM-TD', 'FC-WEDDING-CALLA', 5),

    ('HN-HK', 'FC-ROSE-RED-12', 18),    ('HN-HK', 'FC-ROSE-RED-24', 6),     ('HN-HK', 'FC-HYD-BLUE', 9),
    ('HN-HK', 'FC-LILY-WHITE', 10),     ('HN-HK', 'FC-BASKET-MIX', 4),      ('HN-HK', 'FC-BASKET-SUN', 8),
    ('HN-HK', 'FC-BASKET-PASTEL', 5),   ('HN-HK', 'FC-BOX-PEONY', 3),       ('HN-HK', 'FC-BOX-TULIP', 6),
    ('HN-HK', 'FC-BOX-VELVET', 7),      ('HN-HK', 'FC-STAND-GOLD', 3),      ('HN-HK', 'FC-ORCHID-3', 3),
    ('HN-HK', 'FC-BIRTHDAY-DAISY', 12), ('HN-HK', 'FC-WEDDING-CALLA', 4);

INSERT INTO goods_receipts (id, branch_id, receipt_number, supplier_name, supplier_reference,
                            received_by_staff_id, note)
SELECT md5('fc-seed:receipt:' || b.code)::uuid, b.id, 'GR-SEED-' || b.code, 'Vườn hoa Đà Lạt (dữ liệu mẫu)',
       'SEED-' || b.code, s.id, 'Nhập kho ban đầu (dữ liệu mẫu)'
FROM branches b
JOIN staff_users s ON s.email = 'owner@flowerchain.local'
WHERE b.code IN (SELECT DISTINCT branch_code FROM seed_stock)
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE seed_rows ON COMMIT DROP AS
SELECT b.id AS branch_id, p.id AS product_id, s.qty, r.id AS receipt_id, r.received_by_staff_id AS actor_id
FROM seed_stock s
JOIN branches b ON b.code = s.branch_code
JOIN products p ON p.sku = s.sku
JOIN goods_receipts r ON r.receipt_number = 'GR-SEED-' || b.code
WHERE NOT EXISTS (SELECT 1 FROM branch_inventories i WHERE i.branch_id = b.id AND i.product_id = p.id);

INSERT INTO goods_receipt_lines (id, goods_receipt_id, product_id, received_quantity)
SELECT md5('fc-seed:receipt-line:' || receipt_id || ':' || product_id)::uuid, receipt_id, product_id, qty
FROM seed_rows
ON CONFLICT DO NOTHING;

INSERT INTO branch_inventories (id, branch_id, product_id, available_stock, reserved_stock)
SELECT md5('fc-seed:inventory:' || branch_id || ':' || product_id)::uuid, branch_id, product_id, qty, 0
FROM seed_rows;

INSERT INTO inventory_movements (id, branch_id, product_id, reason_code, quantity_delta, available_after,
                                 reserved_after, source_document_type, source_document_id, actor_id,
                                 actor_type, note)
SELECT md5('fc-seed:movement:' || receipt_id || ':' || product_id)::uuid, branch_id, product_id,
       'GOODS_RECEIPT', qty, qty, 0, 'GOODS_RECEIPT', receipt_id, actor_id, 'STAFF',
       'Nhập kho ban đầu (dữ liệu mẫu)'
FROM seed_rows;

COMMIT;
