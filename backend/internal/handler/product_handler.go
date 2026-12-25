package handler

import (
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"inventorywarehouse/internal/service"
	"inventorywarehouse/internal/utils"
)

type ProductHandler struct {
	service *service.ProductService
}

func NewProductHandler(s *service.ProductService) *ProductHandler {
	return &ProductHandler{service: s}
}

func (h *ProductHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/products", h.GetAll)
	mux.HandleFunc("POST /api/products", h.Create)
	mux.HandleFunc("GET /api/products/{id}", h.GetByID)
	mux.HandleFunc("DELETE /api/products/{id}", h.Delete)
	mux.HandleFunc("GET /api/statuses", h.GetStatuses)
}

func (h *ProductHandler) Create(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name string `json:"name"`
	}
	if utils.DecodeJSON(r, &body) != nil {
		utils.WriteValidationError(w, "body", "Некорректный JSON")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	if body.Name == "" || utf8.RuneCountInString(body.Name) > 200 || strings.ContainsRune(body.Name, 0) {
		utils.WriteValidationError(w, "name", "Укажите название от 1 до 200 символов")
		return
	}
	p, err := h.service.Create(r.Context(), body.Name)
	if err != nil {
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
		return
	}
	utils.WriteJSON(w, http.StatusCreated, p)
}

func (h *ProductHandler) GetAll(w http.ResponseWriter, r *http.Request) {
	page, ok := parsePage(w, r)
	if !ok {
		return
	}
	products, err := h.service.GetAll(r.Context(), page.search, page.fetchLimit(), page.offset)
	if err != nil {
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
		return
	}
	utils.WriteJSON(w, http.StatusOK, pageItems(w, page, products))
}

func productError(w http.ResponseWriter, err error) {
	if errors.Is(err, service.ErrProductNotFound) {
		utils.WriteError(w, 404, "not_found", "Товар не найден", nil)
	} else {
		utils.WriteError(w, 500, "internal_error", "Внутренняя ошибка сервера", nil)
	}
}

func (h *ProductHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}
	p, err := h.service.GetByID(r.Context(), id)
	if err != nil {
		productError(w, err)
		return
	}
	utils.WriteJSON(w, http.StatusOK, p)
}

func (h *ProductHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, err := utils.ParseID(r.PathValue("id"))
	if err != nil {
		utils.WriteValidationError(w, "id", "Некорректный идентификатор товара")
		return
	}
	if err := h.service.Delete(r.Context(), id); err != nil {
		productError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *ProductHandler) GetStatuses(w http.ResponseWriter, r *http.Request) {
	utils.WriteJSON(w, http.StatusOK, h.service.GetStatuses())
}
