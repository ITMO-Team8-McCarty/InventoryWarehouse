package model

import "time"

type ReservationStatus string

const (
	ReservationActive    ReservationStatus = "active"
	ReservationCancelled ReservationStatus = "cancelled"
	ReservationFulfilled ReservationStatus = "fulfilled"
)

type Reservation struct {
	ID        int64             `json:"id"`
	ProductID int64             `json:"product_id"`
	Quantity  int32             `json:"quantity"`
	Status    ReservationStatus `json:"status"`
	CreatedAt time.Time         `json:"created_at"`
}

type ReservationFilter struct {
	ProductID *int64
	Status    *ReservationStatus
	Search    string
	Limit     int64
	Offset    int64
}
