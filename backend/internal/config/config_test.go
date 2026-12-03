package config

import "testing"

func TestLoadFromEnvDefaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")
	t.Setenv("PORT", "")
	t.Setenv("JWT_SECRET", "")
	t.Setenv("CORS_ORIGIN", "")
	t.Setenv("SEED_ON_START", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if cfg.Port != "8080" {
		t.Fatalf("expected default port 8080, got %q", cfg.Port)
	}
	if cfg.CORSOrigin != "http://localhost:5173" {
		t.Fatalf("expected default CORS origin, got %q", cfg.CORSOrigin)
	}
	if cfg.JWTSecret == "" {
		t.Fatal("expected non-empty default JWT secret")
	}
	if cfg.SeedOnStart {
		t.Fatal("expected SeedOnStart false by default")
	}
}

func TestLoadRequiresDatabaseURL(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when DATABASE_URL is missing")
	}
}
