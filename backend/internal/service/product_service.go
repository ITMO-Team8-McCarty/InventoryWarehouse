package service

import (
	"context"
	"errors"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/repository"

	"github.com/jackc/pgx/v5"
)

var ErrProductNotFound = errors.New("product not found")

type ProductService struct {
	productRepo   *repository.ProductRepository
	operationRepo *repository.OperationRepository
}

func NewProductService(p *repository.ProductRepository, o *repository.OperationRepository) *ProductService {
	return &ProductService{productRepo: p, operationRepo: o}
}

func (s *ProductService) Create(ctx context.Context, name string) (model.Product, error) {
	return s.productRepo.Create(ctx, name)
}

func (s *ProductService) GetAll(ctx context.Context, search string, limit, offset int64) ([]model.Product, error) {
	return s.productRepo.GetAll(ctx, search, limit, offset)
}

func (s *ProductService) GetByID(ctx context.Context, id int64) (model.ProductDetails, error) {
	p, err := s.productRepo.GetByID(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.ProductDetails{}, ErrProductNotFound
	}
	if err != nil {
		return model.ProductDetails{}, err
	}
	ops, err := s.operationRepo.GetByProductID(ctx, id)
	return model.ProductDetails{Product: p, Operations: ops}, err
}

func (s *ProductService) Delete(ctx context.Context, id int64) error {
	ok, err := s.productRepo.Delete(ctx, id)
	if err != nil {
		return err
	}
	if !ok {
		return ErrProductNotFound
	}
	return nil
}

func (s *ProductService) GetStatuses() []model.ProductStatus {
	return []model.ProductStatus{model.ProductStatusInStock, model.ProductStatusIssued, model.ProductStatusReserved}
}
