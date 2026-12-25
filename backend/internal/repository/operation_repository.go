package repository

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/model"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

var ErrInsufficientStock = errors.New("insufficient stock")
var ErrStatusMismatch = errors.New("status mismatch")

type OperationRepository struct {
	db *postgres.Database
}

func NewOperationRepository(db *postgres.Database) *OperationRepository {
	return &OperationRepository{
		db: db,
	}
}

func (r *OperationRepository) Create(
	ctx context.Context,
	productID int64,
	operationType model.OperationType,
	quantity *int32,
	fromStatus *model.ProductStatus,
	toStatus *model.ProductStatus,
) (model.Operation, error) {
	tx, err := r.db.Pool.Begin(ctx)
	if err != nil {
		return model.Operation{}, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback(context.Background())

	currentStatus, err := lockProduct(ctx, tx, productID)
	if err != nil {
		return model.Operation{}, fmt.Errorf("lock product: %w", err)
	}

	if operationType == model.OperationTypeOutcome {
		if quantity == nil {
			return model.Operation{}, errors.New("quantity is required")
		}

		balance, err := getProductBalance(ctx, tx, productID)
		if err != nil {
			return model.Operation{}, fmt.Errorf("get product balance: %w", err)
		}

		if int64(*quantity) > balance {
			return model.Operation{}, fmt.Errorf(
				"%w: available %d, requested %d",
				ErrInsufficientStock,
				balance,
				*quantity,
			)
		}
	}

	if operationType == model.OperationTypeMove {
		if fromStatus == nil || toStatus == nil {
			return model.Operation{}, errors.New("statuses are required")
		}

		if currentStatus != *fromStatus {
			return model.Operation{}, ErrStatusMismatch
		}

		err = updateProductStatus(ctx, tx, productID, *toStatus)
		if err != nil {
			return model.Operation{}, fmt.Errorf("update product status: %w", err)
		}
	}

	operation, err := insertOperation(
		ctx,
		tx,
		productID,
		operationType,
		quantity,
		fromStatus,
		toStatus,
	)
	if err != nil {
		return model.Operation{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return model.Operation{}, fmt.Errorf("commit transaction: %w", err)
	}

	return operation, nil
}

func lockProduct(
	ctx context.Context,
	tx pgx.Tx,
	productID int64,
) (model.ProductStatus, error) {
	var status model.ProductStatus

	err := tx.QueryRow(ctx, `
        SELECT status
        FROM products
        WHERE id = $1
        FOR UPDATE
    `, productID).Scan(&status)

	return status, err
}

func getProductBalance(
	ctx context.Context,
	tx pgx.Tx,
	productID int64,
) (int64, error) {
	var balance int64

	err := tx.QueryRow(ctx, `
		SELECT COALESCE(
			SUM(
				CASE
					WHEN type = 'income' THEN quantity
					WHEN type = 'outcome' THEN -quantity
					ELSE 0
				END
			), 0
		)
		FROM operations
		WHERE product_id = $1
	`, productID).Scan(&balance)

	return balance, err
}

func updateProductStatus(
	ctx context.Context,
	tx pgx.Tx,
	productID int64,
	status model.ProductStatus,
) error {
	_, err := tx.Exec(ctx, `
		UPDATE products
		SET status = $1
		WHERE id = $2
	`, status, productID)

	return err
}

func insertOperation(
	ctx context.Context,
	tx pgx.Tx,
	productID int64,
	operationType model.OperationType,
	quantity *int32,
	fromStatus *model.ProductStatus,
	toStatus *model.ProductStatus,
) (model.Operation, error) {
	query := `
        INSERT INTO operations
            (product_id, type, quantity, from_status, to_status)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, product_id, type, quantity,
                  from_status, to_status, created_at
    `

	return scanOperation(tx.QueryRow(
		ctx, query,
		productID, operationType, quantity,
		fromStatus, toStatus,
	))
}

func (r *OperationRepository) GetByProductID(
	ctx context.Context,
	productID int64,
) ([]model.Operation, error) {
	rows, err := r.db.Pool.Query(ctx, `
		SELECT id, product_id, type, quantity, from_status, to_status, created_at
		FROM operations
		WHERE product_id = $1
		ORDER BY created_at DESC, id DESC
	`, productID)

	if err != nil {
		return nil, fmt.Errorf("get product operations: %w", err)
	}
	defer rows.Close()

	return scanOperations(rows)
}

func (r *OperationRepository) GetAll(
	ctx context.Context,
) ([]model.Operation, error) {
	rows, err := r.db.Pool.Query(ctx, `
		SELECT id, product_id, type, quantity, from_status, to_status, created_at
		FROM operations
		ORDER BY created_at DESC, id DESC
	`)

	if err != nil {
		return nil, fmt.Errorf("get operations: %w", err)
	}
	defer rows.Close()

	return scanOperations(rows)
}

func scanOperation(row pgx.Row) (model.Operation, error) {
	var operation model.Operation
	var quantity pgtype.Int4
	var fromStatus pgtype.Text
	var toStatus pgtype.Text

	err := row.Scan(
		&operation.ID,
		&operation.ProductID,
		&operation.Type,
		&quantity,
		&fromStatus,
		&toStatus,
		&operation.CreatedAt,
	)
	if err != nil {
		return model.Operation{}, err
	}

	if quantity.Valid {
		value := quantity.Int32
		operation.Quantity = &value
	}

	if fromStatus.Valid {
		value := model.ProductStatus(fromStatus.String)
		operation.FromStatus = &value
	}

	if toStatus.Valid {
		value := model.ProductStatus(toStatus.String)
		operation.ToStatus = &value
	}

	operation.CreatedAt = operation.CreatedAt.UTC()

	return operation, nil
}

func scanOperations(rows pgx.Rows) ([]model.Operation, error) {
	operations := make([]model.Operation, 0)

	for rows.Next() {
		operation, err := scanOperation(rows)
		if err != nil {
			return nil, fmt.Errorf("scan operation: %w", err)
		}

		operations = append(operations, operation)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate operations: %w", err)
	}
	return operations, nil
}
