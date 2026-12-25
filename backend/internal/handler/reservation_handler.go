package handler

import (
	"encoding/json"
	"errors"
	"net/http"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/service"
	"inventorywarehouse/internal/utils"
)

func (h *OperationHandler) registerReservations(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/reservations", h.ListReservations)
	mux.HandleFunc("POST /api/products/{id}/reservations", h.CreateReservation)
	mux.HandleFunc("PATCH /api/reservations/{id}", h.CloseReservation)
}

func writeReservation(w http.ResponseWriter, code int, v model.Reservation, err error) {
	switch {
	case errors.Is(err, service.ErrProductNotFound):
		utils.WriteError(w, 404, "not_found", "Товар не найден", nil)
	case errors.Is(err, service.ErrReservationNotFound):
		utils.WriteError(w, 404, "not_found", "Резерв не найден", nil)
	case errors.Is(err, service.ErrReservationInactive):
		utils.WriteError(w, 400, "reservation_inactive", "Резерв уже закрыт", []utils.FieldError{{Field: "status", Message: "Резерв уже закрыт"}})
	case errors.Is(err, service.ErrInsufficientStock):
		writeInsufficientStock(w)
	case err != nil:
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
	default:
		utils.WriteJSON(w, code, v)
	}
}

func (h *OperationHandler) CreateReservation(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}
	var fields map[string]json.RawMessage
	if utils.DecodeJSON(r, &fields) != nil || len(fields) != 1 {
		utils.WriteValidationError(w, "body", "Ожидается только поле quantity")
		return
	}
	var qty int32
	if json.Unmarshal(fields["quantity"], &qty) != nil || qty < 1 || qty > 100000 {
		utils.WriteValidationError(w, "quantity", "Укажите целое количество от 1 до 100000")
		return
	}
	v, err := h.service.CreateReservation(r.Context(), id, qty)
	writeReservation(w, http.StatusCreated, v, err)
}

func (h *OperationHandler) CloseReservation(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор резерва")
		return
	}
	var fields map[string]json.RawMessage
	var target model.ReservationStatus
	if utils.DecodeJSON(r, &fields) != nil || len(fields) != 1 ||
		json.Unmarshal(fields["status"], &target) != nil ||
		(target != model.ReservationCancelled && target != model.ReservationFulfilled) {
		utils.WriteValidationError(w, "status", "Укажите только status со значением cancelled или fulfilled")
		return
	}
	v, err := h.service.CloseReservation(r.Context(), id, target)
	writeReservation(w, http.StatusOK, v, err)
}

func (h *OperationHandler) ListReservations(w http.ResponseWriter, r *http.Request) {
	page, ok := parsePage(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	f := model.ReservationFilter{Search: page.search, Limit: page.fetchLimit(), Offset: page.offset}
	if q.Has("product_id") {
		id, err := utils.ParseID(q.Get("product_id"))
		if err != nil || len(q["product_id"]) != 1 {
			utils.WriteValidationError(w, "product_id", "Некорректный идентификатор товара")
			return
		}
		f.ProductID = &id
	}
	if q.Has("status") {
		status := model.ReservationStatus(q.Get("status"))
		if len(q["status"]) != 1 || (status != model.ReservationActive &&
			status != model.ReservationCancelled && status != model.ReservationFulfilled) {
			utils.WriteValidationError(w, "status", "Недопустимый статус резерва")
			return
		}
		f.Status = &status
	}
	items, err := h.service.ListReservations(r.Context(), f)
	if err != nil {
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
		return
	}
	utils.WriteJSON(w, http.StatusOK, pageItems(w, page, items))
}
