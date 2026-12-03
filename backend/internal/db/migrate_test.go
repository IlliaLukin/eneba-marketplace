package db

import (
	"io/fs"
	"strings"
	"testing"
)

func TestEmbeddedMigrationsPresent(t *testing.T) {
	entries, err := fs.ReadDir(migrationFS, "migrations")
	if err != nil {
		t.Fatalf("failed to read embedded migrations: %v", err)
	}
	if len(entries) == 0 {
		t.Fatal("expected at least one embedded migration file")
	}

	content, err := fs.ReadFile(migrationFS, "migrations/001_init.sql")
	if err != nil {
		t.Fatalf("failed to read 001_init.sql: %v", err)
	}
	sqlText := string(content)
	for _, required := range []string{
		"pg_trgm",
		"CREATE TABLE IF NOT EXISTS users",
		"CREATE TABLE IF NOT EXISTS products",
		"CREATE TABLE IF NOT EXISTS sellers",
		"CREATE TABLE IF NOT EXISTS offers",
		"CREATE TABLE IF NOT EXISTS homepage_blocks",
		"CREATE TABLE IF NOT EXISTS orders",
		"CREATE TABLE IF NOT EXISTS order_items",
		"CREATE TABLE IF NOT EXISTS digital_keys",
	} {
		if !strings.Contains(sqlText, required) {
			t.Errorf("001_init.sql missing required statement: %s", required)
		}
	}
}
