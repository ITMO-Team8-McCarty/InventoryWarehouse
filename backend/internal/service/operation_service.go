package service

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/repository"

	"github.com/jackc/pgx/v5"
)

var ErrInsufficientStock = repository.ErrInsufficientStock
var ErrStatusMismatch = repository.ErrStatusMismatch

type OperationService struct {
	repo *repository.OperationRepository
}

func NewOperationService(
	repo *repository.OperationRepository,
) *OperationService {
	return &OperationService{
		repo: repo,
	}
}

func (s *OperationService) Create(
	ctx context.Context,
	productID int64,
	operationType model.OperationType,
	quantity *int32,
	fromStatus *model.ProductStatus,
	toStatus *model.ProductStatus,
) (model.Operation, error) {
	operation, err := s.repo.Create(
		ctx,
		productID,
		operationType,
		quantity,
		fromStatus,
		toStatus,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Operation{}, ErrProductNotFound
		}

		return model.Operation{}, fmt.Errorf("create operation: %w", err)
	}

	return operation, nil
}

func (s *OperationService) GetAll(
	ctx context.Context,
) ([]model.Operation, error) {
	operations, err := s.repo.GetAll(ctx)
	if err != nil {
		return nil, fmt.Errorf("get operations: %w", err)
	}

	return operations, nil
}
