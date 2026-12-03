package wallet

import (
	"errors"
	"net/http"

	"eneba-marketplace/internal/auth"
	"eneba-marketplace/internal/httpx"
)

// Handler exposes protected account overview and test wallet endpoints.
type Handler struct {
	repo Repository
}

// NewHandler creates a wallet Handler.
func NewHandler(repo Repository) *Handler {
	return &Handler{repo: repo}
}

// GetOverview handles GET /api/account/overview.
func (h *Handler) GetOverview(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	overview, err := h.repo.GetOverview(r.Context(), userID)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "user_not_found", err.Error())
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "overview_error", "failed to load account overview")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, overview)
}

// TopUp handles POST /api/account/wallet/topup.
func (h *Handler) TopUp(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	var req TopUpRequest
	if err := httpx.DecodeJSON(r, &req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_json", "invalid top-up payload")
		return
	}
	if req.AmountCents < MinTopUpCents || req.AmountCents > MaxTopUpCents {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_amount", ErrInvalidAmount.Error())
		return
	}

	res, err := h.repo.TopUp(r.Context(), userID, req.AmountCents)
	if err != nil {
		switch {
		case errors.Is(err, ErrInvalidAmount):
			httpx.WriteError(w, http.StatusBadRequest, "invalid_amount", err.Error())
		case errors.Is(err, ErrUserNotFound):
			httpx.WriteError(w, http.StatusNotFound, "user_not_found", err.Error())
		default:
			httpx.WriteError(w, http.StatusInternalServerError, "topup_error", "failed to top up wallet")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, res)
}
