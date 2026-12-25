package repository

import (
	"context"
	"fmt"

	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/model"

	"github.com/jackc/pgx/v5"
)

type ProductRepository struct {
	db *postgres.Database
}

func NewProductRepository(db *postgres.Database) *ProductRepository {
	return &ProductRepository{db: db}
}

func (r *ProductRepository) Create(ctx context.Context, name string) (model.Product, error) {
	var p model.Product
	err := r.db.Pool.QueryRow(ctx, `
		INSERT INTO products (name) VALUES ($1) RETURNING id, name, status, created_at
	`, name).Scan(&p.ID, &p.Name, &p.Status, &p.CreatedAt)
	if err != nil {
		return model.Product{}, fmt.Errorf("create product: %w", err)
	}
	p.CreatedAt = p.CreatedAt.UTC()
	return p, nil
}

const selectProducts = `
	SELECT id, name, balance, status, reserved_quantity, available, created_at
	FROM product_balances
`

func scanProduct(row pgx.Row) (model.Product, error) {
	var p model.Product
	err := row.Scan(&p.ID, &p.Name, &p.Balance, &p.Status, &p.ReservedQuantity, &p.Available, &p.CreatedAt)
	if err != nil {
		return model.Product{}, fmt.Errorf("scan product: %w", err)
	}
	p.CreatedAt = p.CreatedAt.UTC()
	return p, nil
}

func (r *ProductRepository) GetByID(ctx context.Context, id int64) (model.Product, error) {
	return scanProduct(r.db.Pool.QueryRow(ctx, selectProducts+" WHERE id = $1", id))
}

func (r *ProductRepository) GetAll(ctx context.Context, search string, limit, offset int64) ([]model.Product, error) {
	rows, err := r.db.Pool.Query(ctx, selectProducts+`
		WHERE strpos(lower(name), lower($1::text)) > 0
		ORDER BY id LIMIT NULLIF($2::bigint, 0) OFFSET $3
	`, search, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("get products: %w", err)
	}
	defer rows.Close()
	items := make([]model.Product, 0)
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, p)
	}
	return items, rows.Err()
}

func (r *ProductRepository) Delete(ctx context.Context, id int64) (bool, error) {
	tag, err := r.db.Pool.Exec(ctx, "DELETE FROM products WHERE id = $1", id)
	return tag.RowsAffected() > 0, err
}
