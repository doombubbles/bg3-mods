package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"text/template"
)

func TestExtractMarkdownSection(t *testing.T) {
	for _, test := range []struct {
		name, source, heading, want string
	}{
		{"nested and fenced headings", "# Class\n\n## **Casting**\n\nDescription\n\n### Mana\n\n```md\n## Example\n```\n\n> ## Quoted\n\n## Equipment\n\nOther", "Casting", "Description\n\n### Mana\n\n```md\n## Example\n```\n\n> ## Quoted"},
		{"Setext heading", "Casting\r\n-------\r\n\r\nDescription\r\n\r\nEquipment\r\n---------\r\nOther", "Casting", "Description"},
		{"empty peer heading", "## Casting\n\nDescription\n\n##\n\nOther", "Casting", "Description"},
		{"linked title at EOF", "# Class\n\n## [[Casting | Class#casting]]\nDescription", "Casting", "Description"},
		{"empty section", "## Casting", "Casting", ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			got, err := extractMarkdownSection(test.source, test.heading)
			if err != nil {
				t.Fatal(err)
			}
			requireEqual(t, got, test.want)
		})
	}
}

func TestMarkdownSectionHeadingErrors(t *testing.T) {
	for _, test := range []struct{ source, want string }{
		{"# Class\n", "was not found"},
		{"# Class\n\n## Mana\n\n## Mana\n", "is ambiguous"},
	} {
		_, err := extractMarkdownSection(test.source, "Mana")
		if err == nil || !strings.Contains(err.Error(), test.want) {
			t.Fatalf("expected %q, got %v", test.want, err)
		}
	}
}

func TestExtractMarkdownExcerpt(t *testing.T) {
	source := "# Class\r\n\r\n```md\r\n<!-- excerpt: overview -->\r\n```\r\n\r\n" +
		"> <!-- excerpt: overview -->\r\n\r\n" +
		"<!-- excerpt: other -->\r\nOther\r\n<!-- /excerpt: other -->\r\n\r\n" +
		"<!-- excerpt: Overview -->\r\n\r\nFirst paragraph.\r\n\r\n## Heading inside the excerpt\r\n\r\n" +
		"<!-- /excerpt: overview -->\r\n\r\nOutside."
	got, err := extractMarkdownExcerpt(source, "overview")
	if err != nil {
		t.Fatal(err)
	}
	requireEqual(t, got, "First paragraph.\r\n\r\n## Heading inside the excerpt")
}

func TestMarkdownExcerptMarkerErrors(t *testing.T) {
	start, end := "<!-- excerpt: overview -->\n", "<!-- /excerpt: overview -->\n"
	for _, test := range []struct{ source, want string }{
		{"# Class\n", "was not found"},
		{start + "<!-- /excerpt: other -->\n", "missing its closing marker"},
		{end + start, "closes before it opens"},
		{start + end + start + end, "multiple opening markers"},
		{start + end + end, "multiple closing markers"},
	} {
		_, err := extractMarkdownExcerpt(test.source, "overview")
		if err == nil || !strings.Contains(err.Error(), test.want) {
			t.Fatalf("expected %q, got %v", test.want, err)
		}
	}
}

func TestSourceAwareMarkdownSection(t *testing.T) {
	root := t.TempDir()
	source := "# Class\n\n## Casting\n\nRead [[Mana | #mana]].\n\n### Mana\n\nDetails."
	sections := make(markdownSections)
	tmpl := template.Must(template.New("description").Funcs(template.FuncMap{"mdSection": sections.include}).
		Parse("# Description\n\n{{ . | mdSection \"Casting\" \"Class\" }}"))
	var description strings.Builder
	if err := tmpl.Execute(&description, source); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"Class.md":        source,
		"Description.md":  description.String(),
		"Other.md":        "Read [[Mana]].",
		"!wikilinks.yaml": "concepts: {}",
	} {
		if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	if err := processWikiLinks(root, filepath.Join(root, "!wikilinks.yaml"), sections); err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{
		"Description.md": "# Description\n\nRead [Mana](<Class#mana>).\n\n### Mana\n\nDetails.",
		"Other.md":       "Read [Mana](<Class#mana>).",
	} {
		got, err := os.ReadFile(filepath.Join(root, name))
		if err != nil {
			t.Fatal(err)
		}
		requireEqual(t, string(got), want)
	}
}

func TestSourceAwareMarkdownExcerpt(t *testing.T) {
	source := "<!-- excerpt: overview -->\nRead [[Mana | #mana]].\n<!-- /excerpt: overview -->\n\n## Mana"
	path := filepath.Join(t.TempDir(), "Class.md")
	if err := os.WriteFile(path, []byte(source), 0644); err != nil {
		t.Fatal(err)
	}
	index, err := buildWikiIndex([]string{path})
	if err != nil {
		t.Fatal(err)
	}
	sections := make(markdownSections)
	marker, err := sections.includeExcerpt("overview", "Class", source)
	if err != nil {
		t.Fatal(err)
	}
	got, _, err := sections.expand([]byte(marker), "Description", index)
	if err != nil {
		t.Fatal(err)
	}
	requireEqual(t, string(got), "Read [Mana](<Class#mana>).")
}
