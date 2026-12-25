ALTER TABLE operations
ADD COLUMN from_status TEXT
CHECK (from_status IN ('in_stock', 'issued', 'reserved'));

-- Восстановление исходных статусов старых перемещений
WITH moves AS (
    SELECT id,
           LAG(to_status, 1, 'in_stock') OVER (
               PARTITION BY product_id ORDER BY id
           ) AS old_status
    FROM operations
    WHERE type = 'move'
)
UPDATE operations o
SET from_status = m.old_status
FROM moves m
WHERE o.id = m.id;

ALTER TABLE operations
DROP CONSTRAINT operations_shape;

ALTER TABLE operations
ADD CONSTRAINT operations_shape CHECK (
    (
        type IN ('income', 'outcome')
        AND quantity IS NOT NULL
        AND from_status IS NULL
        AND to_status IS NULL
    )
    OR
    (
        type = 'move'
        AND quantity IS NULL
        AND from_status IS NOT NULL
        AND to_status IS NOT NULL
    )
);