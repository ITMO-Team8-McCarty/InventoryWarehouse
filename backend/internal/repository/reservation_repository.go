package repository

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/model"

	"github.com/jackc/pgx/v5"
)

var ErrReservationInactive = errors.New("reservation is no longer active")

// All inventory writers lock the product first. A second query at READ COMMITTED
// observes the previous lock holder's changes, including newly inserted rows.
func lockProduct(ctx context.Context, tx pgx.Tx, id int64) (model.ProductStatus, error) {
	var status model.ProductStatus
	err := tx.QueryRow(ctx, "SELECT status FROM products WHERE id=$1 FOR UPDATE", id).Scan(&status)
	return status, err
}

func checkAvailable(ctx context.Context, tx pgx.Tx, id int64, qty int32) error {
	var available int64
	err := tx.QueryRow(ctx, "SELECT available FROM product_balances WHERE id=$1", id).Scan(&available)
	if err != nil {
		return fmt.Errorf("read available: %w", err)
	}
	if int64(qty) > available {
		return ErrInsufficientStock
	}
	return nil
}

func scanReservation(row pgx.Row) (model.Reservation, error) {
	var v model.Reservation
	err := row.Scan(&v.ID, &v.ProductID, &v.Quantity, &v.Status, &v.CreatedAt)
	v.CreatedAt = v.CreatedAt.UTC()
	return v, err
}

func (r *OperationRepository) CreateReservation(ctx context.Context, productID int64, qty int32) (model.Reservation, error) {
	var zero model.Reservation
	tx, err := r.db.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.ReadCommitted})
	if err != nil {
		return zero, err
	}
	defer tx.Rollback(context.Background())
	if _, err = lockProduct(ctx, tx, productID); err != nil {
		return zero, err
	}
	if err = checkAvailable(ctx, tx, productID, qty); err != nil {
		return zero, err
	}
	v, err := scanReservation(tx.QueryRow(ctx, `
		INSERT INTO reservations (product_id, quantity) VALUES ($1, $2)
		RETURNING id, product_id, quantity, status, created_at
	`, productID, qty))
	if err != nil {
		return zero, err
	}
	return v, tx.Commit(ctx)
}

func (r *OperationRepository) CloseReservation(ctx context.Context, id int64, target model.ReservationStatus) (model.Reservation, error) {
	var zero model.Reservation
	if target != model.ReservationCancelled && target != model.ReservationFulfilled {
		return zero, errors.New("invalid reservation transition")
	}
	tx, err := r.db.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.ReadCommitted})
	if err != nil {
		return zero, err
	}
	defer tx.Rollback(context.Background())
	var productID int64
	err = tx.QueryRow(ctx, "SELECT product_id FROM reservations WHERE id=$1", id).Scan(&productID)
	if err != nil {
		return zero, err
	}
	if _, err := lockProduct(ctx, tx, productID); err != nil {
		return zero, err
	}
	v, err := scanReservation(tx.QueryRow(ctx, `
		UPDATE reservations SET status=$1
		WHERE id=$2 AND product_id=$3 AND status='active'
		RETURNING id, product_id, quantity, status, created_at
	`, target, id, productID))
	if errors.Is(err, pgx.ErrNoRows) {
		return zero, ErrReservationInactive
	}
	if err != nil {
		return zero, err
	}
	if target == model.ReservationFulfilled {
		// The update released this reservation inside our transaction.
		if err := checkAvailable(ctx, tx, productID, v.Quantity); err != nil {
			return zero, err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO operations (product_id, type, quantity) VALUES ($1, 'outcome', $2)
		`, productID, v.Quantity)
		if err != nil {
			return zero, err
		}
	}
	return v, tx.Commit(ctx)
}

func (r *OperationRepository) ListReservations(ctx context.Context, f model.ReservationFilter) ([]model.Reservation, error) {
	rows, err := r.db.Pool.Query(ctx, `
		SELECT r.id, r.product_id, r.quantity, r.status, r.created_at
		FROM reservations r JOIN products p ON p.id=r.product_id
		WHERE ($1::bigint IS NULL OR r.product_id=$1)
		  AND ($2::text IS NULL OR r.status=$2)
		  AND strpos(lower(p.name), lower($3::text)) > 0
		ORDER BY r.created_at DESC, r.id DESC
		LIMIT NULLIF($4::bigint, 0) OFFSET $5
	`, f.ProductID, f.Status, f.Search, f.Limit, f.Offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := make([]model.Reservation, 0)
	for rows.Next() {
		v, err := scanReservation(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, v)
	}
	return items, rows.Err()
}
