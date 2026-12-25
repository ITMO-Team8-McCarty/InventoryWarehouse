package model

import "time"

type ProductStatus string

const (
	ProductStatusInStock  ProductStatus = "in_stock"
	ProductStatusIssued   ProductStatus = "issued"
	ProductStatusReserved ProductStatus = "reserved"
)

type Product struct {
	ID               int64         `json:"id"`
	Name             string        `json:"name"`
	Status           ProductStatus `json:"status"`
	Balance          int64         `json:"balance"`
	ReservedQuantity int64         `json:"reserved_quantity"`
	Available        int64         `json:"available"`
	CreatedAt        time.Time     `json:"created_at"`
}

type ProductDetails struct {
	Product
	Operations []Operation `json:"operations"`
}
