package repository

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/model"

	"github.com/jackc/pgx/v5"
)

var ErrStatusMismatch = errors.New("status mismatch")
var ErrInsufficientStock = errors.New("insufficient stock")

type OperationRepository struct {
	db *postgres.Database
}

func NewOperationRepository(db *postgres.Database) *OperationRepository {
	return &OperationRepository{db: db}
}

func (r *OperationRepository) Create(ctx context.Context, productID int64, kind model.OperationType,
	quantity *int32, from, to *model.ProductStatus) (model.Operation, error) {
	var zero model.Operation
	tx, err := r.db.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.ReadCommitted})
	if err != nil {
		return zero, err
	}
	defer tx.Rollback(context.Background())
	status, err := lockProduct(ctx, tx, productID)
	if err != nil {
		return zero, err
	}
	switch kind {
	case model.OperationTypeOutcome:
		if quantity == nil {
			return zero, errors.New("missing quantity")
		}
		if err := checkAvailable(ctx, tx, productID, *quantity); err != nil {
			return zero, err
		}
	case model.OperationTypeMove:
		if from == nil || to == nil || status != *from || *from == *to {
			return zero, ErrStatusMismatch
		}
		if _, err := tx.Exec(ctx, "UPDATE products SET status=$1 WHERE id=$2", *to, productID); err != nil {
			return zero, err
		}
	}
	op, err := scanOperation(tx.QueryRow(ctx, `
		INSERT INTO operations (product_id, type, quantity, from_status, to_status)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, product_id, type, quantity, from_status, to_status, created_at
	`, productID, kind, quantity, from, to), false)
	if err != nil {
		return zero, err
	}
	if err := tx.Commit(ctx); err != nil {
		return zero, fmt.Errorf("commit operation: %w", err)
	}
	return op, nil
}

func scanOperation(row pgx.Row, withName bool) (model.Operation, error) {
	var op model.Operation
	dest := []any{&op.ID, &op.ProductID, &op.Type, &op.Quantity, &op.FromStatus, &op.ToStatus, &op.CreatedAt}
	if withName {
		dest = append(dest, &op.ProductName)
	}
	err := row.Scan(dest...)
	if err != nil {
		return model.Operation{}, fmt.Errorf("scan operation: %w", err)
	}
	op.CreatedAt = op.CreatedAt.UTC()
	return op, nil
}

func (r *OperationRepository) GetByProductID(ctx context.Context, id int64) ([]model.Operation, error) {
	return r.GetAll(ctx, model.OperationFilter{ProductID: &id})
}

func (r *OperationRepository) GetAll(ctx context.Context, f model.OperationFilter) ([]model.Operation, error) {
	rows, err := r.db.Pool.Query(ctx, `
		SELECT o.id, o.product_id, o.type, o.quantity, o.from_status, o.to_status, o.created_at, p.name
		FROM operations o JOIN products p ON p.id=o.product_id
		WHERE ($1::bigint IS NULL OR o.product_id=$1)
		  AND strpos(lower(p.name), lower($2::text)) > 0
		  AND ($5::text IS NULL OR o.type=$5)
		ORDER BY o.created_at DESC, o.id DESC
		LIMIT NULLIF($3::bigint, 0) OFFSET $4
	`, f.ProductID, f.Search, f.Limit, f.Offset, f.Type)
	if err != nil {
		return nil, fmt.Errorf("list operations: %w", err)
	}
	defer rows.Close()
	items := make([]model.Operation, 0)
	for rows.Next() {
		op, err := scanOperation(rows, true)
		if err != nil {
			return nil, err
		}
		items = append(items, op)
	}
	return items, rows.Err()
}
