package repository

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/model"

	"github.com/jackc/pgx/v5"
)

type ProductRepository struct {
	db *postgres.Database
}

func NewProductRepository(db *postgres.Database) *ProductRepository {
	return &ProductRepository{
		db: db,
	}
}

func (r *ProductRepository) Create(
	ctx context.Context,
	name string,
) (model.Product, error) {
	query := `
		INSERT INTO products (name)
		VALUES ($1)
		RETURNING id, name, status, created_at
	`

	var product model.Product

	err := r.db.Pool.QueryRow(ctx, query, name).Scan(
		&product.ID,
		&product.Name,
		&product.Status,
		&product.CreatedAt,
	)
	if err != nil {
		return model.Product{}, fmt.Errorf("create product: %w", err)
	}

	product.CreatedAt = product.CreatedAt.UTC()
	return product, nil
}

func (r *ProductRepository) GetAll(
	ctx context.Context,
	search string,
) ([]model.Product, error) {
	query := `
		SELECT id, name, status, balance, created_at
		FROM product_balances
		WHERE name ILIKE '%' || $1 || '%'
		ORDER BY id
	`

	rows, err := r.db.Pool.Query(ctx, query, search)
	if err != nil {
		return nil, fmt.Errorf("get products: %w", err)
	}
	defer rows.Close()

	products := make([]model.Product, 0)

	for rows.Next() {
		var product model.Product

		err := rows.Scan(
			&product.ID,
			&product.Name,
			&product.Status,
			&product.Balance,
			&product.CreatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("scan product: %w", err)
		}

		product.CreatedAt = product.CreatedAt.UTC()
		products = append(products, product)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate products: %w", err)
	}

	return products, nil
}

func (r *ProductRepository) GetByID(
	ctx context.Context,
	id int64,
) (model.Product, error) {
	query := `
		SELECT id, name, status, balance, created_at
		FROM product_balances
		WHERE id = $1
	`

	var product model.Product

	err := r.db.Pool.QueryRow(ctx, query, id).Scan(
		&product.ID,
		&product.Name,
		&product.Status,
		&product.Balance,
		&product.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Product{}, pgx.ErrNoRows
		}

		return model.Product{}, fmt.Errorf("get product: %w", err)
	}
	
	product.CreatedAt = product.CreatedAt.UTC()

	return product, nil
}

func (r *ProductRepository) Delete(
	ctx context.Context,
	id int64,
) (bool, error) {
	query := `
		DELETE FROM products
		WHERE id = $1
	`

	commandTag, err := r.db.Pool.Exec(ctx, query, id)
	if err != nil {
		return false, fmt.Errorf("delete product: %w", err)
	}

	return commandTag.RowsAffected() > 0, nil
}
