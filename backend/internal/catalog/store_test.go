package catalog

import (
	"strings"
	"testing"
)

func TestEscapeILIKE(t *testing.T) {
	got := escapeILIKE(`100%_test\game`)
	want := `100\%\_test\\game`
	if got != want {
		t.Fatalf("expected %q, got %q", want, got)
	}
}

func TestBuildWhereClauseSingleLetterPrefix(t *testing.T) {
	whereSQL, args := buildWhereClause(ListParams{Query: "e"})
	if len(args) != 1 || args[0] != "e" {
		t.Fatalf("unexpected args for single-letter query: %+v", args)
	}
	if !strings.Contains(whereSQL, "ILIKE $1 || '%'") {
		t.Fatalf("expected title-start prefix clause, got: %s", whereSQL)
	}
	if !strings.Contains(whereSQL, "ILIKE '% ' || $1 || '%'") {
		t.Fatalf("expected word-start prefix clause, got: %s", whereSQL)
	}
	if strings.Contains(whereSQL, "word_similarity") {
		t.Fatalf("single-letter query should not invoke trigram similarity: %s", whereSQL)
	}
}

func TestBuildWhereClauseMultiCharFuzzyAndOrder(t *testing.T) {
	whereSQL, whereArgs := buildWhereClause(ListParams{Query: "cyb%"})
	if len(whereArgs) != 2 || whereArgs[0] != `cyb\%` || whereArgs[1] != "cyb%" {
		t.Fatalf("unexpected multi-char args: %+v", whereArgs)
	}
	if !strings.Contains(whereSQL, "word_similarity($2, p.title)") {
		t.Fatalf("expected trigram clause referencing raw arg $2, got: %s", whereSQL)
	}

	orderSQL, orderArgs := buildOrderClause(ListParams{Query: "cyb", Sort: "relevance"}, 3)
	if len(orderArgs) != 2 || orderArgs[0] != "cyb" || orderArgs[1] != "cyb" {
		t.Fatalf("unexpected order args: %+v", orderArgs)
	}
	if !strings.Contains(orderSQL, "WHEN p.title ILIKE $3 || '%' ESCAPE '\\' THEN 5.0") {
		t.Fatalf("expected prefix priority 5.0 in order clause, got: %s", orderSQL)
	}
	if !strings.Contains(orderSQL, "word_similarity($4, p.title)") {
		t.Fatalf("expected raw trigram arg $4 in order clause, got: %s", orderSQL)
	}
}
