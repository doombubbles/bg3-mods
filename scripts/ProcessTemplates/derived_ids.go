package main

import (
	"path/filepath"
	"strings"

	"github.com/google/uuid"
)

// Changing either root or the name/key scheme regenerates every derived ID.
// Separate roots keep a key's handle and UUID unrelated.
var (
	locaHandleRoot  = uuid.MustParse("6f0e6c1a-3b8e-4d2a-9c41-2b7d5e8a0f13")
	derivedUUIDRoot = uuid.MustParse("c3a9e2d4-7b1f-4e58-a6d0-91f4b8c2e735")
)

// derivedID is a UUIDv5 of the key within a per-mod UUIDv5 namespace under root.
// Parts are joined with "." so ("Mod", "A.B") == ("Mod", "A", "B").
func derivedID(root uuid.UUID, modName string, parts ...string) uuid.UUID {
	namespace := uuid.NewSHA1(root, []byte(modName))
	return uuid.NewSHA1(namespace, []byte(strings.Join(parts, ".")))
}

// locaHandle is a stable BG3 contentuid for a mod and key, formatted as h…g….
func locaHandle(modName string, parts ...string) string {
	id := derivedID(locaHandleRoot, modName, parts...)
	return "h" + strings.ReplaceAll(id.String(), "-", "g")
}

// derivedUUID is a stable plain UUID for a mod and key, for guid fields.
func derivedUUID(modName string, parts ...string) string {
	return derivedID(derivedUUIDRoot, modName, parts...).String()
}

// A single-file source like "Mod/Localization/x.loca.xml" still belongs to "Mod".
func modNameFromSource(source string, isSingleFile bool) string {
	cleaned := filepath.ToSlash(filepath.Clean(source))
	if isSingleFile {
		return strings.SplitN(strings.TrimPrefix(cleaned, "./"), "/", 2)[0]
	}
	return filepath.Base(cleaned)
}
