package service

import (
	"context"
	"errors"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/repository"

	"github.com/jackc/pgx/v5"
)

var ErrReservationNotFound = errors.New("reservation not found")
var ErrReservationInactive = repository.ErrReservationInactive

func (s *OperationService) CreateReservation(ctx context.Context, productID int64, qty int32) (model.Reservation, error) {
	v, err := s.repo.CreateReservation(ctx, productID, qty)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Reservation{}, ErrProductNotFound
	}
	return v, err
}

func (s *OperationService) CloseReservation(ctx context.Context, id int64, target model.ReservationStatus) (model.Reservation, error) {
	v, err := s.repo.CloseReservation(ctx, id, target)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Reservation{}, ErrReservationNotFound
	}
	return v, err
}

func (s *OperationService) ListReservations(ctx context.Context, f model.ReservationFilter) ([]model.Reservation, error) {
	return s.repo.ListReservations(ctx, f)
}
