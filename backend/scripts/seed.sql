-- Run with psql -v ON_ERROR_STOP=1 after migrations 001..003.
BEGIN;
LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM products) THEN
        RAISE EXCEPTION 'Seed requires an empty demo database. No rows were changed.';
    END IF;
END;
$$;

CREATE TEMP TABLE demo(n integer PRIMARY KEY, title text, qty integer) ON COMMIT DROP;
INSERT INTO demo VALUES
    (1,'Стол письменный',7), (2,'Стул офисный',12), (3,'Кабель HDMI',50),
    (4,'Монитор',10), (5,'Клавиатура',25), (6,'Мышь',40),
    (7,'Наушники',20), (8,'Скотч',1), (9,'Проектор',3),
    (10,'Маркер',60), (11,'Бумага А4',100000), (12,'Переходник USB-C',8);

INSERT INTO products(name, status, created_at)
SELECT title, 'in_stock', now() - (40+n) * interval '1 day' FROM demo ORDER BY n;

INSERT INTO operations(product_id, type, quantity, from_status, to_status, created_at)
SELECT p.id, o.kind, o.qty, o.src, o.dst, p.created_at + o.days * interval '1 day'
FROM demo d JOIN products p ON p.name=d.title
CROSS JOIN LATERAL (VALUES
    (1,'income',d.qty,NULL::text,NULL::text),
    (3,'outcome',CASE WHEN d.n IN (3,8,12) THEN d.qty WHEN d.n=1 THEN 5 ELSE 1 END,NULL,NULL),
    (5,'move',NULL,'in_stock','issued'),
    (7,'move',NULL,'issued','in_stock')
) o(days,kind,qty,src,dst)
ORDER BY p.id,o.days;

INSERT INTO reservations(product_id, quantity, status, created_at)
SELECT p.id, d.amount, d.state, now() - interval '2 days'
FROM (VALUES ('Монитор',3,'active'), ('Монитор',2,'active'),
             ('Клавиатура',4,'cancelled'), ('Стул офисный',1,'active')) d(title,amount,state)
JOIN products p ON p.name=d.title;
COMMIT;
