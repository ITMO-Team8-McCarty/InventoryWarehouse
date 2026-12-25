package model

import "time"

type OperationType string

const (
	OperationTypeIncome  OperationType = "income"
	OperationTypeOutcome OperationType = "outcome"
	OperationTypeMove    OperationType = "move"
)

type Operation struct {
	ID          int64          `json:"id"`
	ProductID   int64          `json:"product_id"`
	ProductName string         `json:"product_name,omitempty"`
	Type        OperationType  `json:"type"`
	Quantity    *int32         `json:"quantity"`
	FromStatus  *ProductStatus `json:"from_status"`
	ToStatus    *ProductStatus `json:"to_status"`
	CreatedAt   time.Time      `json:"created_at"`
}

type OperationFilter struct {
	ProductID *int64
	Type      *OperationType
	Search    string
	Limit     int64
	Offset    int64
}
