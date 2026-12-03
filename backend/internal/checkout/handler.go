package checkout

import (
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"

	"eneba-marketplace/internal/auth"
	"eneba-marketplace/internal/httpx"
)

// Handler exposes protected checkout and order history HTTP endpoints.
type Handler struct {
	repo Repository
}

// NewHandler creates a checkout Handler.
func NewHandler(repo Repository) *Handler {
	return &Handler{repo: repo}
}

// Checkout handles POST /api/checkout.
func (h *Handler) Checkout(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	var req CheckoutRequest
	if err := httpx.DecodeJSON(r, &req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_json", "invalid checkout payload")
		return
	}

	order, err := h.repo.PlaceOrder(r.Context(), userID, req)
	if err != nil {
		switch {
		case errors.Is(err, ErrValidation):
			httpx.WriteError(w, http.StatusBadRequest, "validation_error", err.Error())
		case errors.Is(err, ErrOfferNotFound):
			httpx.WriteError(w, http.StatusNotFound, "offer_not_found", err.Error())
		case errors.Is(err, ErrInsufficientStock):
			httpx.WriteError(w, http.StatusConflict, "insufficient_stock", err.Error())
		case errors.Is(err, ErrInsufficientWalletFunds):
			httpx.WriteError(w, http.StatusConflict, "insufficient_wallet_balance", err.Error())
		default:
			httpx.WriteError(w, http.StatusInternalServerError, "checkout_error", "failed to process order")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]Order{"order": order})
}

// ListOrders handles GET /api/orders.
func (h *Handler) ListOrders(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	orders, err := h.repo.ListOrders(r.Context(), userID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "orders_error", "failed to load orders")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"orders": orders})
}

// GetOrder handles GET /api/orders/{id}.
func (h *Handler) GetOrder(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	orderID := chi.URLParam(r, "id")
	order, err := h.repo.GetOrder(r.Context(), userID, orderID)
	if err != nil {
		if errors.Is(err, ErrOrderNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "order_not_found", "order not found")
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "orders_error", "failed to load order")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]Order{"order": order})
}
