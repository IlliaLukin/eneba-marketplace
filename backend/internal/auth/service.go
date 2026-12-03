package auth

import (
	"context"
	"errors"
	"net/mail"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrEmailTaken         = errors.New("email is already registered")
	ErrInvalidCredentials = errors.New("invalid email or password")
	ErrUserNotFound       = errors.New("user not found")
	ErrValidation         = errors.New("validation failed")
)

const tokenTTL = 7 * 24 * time.Hour

// User represents a public user profile returned to clients.
type User struct {
	ID                  string    `json:"id"`
	Email               string    `json:"email"`
	Name                string    `json:"name"`
	WalletBalanceCents  int       `json:"wallet_balance_cents"`
	CashbackEarnedCents int       `json:"cashback_earned_cents"`
	CreatedAt           time.Time `json:"created_at"`
}

// AuthResult is returned after successful registration or login.
type AuthResult struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

// userRecord is the internal persistence record including password hash.
type userRecord struct {
	User
	PasswordHash string
}

// Store defines persistence operations needed by Service.
type Store interface {
	CreateUser(ctx context.Context, email, name, passwordHash string) (User, error)
	FindByEmail(ctx context.Context, email string) (userRecord, error)
	FindByID(ctx context.Context, id string) (User, error)
}

// PGStore implements Store on PostgreSQL.
type PGStore struct {
	pool *pgxpool.Pool
}

// NewPGStore returns a PostgreSQL-backed auth store.
func NewPGStore(pool *pgxpool.Pool) *PGStore {
	return &PGStore{pool: pool}
}

func (s *PGStore) CreateUser(ctx context.Context, email, name, passwordHash string) (User, error) {
	var u User
	err := s.pool.QueryRow(ctx, `
		INSERT INTO users (email, name, password_hash)
		VALUES ($1, $2, $3)
		RETURNING id::text, email, name, wallet_balance_cents, cashback_earned_cents, created_at
	`, email, name, passwordHash).Scan(
		&u.ID, &u.Email, &u.Name, &u.WalletBalanceCents, &u.CashbackEarnedCents, &u.CreatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return User{}, ErrEmailTaken
		}
		return User{}, err
	}
	return u, nil
}

func (s *PGStore) FindByEmail(ctx context.Context, email string) (userRecord, error) {
	var rec userRecord
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, email, name, wallet_balance_cents, cashback_earned_cents, password_hash, created_at
		FROM users
		WHERE email = $1
	`, email).Scan(
		&rec.ID, &rec.Email, &rec.Name, &rec.WalletBalanceCents, &rec.CashbackEarnedCents, &rec.PasswordHash, &rec.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return userRecord{}, ErrUserNotFound
		}
		return userRecord{}, err
	}
	return rec, nil
}

func (s *PGStore) FindByID(ctx context.Context, id string) (User, error) {
	var u User
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, email, name, wallet_balance_cents, cashback_earned_cents, created_at
		FROM users
		WHERE id = $1::uuid
	`, id).Scan(
		&u.ID, &u.Email, &u.Name, &u.WalletBalanceCents, &u.CashbackEarnedCents, &u.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return User{}, ErrUserNotFound
		}
		return User{}, err
	}
	return u, nil
}

// Service implements registration, login, and profile retrieval.
type Service struct {
	store  Store
	tokens *TokenManager
}

// NewService wires an auth Service.
func NewService(store Store, tokens *TokenManager) *Service {
	return &Service{store: store, tokens: tokens}
}

// Register validates input, hashes the password, creates a user, and issues a JWT.
func (s *Service) Register(ctx context.Context, email, name, password string) (AuthResult, error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	cleanName := strings.TrimSpace(name)

	if _, err := mail.ParseAddress(cleanEmail); err != nil {
		return AuthResult{}, newValidationError("valid email is required")
	}
	if len(cleanName) < 2 {
		return AuthResult{}, newValidationError("name must be at least 2 characters")
	}
	if len(password) < 6 {
		return AuthResult{}, newValidationError("password must be at least 6 characters")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return AuthResult{}, err
	}

	u, err := s.store.CreateUser(ctx, cleanEmail, cleanName, string(hash))
	if err != nil {
		return AuthResult{}, err
	}

	token, err := s.tokens.Sign(u.ID, u.Email, tokenTTL)
	if err != nil {
		return AuthResult{}, err
	}
	return AuthResult{Token: token, User: u}, nil
}

// Login authenticates an existing user and issues a JWT.
func (s *Service) Login(ctx context.Context, email, password string) (AuthResult, error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	if cleanEmail == "" || password == "" {
		return AuthResult{}, ErrInvalidCredentials
	}

	rec, err := s.store.FindByEmail(ctx, cleanEmail)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			return AuthResult{}, ErrInvalidCredentials
		}
		return AuthResult{}, err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(rec.PasswordHash), []byte(password)); err != nil {
		return AuthResult{}, ErrInvalidCredentials
	}

	token, err := s.tokens.Sign(rec.ID, rec.Email, tokenTTL)
	if err != nil {
		return AuthResult{}, err
	}
	return AuthResult{Token: token, User: rec.User}, nil
}

// GetUser fetches a user profile by ID.
func (s *Service) GetUser(ctx context.Context, userID string) (User, error) {
	return s.store.FindByID(ctx, userID)
}

type validationError struct {
	msg string
}

func (e validationError) Error() string { return e.msg }
func (e validationError) Unwrap() error { return ErrValidation }

func newValidationError(msg string) error {
	return validationError{msg: msg}
}
