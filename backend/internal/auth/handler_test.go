package auth

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type memUserStore struct {
	users map[string]userRecord
}

func newMemUserStore() *memUserStore {
	return &memUserStore{users: make(map[string]userRecord)}
}

func (m *memUserStore) CreateUser(ctx context.Context, email, name, passwordHash string) (User, error) {
	for _, u := range m.users {
		if u.Email == email {
			return User{}, ErrEmailTaken
		}
	}
	u := User{ID: "11111111-1111-1111-1111-111111111111", Email: email, Name: name, CreatedAt: time.Now()}
	m.users[u.ID] = userRecord{User: u, PasswordHash: passwordHash}
	return u, nil
}

func (m *memUserStore) FindByEmail(ctx context.Context, email string) (userRecord, error) {
	for _, u := range m.users {
		if u.Email == email {
			return u, nil
		}
	}
	return userRecord{}, ErrUserNotFound
}

func (m *memUserStore) FindByID(ctx context.Context, id string) (User, error) {
	u, ok := m.users[id]
	if !ok {
		return User{}, ErrUserNotFound
	}
	return u.User, nil
}

func TestAuthHandlersFlow(t *testing.T) {
	tokens := NewTokenManager("test-secret")
	svc := NewService(newMemUserStore(), tokens)
	h := NewHandler(svc, tokens)

	// 1. Register
	regReq := httptest.NewRequest(http.MethodPost, "/api/auth/register", bytes.NewBufferString(`{"email":"Alex@Example.com","name":"Alex","password":"password123"}`))
	regRec := httptest.NewRecorder()
	h.Register(regRec, regReq)
	if regRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on register, got %d: %s", regRec.Code, regRec.Body.String())
	}

	var regBody AuthResult
	if err := json.Unmarshal(regRec.Body.Bytes(), &regBody); err != nil {
		t.Fatalf("decode register response: %v", err)
	}
	if regBody.User.Email != "alex@example.com" || regBody.Token == "" {
		t.Fatalf("unexpected register response: %+v", regBody)
	}

	// 2. Duplicate register returns 409
	dupReq := httptest.NewRequest(http.MethodPost, "/api/auth/register", bytes.NewBufferString(`{"email":"alex@example.com","name":"Alex","password":"password123"}`))
	dupRec := httptest.NewRecorder()
	h.Register(dupRec, dupReq)
	if dupRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 on duplicate register, got %d", dupRec.Code)
	}

	// 3. Login
	loginReq := httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewBufferString(`{"email":"alex@example.com","password":"password123"}`))
	loginRec := httptest.NewRecorder()
	h.Login(loginRec, loginReq)
	if loginRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on login, got %d", loginRec.Code)
	}

	// 4. Protected /me without token returns 401
	unauthReq := httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	unauthRec := httptest.NewRecorder()
	h.RequireAuth(http.HandlerFunc(h.Me)).ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", unauthRec.Code)
	}

	// 5. Protected /me with Bearer token returns 200
	meReq := httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	meReq.Header.Set("Authorization", "Bearer "+regBody.Token)
	meRec := httptest.NewRecorder()
	h.RequireAuth(http.HandlerFunc(h.Me)).ServeHTTP(meRec, meReq)
	if meRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /me, got %d: %s", meRec.Code, meRec.Body.String())
	}
}
