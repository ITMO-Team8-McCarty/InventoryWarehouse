-- Количество в резерве хранится отдельно от физического остатка.
CREATE TABLE reservations (
    id         BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity   INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
    status     TEXT NOT NULL DEFAULT 'active'
               CHECK (status IN ('active', 'cancelled', 'fulfilled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX reservations_product_status_idx
    ON reservations (product_id, status) INCLUDE (quantity);

-- Сохраняем порядок существующих колонок для зависимых представлений.
CREATE OR REPLACE VIEW product_balances AS
WITH stock AS (
    SELECT p.id, p.name, p.status, p.created_at,
           COALESCE(SUM(CASE o.type
               WHEN 'income' THEN o.quantity
               WHEN 'outcome' THEN -o.quantity
           END), 0) AS balance
    FROM products p
    LEFT JOIN operations o ON o.product_id = p.id
    GROUP BY p.id
), reserved AS (
    SELECT product_id, SUM(quantity) AS quantity
    FROM reservations
    WHERE status = 'active'
    GROUP BY product_id
)
SELECT s.id, s.name, s.status, s.created_at, s.balance,
       COALESCE(r.quantity, 0) AS reserved_quantity,
       s.balance - COALESCE(r.quantity, 0) AS available
FROM stock s
LEFT JOIN reserved r ON r.product_id = s.id;
