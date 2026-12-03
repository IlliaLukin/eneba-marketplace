package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

var (
	ErrInvalidToken = errors.New("invalid token")
	ErrExpiredToken = errors.New("token expired")
)

// Claims represents the authenticated user identity stored inside a JWT.
type Claims struct {
	Sub   string `json:"sub"`
	Email string `json:"email"`
	Exp   int64  `json:"exp"`
	Iat   int64  `json:"iat"`
}

// TokenManager signs and verifies HS256 JWT tokens without external dependencies.
type TokenManager struct {
	secret []byte
	nowFn  func() time.Time
}

// NewTokenManager creates a TokenManager using the provided HMAC secret.
func NewTokenManager(secret string) *TokenManager {
	return &TokenManager{
		secret: []byte(secret),
		nowFn:  time.Now,
	}
}

// Sign creates an HS256 JWT valid for ttl.
func (tm *TokenManager) Sign(userID, email string, ttl time.Duration) (string, error) {
	now := tm.nowFn().UTC()
	headerJSON := `{"alg":"HS256","typ":"JWT"}`
	claims := Claims{
		Sub:   userID,
		Email: email,
		Iat:   now.Unix(),
		Exp:   now.Add(ttl).Unix(),
	}
	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}

	headerEnc := base64.RawURLEncoding.EncodeToString([]byte(headerJSON))
	payloadEnc := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := headerEnc + "." + payloadEnc

	sig := tm.signHS256(signingInput)
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(sig), nil
}

// Verify validates signature and expiration and returns the decoded Claims.
func (tm *TokenManager) Verify(token string) (Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return Claims{}, ErrInvalidToken
	}

	signingInput := parts[0] + "." + parts[1]
	gotSig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return Claims{}, ErrInvalidToken
	}

	expectedSig := tm.signHS256(signingInput)
	if !hmac.Equal(gotSig, expectedSig) {
		return Claims{}, ErrInvalidToken
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return Claims{}, ErrInvalidToken
	}

	var claims Claims
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return Claims{}, ErrInvalidToken
	}

	if claims.Sub == "" || tm.nowFn().UTC().Unix() > claims.Exp {
		return Claims{}, ErrExpiredToken
	}

	return claims, nil
}

func (tm *TokenManager) signHS256(input string) []byte {
	mac := hmac.New(sha256.New, tm.secret)
	mac.Write([]byte(input))
	return mac.Sum(nil)
}
