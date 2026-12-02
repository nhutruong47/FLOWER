# Vietnamese UI glossary and style guide

- **Owner:** frontend-developer · **Task:** TASK-032 (Vietnamese user interface) · **Status:** DRAFT (terms in use in the code; owner review pending)
- **Last updated:** 2026-12-02
- **Decision behind it:** open question B7a, answered by the owner on 2026-12-02: "DỊCH TOÀN BỘ" (translate everything). The storefront and the admin app show Vietnamese only. B7b (VND as the only currency) and B7c (tax and e-invoice rules) are still open.

This is the source for every Vietnamese text in `frontend/`. When a term changes here, change it in the code in the same commit, and the other way round. The shared helpers in `frontend/packages/shared` (listed in §5) already use these terms.

## 1. Style guide

| Topic | Rule |
|---|---|
| Tone | Polite, warm and clear, as a good flower shop speaks. No slang, no exclamation marks in system messages. |
| Storefront (customers) | Address the customer as "bạn": "Bạn muốn giao hoa tới đâu?". Write "chúng tôi" for FlowerChain. Use "Vui lòng …" for requests. |
| Admin (staff) | Neutral and short. No pronoun where none is needed: "Chọn chi nhánh", "Đã lưu phiếu nhập hàng". Use the imperative on buttons. |
| Shared components | Used by both apps, so neutral wording without "bạn": "Tài khoản này không có quyền …". |
| Case | Sentence case: only the first word and proper nouns start with a capital letter ("Phí giao hàng", not "Phí Giao Hàng"). Never all capitals. |
| Buttons | A verb and an object: "Đặt hàng", "Lưu phiếu nhập", "Thử lại", "Đăng nhập". |
| Busy states | Verb with "Đang …" and an ellipsis character: "Đang tải…", "Đang xử lý…", "Đang lưu…". |
| Empty states | Say what is missing and what to do: "Chưa có đơn hàng nào. Đơn mới sẽ hiện ở đây." |
| Errors | Say what happened and what to do next. Never show English server text. Keep the error code and reference visible for support (§4). |
| Diacritics | Always write full Vietnamese diacritics, in Unicode NFC. Searches should also match text typed without diacritics (the demo catalog search does). |
| Kept as they are | The brand "FlowerChain"; SKUs (`RRB-01`); order, transfer and document codes (`ORD-20261124-0001`, `TRF-1009`, `GR-1001`); error codes (`BRANCH_ACCESS_DENIED`); email addresses; "COD" in brackets after its Vietnamese name; the unit "km". |
| Requirement IDs | Do not show `REQ-xxx` or `TEST-xxx` IDs in customer-facing text. Keep them in code comments and tests. |
| `lang` | Pages are Vietnamese, so `<html lang="vi">`. |

## 2. Formats

| What | Format | Example | How |
|---|---|---|---|
| Money | Dot thousands separator, no decimals, "₫" after the amount, joined by a no-break space (U+00A0) | `450.000 ₫`, `1.250.000 ₫` | `formatVnd(amount)`; the space is exported as `VND_SPACE`. Testing Library and Playwright read U+00A0 as a normal space, so tests may write `"450.000 ₫"`. An exact string comparison needs U+00A0. |
| Date | `dd/MM/yyyy`, or `dd/MM` when the year is obvious | `24/11/2026`, `24/11` | `formatDateVi(value, { withYear })` |
| Time | 24-hour `HH:mm` | `15:30` | `formatTimeVi(value)` |
| Date and time | Date first, then time | `24/11/2026 15:30` | `formatDateTimeVi(value, { withYear })` |
| Date range | En dash with spaces; the start drops the year when both are in the same year | `01/11 – 24/11/2026` | `formatDateRangeVi(from, to)` |
| Time zone | The API sends UTC; screens show shop time, `Asia/Ho_Chi_Minh` (UTC+7) | `08:30Z` shows as `15:30` | Default of all date helpers (`VIETNAM_TIME_ZONE`). Pass `{ timeZone: "UTC" }` only for values that are whole UTC days, such as the demo revenue report range. |
| Other numbers | `Intl.NumberFormat("vi-VN")` | `1.250` | |
| Opening hours | En dash, no spaces | `07:00–21:00` | |
| Address | Street, district, city | `18 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh` | |
| Quantities | Number, then the unit | `12 bó`, `3 chậu` | |

## 3. Terms

### 3.1 Order status (`OrderStatus`)

| Code | Vietnamese |
|---|---|
| `PENDING_PAYMENT` | Chờ thanh toán |
| `CONFIRMED` | Đã xác nhận |
| `PREPARING` | Đang chuẩn bị |
| `READY_FOR_DELIVERY` | Sẵn sàng giao |
| `OUT_FOR_DELIVERY` | Đang giao |
| `READY_FOR_PICKUP` | Sẵn sàng nhận tại cửa hàng |
| `COMPLETED` | Hoàn thành |
| `CANCELLED` | Đã hủy |

Helper: `orderStatusLabel(status)`.

### 3.2 Payment status (`PaymentStatus`) and payment method

| Code | Vietnamese |
|---|---|
| `UNPAID` | Chưa thanh toán |
| `PAID` | Đã thanh toán |
| `PARTIALLY_REFUNDED` | Đã hoàn một phần |
| `REFUNDED` | Đã hoàn tiền |
| `COD` (payment method) | Thanh toán khi nhận hàng (COD) |
| `ONLINE_GATEWAY` (payment method) | Thanh toán trực tuyến |
| `PAY_AT_PICKUP` (payment method) | Thanh toán tại cửa hàng khi nhận hàng |

Helpers: `paymentStatusLabel(status)`, `paymentMethodLabel(method)`.

### 3.3 Fulfilment (`fulfilmentType`)

| Code | Vietnamese |
|---|---|
| `DELIVERY` | Giao tận nơi |
| `PICKUP` | Nhận tại cửa hàng |
| fulfilment (the field) | Hình thức nhận hàng |
| processing branch | Chi nhánh xử lý |
| pickup branch | Chi nhánh nhận hàng |
| recipient | Người nhận |
| delivery address | Địa chỉ giao hàng |
| delivery fee | Phí giao hàng |
| delivery radius | Bán kính giao hàng |
| outside delivery coverage | Ngoài phạm vi giao hàng |
| courier | Đơn vị vận chuyển |
| tracking reference, waybill | Mã vận đơn |
| handover note | Ghi chú bàn giao |

Helper: `fulfilmentLabel(type)`.

Not to be confused: "Giao hàng trực tiếp" (TASK-031) is the admin's **live delivery desk**, the workspace that works on live API data instead of the demo. It is not the fulfilment type; the fulfilment type is "Giao tận nơi".

### 3.4 Stock

| English | Vietnamese |
|---|---|
| available (stock) | Có sẵn |
| reserved (stock) | Đang giữ |
| stock, inventory | Tồn kho |
| stock movements | Biến động kho |
| goods receipt | Phiếu nhập hàng (the action: Nhập hàng) |
| spoilage | Hoa hỏng |
| adjustment | Điều chỉnh kho |
| transfer | Chuyển kho |
| source branch / target branch | Chi nhánh chuyển đi / Chi nhánh nhận |
| supplier | Nhà cung cấp |
| quantity | Số lượng |
| resulting available stock | Có sẵn sau điều chỉnh |
| out of stock | Hết hàng |
| in stock | Còn hàng |

Movement reason codes (`reasonCode`):

| Code | Vietnamese |
|---|---|
| `GOODS_RECEIPT` | Nhập hàng |
| `ORDER_RESERVED` | Giữ hàng cho đơn |
| `ORDER_CONFIRMED` | Xuất hàng cho đơn |
| `ORDER_RELEASED` | Trả hàng đang giữ |
| `TRANSFER_OUT` | Chuyển kho đi |
| `TRANSFER_IN` | Nhận chuyển kho |
| `SPOILAGE` | Hoa hỏng |
| `DAMAGED` | Hàng hư hại |
| `STOCKTAKE_ADJUSTMENT` | Điều chỉnh sau kiểm kho |
| `RETURN_RESTOCK` | Nhập lại hàng trả |

Source documents (`sourceDocumentType`): `GOODS_RECEIPT` Phiếu nhập hàng, `ORDER` Đơn hàng, `STOCK_ADJUSTMENT` Phiếu điều chỉnh kho, `STOCK_TRANSFER` Phiếu chuyển kho.

Stock transfer status (`StockTransferResponse.status`):

| Code | Vietnamese |
|---|---|
| `REQUESTED` | Đã yêu cầu |
| `APPROVED` | Đã duyệt |
| `IN_TRANSIT` | Đang chuyển |
| `COMPLETED` | Đã nhận đủ |
| `CANCELLED` | Đã hủy |
| `REJECTED` | Bị từ chối |

### 3.5 Catalog, branches and units

| English | Vietnamese |
|---|---|
| branch | Chi nhánh |
| all branches | Tất cả chi nhánh |
| branch being viewed | Chi nhánh đang xem |
| catalog | Danh mục sản phẩm (menu: Danh mục) |
| category | Danh mục |
| product | Sản phẩm |
| branch price | Giá theo chi nhánh |
| unit price | Đơn giá |
| line total | Thành tiền |
| opening hours | Giờ mở cửa |
| `ACTIVE` / `INACTIVE` (branch) | Đang hoạt động / Tạm ngừng |
| `ACTIVE` / `ARCHIVED` (category) | Đang dùng / Đã lưu trữ |
| `BOUQUET` / `VASE` / `POT` (`unitLabel`) | Bó / Bình / Chậu |

### 3.6 Storefront

| English | Vietnamese |
|---|---|
| bag | Giỏ hàng |
| add to bag | Thêm vào giỏ |
| saved, wishlist | Đã lưu |
| checkout | Đặt hàng |
| place order | Đặt hàng |
| quote | Báo giá |
| get a quote | Lấy báo giá |
| subtotal | Tạm tính |
| total | Tổng cộng |
| order received | Đã nhận đơn |
| order history | Lịch sử đơn hàng |
| track order | Theo dõi đơn hàng |
| sign in / sign out | Đăng nhập / Đăng xuất |
| register, create an account | Đăng ký / Tạo tài khoản |
| email / password | Email / Mật khẩu |
| full name / phone | Họ và tên / Số điện thoại |
| search | Tìm kiếm |
| bouquet | Bó hoa |
| flower care | Chăm sóc hoa |

### 3.7 Admin (TASK-031 terms, reuse exactly)

| English | Vietnamese |
|---|---|
| Overview (menu and step 1) | Tổng quan |
| Operations overview | Tổng quan vận hành |
| Setup (step 2) | Thiết lập |
| Products & prices (step 3) | Sản phẩm & giá |
| Stock (step 4) | Kho hàng |
| Orders & delivery (step 5) | Đơn hàng & giao hàng |
| Reports & control (step 6) | Báo cáo & kiểm soát |
| Orders | Đơn hàng |
| Deliveries & pickups (menu) | Giao & nhận hàng |
| Payments | Thanh toán (page title: Thanh toán & hoàn tiền) |
| Catalog | Danh mục |
| Branch prices | Giá theo chi nhánh |
| Inventory & movements | Tồn kho & biến động |
| Goods receipts | Nhập hàng (page title: Phiếu nhập hàng) |
| Spoilage & adjustments (page) | Điều chỉnh kho |
| Transfers | Chuyển kho (page title: Chuyển kho giữa chi nhánh) |
| Branches | Chi nhánh |
| Staff & roles | Nhân viên & vai trò |
| Revenue report | Báo cáo doanh thu |
| Audit log | Nhật ký hoạt động |
| Settings | Cài đặt (page title: Cài đặt hệ thống) |
| Live delivery desk | Giao hàng trực tiếp |
| Back to the demo | Quay lại bản demo |
| Preview a role | Xem thử vai trò |
| Step 2 of 6 | Bước 2/6 |
| Next / previous | Tiếp: … / ← … |
| Skip to main content | Bỏ qua, tới nội dung chính |

Staff roles (`staffRoleLabels` in `admin/src/workbenchNavigation.tsx`):

| Code | Vietnamese |
|---|---|
| `SYSTEM_OWNER` | Chủ hệ thống |
| `HEAD_OFFICE_ADMIN` | Quản trị trụ sở |
| `BRANCH_MANAGER` | Quản lý chi nhánh |
| `SALES_STAFF` | Nhân viên bán hàng |
| `INVENTORY_STAFF` | Nhân viên kho |
| `DELIVERY_STAFF` | Nhân viên giao hàng |

Audit log:

| Code | Vietnamese |
|---|---|
| category `LOGIN` | Đăng nhập |
| category `ROLE_CHANGE` | Đổi vai trò |
| category `PRICE_CHANGE` | Đổi giá |
| category `ORDER_STATUS` | Trạng thái đơn |
| category `REFUND` | Hoàn tiền |
| category `SETTING` | Cài đặt |
| actor `STAFF` / `CUSTOMER` / `SYSTEM` / `WEBHOOK` | Nhân viên / Khách hàng / Hệ thống / Cổng thanh toán |
| old value / new value | Giá trị cũ / Giá trị mới |

### 3.8 States and feedback

| English | Vietnamese |
|---|---|
| Loading… | Đang tải… |
| Processing… | Đang xử lý… |
| Saving… | Đang lưu… |
| Try again | Thử lại |
| Dismiss, close | Đóng |
| Cancel | Hủy |
| Save | Lưu |
| Error code | Mã lỗi |
| Reference ID | Mã tham chiếu |
| Something went wrong | Đã có lỗi xảy ra |

## 4. Error messages (Problem Details)

The backend writes `title` and `detail` in English. The UI never shows them. It shows the Vietnamese text for the `errorCode`, and keeps the code and the `requestId` visible:

- `problemText(problem)` returns `{ title, message }` in Vietnamese. It covers the error codes that the storefront and admin endpoints return (validation, sign-in, roles, branch access, stock, orders, delivery, transfers, refunds, reports, staff). Codes that only the payment webhook returns are left out. It also covers the three names the API document uses for the same errors (`ORDER_PRICE_CHANGED`, `INVALID_STATE_TRANSITION`, `DELIVERY_OUT_OF_RANGE`). An unknown code gets a generic message chosen by HTTP status (400, 401, 403, 404, 409, 422, 5xx, other).
- `ProblemAlertBanner` uses `problemText`, lists `VALIDATION_FAILED` field errors with `fieldLabel(field)` and `validationMessage(message)`, and ends with "Mã lỗi: BRANCH_ACCESS_DENIED (403)" and "Mã tham chiếu: req_…". A caller that knows a more specific Vietnamese text passes `title` or `message`.
- `validationMessage` translates the English Bean Validation defaults ("must not be blank" becomes "Không được để trống."), keeps a message that is already Vietnamese, and turns any other English text into "Giá trị chưa hợp lệ.".

Examples:

| Code | Title | Message |
|---|---|---|
| `VALIDATION_FAILED` | Thông tin chưa hợp lệ | Một số thông tin chưa đúng. Vui lòng kiểm tra lại các mục bên dưới. |
| `AUTH_UNAUTHORIZED` | Cần đăng nhập lại | Phiên đăng nhập đã hết hạn, hoặc email và mật khẩu chưa đúng. Vui lòng đăng nhập lại. |
| `AUTH_FORBIDDEN_ROLE` | Không có quyền thực hiện | Tài khoản này không có quyền thực hiện thao tác này. |
| `BRANCH_ACCESS_DENIED` | Không có quyền với chi nhánh này | Tài khoản này không được phân quyền xem hoặc thay đổi dữ liệu của chi nhánh này. |
| `INVENTORY_INSUFFICIENT_STOCK` | Không đủ hàng có sẵn | Số lượng yêu cầu lớn hơn số hàng có sẵn ở chi nhánh. Tồn kho không được âm, nên thao tác chưa được thực hiện. |
| `DELIVERY_OUT_OF_COVERAGE` | Ngoài phạm vi giao hàng | Chưa có chi nhánh nào giao được tới địa chỉ này. Vui lòng kiểm tra lại vị trí giao hàng. |
| unknown, 5xx | Hệ thống đang gặp sự cố | Máy chủ gặp lỗi. Vui lòng thử lại sau ít phút. … |

The full list is `PROBLEM_TEXTS` in `frontend/packages/shared/src/labels.ts`.

## 5. Shared helpers (`@flowerchain/shared`)

| Export | Purpose |
|---|---|
| `formatVnd(amount)`, `VND_SPACE` | Money, §2 |
| `formatDateVi`, `formatTimeVi`, `formatDateTimeVi`, `formatDateRangeVi`, `VIETNAM_TIME_ZONE` | Dates and times, §2 |
| `orderStatusLabel`, `paymentStatusLabel`, `fulfilmentLabel`, `paymentMethodLabel` | Enum labels, §3.1 to §3.3; the maps are exported as `ORDER_STATUS_LABELS`, `PAYMENT_STATUS_LABELS`, `FULFILMENT_LABELS`, `PAYMENT_METHOD_LABELS` |
| `problemText`, `fieldLabel`, `validationMessage` | Error messages, §4 |
| `FulfilmentType`, `PaymentMethod` | Type aliases for the helpers |

Admin-only enums (§3.4 movement reasons and transfer statuses, §3.5 statuses and units, §3.7 audit codes) are not in the shared package: only the admin app shows them. Keep their maps in `frontend/admin/src` with the terms above.

## 6. Demo data

`frontend/packages/shared/src/demoData.ts` is in Vietnamese. IDs, SKUs, codes, prices and quantities did not change.

| Before | After |
|---|---|
| District 1 Flagship Atelier | FlowerChain Quận 1 |
| Binh Thanh Botanical Garden Shop | FlowerChain Bình Thạnh |
| Thao Dien River Conservatory | FlowerChain Thảo Điền |
| Da Lat Crimson Garden Rose Bouquet (`RRB-01`) | Bó hồng đỏ Đà Lạt |
| Morning White Oriental Lily Vase (`MLV-02`) | Bình ly trắng ban mai |
| Cloud Hydrangea & Chamomile Bunch (`CHB-04`) | Bó cẩm tú cầu & cúc La Mã |
| Triple-Stem White Phalaenopsis Planter (`POP-09`) | Chậu lan hồ điệp trắng 3 cành |
| Seasonal hand-tied bouquets / Ceramic vase arrangements / Planted orchids & botanicals | Bó hoa theo mùa / Bình hoa gốm / Lan chậu & cây xanh |
| Tran Minh (Head Office Admin) | Trần Minh (Quản trị trụ sở) |
| Nguyen Lan (District 1 Manager) | Nguyễn Lan (Quản lý Quận 1) |
| Le Huy (Binh Thanh Inventory) | Lê Huy (Kho Bình Thạnh) |

Staff names keep the "Name (role)" shape, because `staffName()` in the admin app cuts the name at " (".
