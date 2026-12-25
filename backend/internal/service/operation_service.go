package service

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/repository"

	"github.com/jackc/pgx/v5"
)

var ErrStatusMismatch = repository.ErrStatusMismatch
var ErrInsufficientStock = repository.ErrInsufficientStock

type OperationService struct {
	repo *repository.OperationRepository
}

func NewOperationService(repo *repository.OperationRepository) *OperationService {
	return &OperationService{repo: repo}
}

func (s *OperationService) Create(ctx context.Context, productID int64, kind model.OperationType,
	quantity *int32, from, to *model.ProductStatus) (model.Operation, error) {
	op, err := s.repo.Create(ctx, productID, kind, quantity, from, to)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Operation{}, ErrProductNotFound
	}
	if err != nil {
		return model.Operation{}, fmt.Errorf("create operation: %w", err)
	}
	return op, nil
}

func (s *OperationService) GetAll(ctx context.Context, f model.OperationFilter) ([]model.Operation, error) {
	return s.repo.GetAll(ctx, f)
}
