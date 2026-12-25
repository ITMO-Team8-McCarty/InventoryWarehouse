package handler

import (
	"encoding/json"
	"errors"
	"net/http"

	"inventorywarehouse/internal/model"
	"inventorywarehouse/internal/service"
	"inventorywarehouse/internal/utils"
)

type OperationHandler struct {
	service *service.OperationService
}

func NewOperationHandler(s *service.OperationService) *OperationHandler {
	return &OperationHandler{service: s}
}

func (h *OperationHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/products/{id}/operations", h.Create)
	mux.HandleFunc("GET /api/operations", h.GetAll)
	h.registerReservations(mux)
}

func writeInsufficientStock(w http.ResponseWriter) {
	const msg = "Недостаточно доступного товара"
	utils.WriteError(w, 400, "insufficient_stock", msg, []utils.FieldError{{Field: "quantity", Message: msg}})
}

func isValidStatus(s model.ProductStatus) bool {
	return s == model.ProductStatusInStock || s == model.ProductStatusReserved || s == model.ProductStatusIssued
}

func (h *OperationHandler) Create(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}
	var fields map[string]json.RawMessage
	if err := utils.DecodeJSON(r, &fields); err != nil || fields == nil {
		utils.WriteValidationError(w, "body", "Некорректный JSON")
		return
	}
	var kind model.OperationType
	if json.Unmarshal(fields["type"], &kind) != nil ||
		(kind != model.OperationTypeMove && kind != model.OperationTypeIncome && kind != model.OperationTypeOutcome) {
		utils.WriteValidationError(w, "type", "Недопустимый тип операции")
		return
	}
	var qty *int32
	if kind != model.OperationTypeMove {
		if json.Unmarshal(fields["quantity"], &qty) != nil || qty == nil || *qty < 1 || *qty > 100000 {
			utils.WriteValidationError(w, "quantity", "Укажите целое количество от 1 до 100000")
			return
		}
	}
	var from, to *model.ProductStatus
	if kind == model.OperationTypeMove {
		if json.Unmarshal(fields["from_status"], &from) != nil || from == nil || !isValidStatus(*from) {
			utils.WriteValidationError(w, "from_status", "Укажите исходный статус")
			return
		}
		if json.Unmarshal(fields["to_status"], &to) != nil || to == nil || !isValidStatus(*to) || *from == *to {
			utils.WriteValidationError(w, "to_status", "Выберите другой допустимый статус")
			return
		}
	}
	if (kind == model.OperationTypeMove && len(fields) != 3) || (kind != model.OperationTypeMove && len(fields) != 2) {
		utils.WriteValidationError(w, "body", "Лишние поля операции")
		return
	}
	op, err := h.service.Create(r.Context(), id, kind, qty, from, to)
	switch {
	case errors.Is(err, service.ErrProductNotFound):
		utils.WriteError(w, 404, "not_found", "Товар не найден", nil)
	case errors.Is(err, service.ErrStatusMismatch):
		utils.WriteValidationError(w, "from_status", "Исходный статус не совпадает с текущим")
	case errors.Is(err, service.ErrInsufficientStock):
		writeInsufficientStock(w)
	case err != nil:
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
	default:
		utils.WriteJSON(w, http.StatusCreated, op)
	}
}

func (h *OperationHandler) GetAll(w http.ResponseWriter, r *http.Request) {
	page, ok := parsePage(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	f := model.OperationFilter{Search: page.search, Limit: page.fetchLimit(), Offset: page.offset}
	if q.Has("product_id") {
		id, err := utils.ParseID(q.Get("product_id"))
		if err != nil || len(q["product_id"]) != 1 {
			utils.WriteValidationError(w, "product_id", "Некорректный идентификатор товара")
			return
		}
		f.ProductID = &id
	}
	if q.Has("type") {
		kind := model.OperationType(q.Get("type"))
		if len(q["type"]) != 1 || (kind != model.OperationTypeMove &&
			kind != model.OperationTypeIncome && kind != model.OperationTypeOutcome) {
			utils.WriteValidationError(w, "type", "Недопустимый тип операции")
			return
		}
		f.Type = &kind
	}
	ops, err := h.service.GetAll(r.Context(), f)
	if err != nil {
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
		return
	}
	utils.WriteJSON(w, http.StatusOK, pageItems(w, page, ops))
}
