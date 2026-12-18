package handler

import (
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"inventorywarehouse/internal/service"
	"inventorywarehouse/internal/utils"

	"github.com/jackc/pgx/v5"
)

type ProductHandler struct {
	service *service.ProductService
}

func NewProductHandler(service *service.ProductService) *ProductHandler {
	return &ProductHandler{
		service: service,
	}
}

func (h *ProductHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/products", h.GetAll)
	mux.HandleFunc("POST /api/products", h.Create)
	mux.HandleFunc("GET /api/products/{id}", h.GetByID)
	mux.HandleFunc("DELETE /api/products/{id}", h.Delete)
	mux.HandleFunc("GET /api/statuses", h.GetStatuses)
}

func (h *ProductHandler) Create(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Name string `json:"name"`
	}

	if err := utils.DecodeJSON(r, &request); err != nil {
		utils.WriteValidationError(w, "body", "Некорректный JSON")
		return
	}

	request.Name = strings.TrimSpace(request.Name)

	if request.Name == "" {
		utils.WriteValidationError(w, "name", "Название не должно быть пустым")
		return
	}

	if utf8.RuneCountInString(request.Name) > 200 {
		utils.WriteValidationError(w, "name", "Максимальная длина названия — 200 символов")
		return
	}

	product, err := h.service.Create(r.Context(), request.Name)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	utils.WriteJSON(w, http.StatusCreated, product)
}

func (h *ProductHandler) GetAll(w http.ResponseWriter, r *http.Request) {
	search := r.URL.Query().Get("search")

	products, err := h.service.GetAll(r.Context(), search)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	utils.WriteJSON(w, http.StatusOK, products)
}

func (h *ProductHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}

	product, err := h.service.GetByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, service.ErrProductNotFound) ||
			errors.Is(err, pgx.ErrNoRows) {
			utils.WriteError(w, http.StatusNotFound,
				"not_found", "Товар не найден", nil)
			return
		}

		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	utils.WriteJSON(w, http.StatusOK, product)
}

func (h *ProductHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}

	err = h.service.Delete(r.Context(), id)
	if err != nil {
		if errors.Is(err, service.ErrProductNotFound) {
			utils.WriteError(w, http.StatusNotFound,
				"not_found", "Товар не найден", nil)
			return
		}

		utils.WriteError(w, http.StatusInternalServerError,
			"internal_error", "Внутренняя ошибка сервера", nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *ProductHandler) GetStatuses(w http.ResponseWriter, r *http.Request) {
	statuses := h.service.GetStatuses()
	utils.WriteJSON(w, http.StatusOK, statuses)
}
