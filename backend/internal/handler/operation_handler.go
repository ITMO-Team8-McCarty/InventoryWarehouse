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

func NewOperationHandler(service *service.OperationService) *OperationHandler {
	return &OperationHandler{
		service: service,
	}
}

func (h *OperationHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/products/{id}/operations", h.Create)
	mux.HandleFunc("GET /api/operations", h.GetAll)
}

func (h *OperationHandler) Create(w http.ResponseWriter, r *http.Request) {
	productID, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}

	var fields map[string]json.RawMessage

	if err := utils.DecodeJSON(r, &fields); err != nil || fields == nil {
		utils.WriteValidationError(w, "body", "Некорректный JSON")
		return
	}

	var operationType model.OperationType

	rawType, ok := fields["type"]
	if !ok || json.Unmarshal(rawType, &operationType) != nil {
		utils.WriteValidationError(w, "type", "Необходимо указать тип операции")
		return
	}

	var quantity *int32
	var toStatus *model.ProductStatus

	switch operationType {
	case model.OperationTypeIncome, model.OperationTypeOutcome:
		if len(fields) != 2 {
			utils.WriteValidationError(w, "body", "Для прихода и списания нужны только type и quantity")
			return
		}

		rawQuantity, ok := fields["quantity"]
		if !ok || json.Unmarshal(rawQuantity, &quantity) != nil {
			utils.WriteValidationError(w, "quantity", "Необходимо указать количество")
			return
		}

		if quantity == nil || *quantity < 1 || *quantity > 100000 {
			utils.WriteValidationError(w, "quantity", "Количество должно быть от 1 до 100000")
			return
		}

	case model.OperationTypeMove:
		if len(fields) != 2 {
			utils.WriteValidationError(w, "body", "Для перемещения нужны только type и to_status")
			return
		}

		rawStatus, ok := fields["to_status"]
		if !ok || json.Unmarshal(rawStatus, &toStatus) != nil {
			utils.WriteValidationError(w, "to_status", "Необходимо указать новый статус")
			return
		}

		if toStatus == nil {
			utils.WriteValidationError(w, "to_status", "Статус не может быть пустым")
			return
		}

		if *toStatus != model.ProductStatusInStock &&
			*toStatus != model.ProductStatusIssued &&
			*toStatus != model.ProductStatusReserved {
			utils.WriteValidationError(w, "to_status", "Недопустимый статус")
			return
		}

	default:
		utils.WriteValidationError(w, "type", "Недопустимый тип операции")
		return
	}

	operation, err := h.service.Create(
		r.Context(),
		productID,
		operationType,
		quantity,
		toStatus,
	)

	if err != nil {
		if errors.Is(err, service.ErrProductNotFound) {
			utils.WriteError(w, http.StatusNotFound,
				"not_found", "Товар не найден", nil)
			return
		}

		if errors.Is(err, service.ErrInsufficientStock) {
			utils.WriteError(w, http.StatusBadRequest,
				"insufficient_stock", "Недостаточно товара на складе", nil)
			return
		}

		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	utils.WriteJSON(w, http.StatusCreated, operation)
}

func (h *OperationHandler) GetAll(w http.ResponseWriter, r *http.Request) {
	operations, err := h.service.GetAll(r.Context())
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	utils.WriteJSON(w, http.StatusOK, operations)
}
