package repository

import (
	"inventorywarehouse/internal/db/postgres"
)

type OperationRepository struct {
	db *postgres.Database
}

func NewOperationRepository(db *postgres.Database) *OperationRepository {
	return &OperationRepository{
		db: db,
	}
}