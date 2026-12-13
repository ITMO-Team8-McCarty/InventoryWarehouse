package service

import (
	"context"
	"errors"
	"fmt"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/repository"

	"github.com/jackc/pgx/v5"
)

var ErrProductNotFound = errors.New("product not found")

type ProductService struct {
	productRepo   *repository.ProductRepository
	operationRepo *repository.OperationRepository
}

func NewProductService(
	productRepo *repository.ProductRepository,
	operationRepo *repository.OperationRepository,
) *ProductService {
	return &ProductService{
		productRepo:   productRepo,
		operationRepo: operationRepo,
	}
}

func (s *ProductService) Create(
	ctx context.Context,
	name string,
) (model.Product, error) {
	product, err := s.productRepo.Create(ctx, name)
	if err != nil {
		return model.Product{}, fmt.Errorf("create product: %w", err)
	}

	return product, nil
}

func (s *ProductService) GetAll(
	ctx context.Context,
	search string,
) ([]model.Product, error) {
	products, err := s.productRepo.GetAll(ctx, search)
	if err != nil {
		return nil, fmt.Errorf("get products: %w", err)
	}

	return products, nil
}

func (s *ProductService) GetByID(
	ctx context.Context,
	id int64,
) (model.ProductDetails, error) {
	product, err := s.productRepo.GetByID(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.ProductDetails{}, ErrProductNotFound
		}

		return model.ProductDetails{}, fmt.Errorf("get product: %w", err)
	}

	operations, err := s.operationRepo.GetByProductID(ctx, id)
	if err != nil {
		return model.ProductDetails{}, fmt.Errorf("get product operations: %w", err)
	}

	return model.ProductDetails{
		Product:    product,
		Operations: operations,
	}, nil
}

func (s *ProductService) Delete(
	ctx context.Context,
	id int64,
) error {
	deleted, err := s.productRepo.Delete(ctx, id)
	if err != nil {
		return fmt.Errorf("delete product: %w", err)
	}

	if !deleted {
		return ErrProductNotFound
	}

	return nil
}

func (s *ProductService) GetStatuses() []model.ProductStatus {
	return []model.ProductStatus{
		model.ProductStatusInStock,
		model.ProductStatusIssued,
		model.ProductStatusReserved,
	}
}
