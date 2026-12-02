-- Historical orders did not record the declared method; leave it unknown.
ALTER TABLE orders
    ADD COLUMN payment_method varchar(32),
    ADD CONSTRAINT orders_payment_method_check
        CHECK (payment_method IN ('ONLINE_GATEWAY', 'COD', 'PAY_AT_PICKUP'));
