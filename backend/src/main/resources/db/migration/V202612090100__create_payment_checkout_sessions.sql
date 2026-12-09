-- V202612090100__create_payment_checkout_sessions.sql
-- Module: payment (REQ-009, REQ-010, REQ-020, TASK-045)
-- One row per redirect to an online payment gateway (VNPay, PayOS or the dev sandbox).
-- provider_reference is the value the gateway echoes back (VNPay vnp_TxnRef, PayOS orderCode):
-- a random 15-digit number, unique across providers, so a gateway notification or a returning
-- browser can be matched to exactly one order without trusting any order id it sends.

CREATE TABLE payment_checkout_sessions (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    provider varchar(32) NOT NULL,
    provider_reference varchar(32) NOT NULL,
    amount numeric(19, 2) NOT NULL,
    currency_code varchar(3) NOT NULL DEFAULT 'VND',
    status varchar(16) NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_payment_checkout_sessions_reference UNIQUE (provider_reference),
    CONSTRAINT chk_payment_checkout_sessions_status CHECK (status IN ('OPEN', 'PAID', 'FAILED')),
    CONSTRAINT chk_payment_checkout_sessions_provider CHECK (provider IN ('vnpay', 'payos', 'sandbox')),
    CONSTRAINT chk_payment_checkout_sessions_amount_pos CHECK (amount > 0)
);

CREATE INDEX idx_payment_checkout_sessions_order ON payment_checkout_sessions (order_id);

-- Security review of TASK-044, finding #3 (B25): a verified capture that arrives after the order was already
-- paid or cancelled is money the customer paid. It is now kept as a NEEDS_REFUND payment so staff can see
-- and refund it, instead of being dropped with only a webhook-event row.
ALTER TABLE payments DROP CONSTRAINT chk_payments_status;
ALTER TABLE payments ADD CONSTRAINT chk_payments_status
    CHECK (status IN ('INITIATED', 'CAPTURED', 'FAILED', 'REFUNDED', 'NEEDS_REFUND'));
