package repository

import (
	"inventorywarehouse/internal/db/postgres"
)

type ProductRepository struct {
	db *postgres.Database
}

func NewProductRepository(db *postgres.Database) *ProductRepository {
	return &ProductRepository{
		db: db,
	}
}