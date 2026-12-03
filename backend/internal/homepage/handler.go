package homepage

import (
	"net/http"

	"eneba-marketplace/internal/httpx"
)

// Handler serves dynamic homepage blocks.
type Handler struct {
	assembler *Assembler
}

// NewHandler creates a homepage Handler.
func NewHandler(assembler *Assembler) *Handler {
	return &Handler{assembler: assembler}
}

// GetHomepage handles GET /api/homepage.
func (h *Handler) GetHomepage(w http.ResponseWriter, r *http.Request) {
	blocks, err := h.assembler.Assemble(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "homepage_error", "failed to assemble homepage blocks")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"blocks": blocks})
}
