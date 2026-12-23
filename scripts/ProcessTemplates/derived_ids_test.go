package main

import (
	"regexp"
	"strings"
	"testing"
)

var handlePattern = regexp.MustCompile(`^h[0-9a-f]{8}g[0-9a-f]{4}g5[0-9a-f]{3}g[89ab][0-9a-f]{3}g[0-9a-f]{12}$`)

func TestLocaHandleIsStableAndWellFormed(t *testing.T) {
	got := locaHandle("Spellcrafting", "Spellcrafter.Selectors.Bases.Name")
	if !handlePattern.MatchString(got) {
		t.Fatalf("malformed handle %q", got)
	}
	if again := locaHandle("Spellcrafting", "Spellcrafter.Selectors.Bases.Name"); again != got {
		t.Fatalf("handle not deterministic: %q vs %q", got, again)
	}
	if split := locaHandle("Spellcrafting", "Spellcrafter", "Selectors.Bases", "Name"); split != got {
		t.Fatalf("split parts gave %q, want %q", split, got)
	}
}

func TestLocaHandleDependsOnModAndKey(t *testing.T) {
	base := locaHandle("Spellcrafting", "A.Name")
	for _, other := range []string{
		locaHandle("DoombubblesTweaks", "A.Name"),
		locaHandle("Spellcrafting", "A.Description"),
	} {
		if other == base {
			t.Fatalf("expected distinct handles, both %q", base)
		}
	}
}

func TestModNameFromSource(t *testing.T) {
	cases := []struct {
		source     string
		singleFile bool
		want       string
	}{
		{"Spellcrafting", false, "Spellcrafting"},
		{"./Spellcrafting/", false, "Spellcrafting"},
		{"Spellcrafting/Localization/English/Spellcrafter.loca.xml", true, "Spellcrafting"},
		{"./Spellcrafting/Public/x.txt", true, "Spellcrafting"},
	}
	for _, c := range cases {
		if got := modNameFromSource(c.source, c.singleFile); got != c.want {
			t.Errorf("modNameFromSource(%q, %v) = %q, want %q", c.source, c.singleFile, got, c.want)
		}
	}
}

// Pinned so a refactor can't silently regenerate handles already used by mods.
func TestLocaHandleKnownValue(t *testing.T) {
	requireEqual(t, locaHandle("Spellcrafting", "Class.Name"), "h9d2e9165g6226g57eagbbb0g34768376bcb6")
}

var uuidPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

func TestDerivedUUIDIsStableAndSeparateFromHandles(t *testing.T) {
	got := derivedUUID("Spellcrafting", "Selectors.Bases.ProgressionDescription")
	if !uuidPattern.MatchString(got) {
		t.Fatalf("malformed uuid %q", got)
	}
	requireEqual(t, derivedUUID("Spellcrafting", "Selectors", "Bases", "ProgressionDescription"), got)
	if other := derivedUUID("DoombubblesTweaks", "Selectors.Bases.ProgressionDescription"); other == got {
		t.Fatalf("expected per-mod uuids, both %q", got)
	}
	handle := locaHandle("Spellcrafting", "Selectors.Bases.ProgressionDescription")
	if strings.ReplaceAll(handle[1:], "g", "-") == got {
		t.Fatalf("uuid and handle share a value: %q", got)
	}
}
