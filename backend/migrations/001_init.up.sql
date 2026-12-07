-- InventarSklad: начальная структура БД (PostgreSQL 14+)

-- Товары
CREATE TABLE products (
    id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    name       VARCHAR(200) NOT NULL CHECK (btrim(name) <> ''),
    -- статус хранения: на складе / выдано / в резерве
    status     TEXT         NOT NULL DEFAULT 'in_stock'
               CHECK (status IN ('in_stock', 'issued', 'reserved')),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Операции. Остаток товара здесь не хранится
CREATE TABLE operations (
    id         BIGSERIAL    PRIMARY KEY,
    product_id UUID       NOT NULL
               REFERENCES products(id) ON DELETE CASCADE,
    -- тип: приёмка / списание / перемещение
    type       TEXT         NOT NULL
               CHECK (type IN ('income', 'outcome', 'move')),
    -- количество: для приёмки и списания, для перемещения пусто
    quantity   INTEGER      CHECK (quantity BETWEEN 1 AND 100000),
    -- новый статус: только для перемещения
    to_status  TEXT         CHECK (to_status IN ('in_stock', 'issued', 'reserved')),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),

    -- приёмка/списание требуют quantity, перемещение требует to_status
    CONSTRAINT operations_shape CHECK (
        (type IN ('income', 'outcome') AND quantity IS NOT NULL AND to_status IS NULL)
        OR
        (type = 'move' AND quantity IS NULL AND to_status IS NOT NULL)
    )
);

-- Индексы под частые запросы: операции товара и общий журнал по дате
CREATE INDEX operations_product_idx ON operations (product_id, created_at DESC);
CREATE INDEX operations_created_idx ON operations (created_at DESC, id DESC);

-- Товары с текущим остатком (для GET /api/products и GET /api/products/{id}).
-- Приёмка (+) минус списание (-), перемещения на остаток не влияют.
CREATE VIEW product_balances AS
SELECT p.id,
       p.name,
       p.status,
       p.created_at,
       COALESCE(SUM(CASE o.type
                      WHEN 'income'  THEN  o.quantity
                      WHEN 'outcome' THEN -o.quantity
                    END), 0) AS balance
FROM products p
LEFT JOIN operations o ON o.product_id = p.id
GROUP BY p.id;

-- Журнал операций с названием товара (для GET /api/operations).
-- Сортировку задаёт запрос: ORDER BY created_at DESC, id DESC
CREATE VIEW operation_journal AS
SELECT o.id,
       o.product_id,
       p.name AS product_name,
       o.type,
       o.quantity,
       o.to_status,
       o.created_at
FROM operations o
JOIN products p ON p.id = o.product_id;