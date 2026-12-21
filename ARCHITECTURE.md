# ARCHITECTURE.md — ИнвентарьСклад
 
## 1. Технические решения
 
| Область | Решение | Обоснование |
| --- | --- | --- |
| Бэкенд | Go, стандартный `net/http` | Простой сервер, без лишних зависимостей |
| БД | PostgreSQL (драйвер `pgx`) | Агрегаты `SUM` в SQL, ограничения, транзакции |
| Фронтенд | React + TypeScript, Vite | Требование постановки |
| Статика | Go-сервер отдаёт собранный `frontend/dist` | Один процесс для API и фронтенда |
| Остаток | Вычисляется запросом, не хранится | Не может разойтись с журналом операций |
| Статусы | Фиксированный список в коде бэкенда | Отдельная таблица не нужна |
 
## 2. Взаимодействие компонентов
 
```mermaid
flowchart LR
    F["Frontend<br/>React + TypeScript"] -- "HTTP/JSON" --> B["Backend<br/>Go net/http"]
    B -- "SQL (pgx)" --> D[("PostgreSQL")]
    D -- "строки, агрегаты" --> B
    B -- "JSON / ошибки 400, 404" --> F
```
 
- **Frontend** — показывает таблицы и формы, отправляет запросы, выводит ошибки у полей.
- **Backend** — валидирует ввод, проверяет «нельзя списать больше остатка», выполняет все SQL-запросы.
- **Database** — хранит товары и операции, считает остатки.
 
## 3. База данных
 
```mermaid
erDiagram
    PRODUCTS ||--o{ OPERATIONS : "имеет"
    PRODUCTS {
        bigint id PK
        varchar name
        text status
        timestamptz created_at
    }
    OPERATIONS {
        bigint id PK
        bigint product_id FK
        text type
        int quantity
        text from_status
        text to_status
        timestamptz created_at
    }
```
 
**Product (товар)**: `id`, `name` (не пустое, до 200 символов), `status` (`in_stock` / `issued` / `reserved`), `created_at`.
 
**Operation (операция)**: `id`, `product_id`, `type` (`income` приход / `outcome` расход / `move` перемещение), `quantity` (1–100 000, для `move` пусто), `from_status` (исходный статус, для `move`), `to_status` (только для `move`), `created_at` (UTC, проставляется автоматически).
 
**Связь**: Product 1 — N Operation (у операции ровно один товар, внешний ключ `product_id`).
 
Полный скрипт (таблицы, индексы, представление остатков): `backend/migrations/001_init.up.sql`.
 
```sql
CREATE TABLE products (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(200) NOT NULL CHECK (btrim(name) <> ''),
    status     TEXT NOT NULL DEFAULT 'in_stock'
               CHECK (status IN ('in_stock', 'issued', 'reserved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
 
CREATE TABLE operations (
    id         BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    type       TEXT NOT NULL CHECK (type IN ('income', 'outcome', 'move')),
    quantity   INTEGER CHECK (quantity BETWEEN 1 AND 100000),
    from_status TEXT CHECK (from_status IN ('in_stock', 'issued', 'reserved')),
    to_status  TEXT CHECK (to_status IN ('in_stock', 'issued', 'reserved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```
 
## 4. Вычисление остатка
 
Остаток = сумма приходов − сумма расходов. Перемещения на него не влияют. В таблице остаток не хранится.
 
```sql
SELECT p.id, p.name, p.status,
       COALESCE(SUM(CASE o.type
                      WHEN 'income'  THEN  o.quantity
                      WHEN 'outcome' THEN -o.quantity
                    END), 0) AS balance
FROM products p
LEFT JOIN operations o ON o.product_id = p.id
GROUP BY p.id;
```
 
Проверка «нельзя списать больше остатка» — на бэкенде, в одной транзакции с записью: блокируем товар (`SELECT ... FOR UPDATE`), считаем остаток, и если `quantity > balance` — откат и ответ `400`.
 
## 5. API
 
| Метод | Путь | Действие | Ошибки |
| --- | --- | --- | --- |
| GET | `/api/products?search=` | список товаров с остатками, поиск по подстроке | — |
| POST | `/api/products` | добавить товар | 400 |
| GET | `/api/products/{id}` | карточка товара + его операции | 404 |
| DELETE | `/api/products/{id}` | удалить товар | 404 |
| POST | `/api/products/{id}/operations` | приход / расход / перемещение | 400, 404 |
| GET | `/api/operations` | журнал операций, новые сверху | — |
| GET | `/api/statuses` | список статусов для формы | — |
 
Тело `POST .../operations`: `{"type": "income" | "outcome", "quantity": 5}` или `{"type": "move", "from_status": "in_stock", "to_status": "issued"}`.
 
Формат ошибки: `{"error": {"code": "...", "message": "...", "fields": [{"field": "quantity", "message": "..."}]}}`. Коды: `validation_error` (400), `insufficient_stock` (400), `not_found` (404).
 
## 6. Структура бэкенда
 
```text
backend/
├── cmd/main.go            # запуск сервера
├── internal/
│   ├── config/            # настройки из переменных окружения
│   ├── handler/           # HTTP: разбор запроса, JSON, коды ответов
│   ├── service/           # бизнес-правила (проверка остатка при списании)
│   ├── repository/        # SQL-запросы к PostgreSQL
│   └── model/             # Product, Operation
└── migrations/            # SQL-схема базы
```
 
Зависимости идут в одну сторону: `handler` → `service` → `repository` → БД. SQL пишется только в `repository`.
