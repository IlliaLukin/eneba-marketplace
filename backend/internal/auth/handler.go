package auth

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"eneba-marketplace/internal/httpx"
)

type contextKey string

const userIDContextKey contextKey = "auth_user_id"

// UserIDFromContext extracts the authenticated user's UUID from context.
func UserIDFromContext(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(userIDContextKey).(string)
	return id, ok && id != ""
}

// Handler exposes HTTP endpoints and auth middleware.
type Handler struct {
	service *Service
	tokens  *TokenManager
}

// NewHandler creates an auth Handler.
func NewHandler(service *Service, tokens *TokenManager) *Handler {
	return &Handler{service: service, tokens: tokens}
}

type registerRequest struct {
	Email    string `json:"email"`
	Name     string `json:"name"`
	Password string `json:"password"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Register handles POST /api/auth/register.
func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := httpx.DecodeJSON(r, &req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_json", "invalid request body")
		return
	}

	res, err := h.service.Register(r.Context(), req.Email, req.Name, req.Password)
	if err != nil {
		switch {
		case errors.Is(err, ErrValidation):
			httpx.WriteError(w, http.StatusBadRequest, "validation_error", err.Error())
		case errors.Is(err, ErrEmailTaken):
			httpx.WriteError(w, http.StatusConflict, "email_taken", err.Error())
		default:
			httpx.WriteError(w, http.StatusInternalServerError, "internal_error", "failed to register user")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, res)
}

// Login handles POST /api/auth/login.
func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := httpx.DecodeJSON(r, &req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_json", "invalid request body")
		return
	}

	res, err := h.service.Login(r.Context(), req.Email, req.Password)
	if err != nil {
		if errors.Is(err, ErrInvalidCredentials) {
			httpx.WriteError(w, http.StatusUnauthorized, "invalid_credentials", err.Error())
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "internal_error", "failed to log in")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, res)
}

// Me handles GET /api/auth/me.
func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	userID, ok := UserIDFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "authentication required")
		return
	}

	user, err := h.service.GetUser(r.Context(), userID)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "user no longer exists")
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "internal_error", "failed to load profile")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]User{"user": user})
}

// RequireAuth verifies the Bearer JWT and injects the user ID into request context.
func (h *Handler) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := strings.TrimSpace(r.Header.Get("Authorization"))
		if !strings.HasPrefix(header, "Bearer ") {
			httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "missing bearer token")
			return
		}

		rawToken := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
		claims, err := h.tokens.Verify(rawToken)
		if err != nil {
			httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "invalid or expired token")
			return
		}

		ctx := context.WithValue(r.Context(), userIDContextKey, claims.Sub)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
