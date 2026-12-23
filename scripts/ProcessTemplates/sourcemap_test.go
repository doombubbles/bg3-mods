package main

import (
	"strings"
	"testing"
	"text/template"
)

func TestSourceMapTracksRepeatedOutputAndOriginalOffsets(t *testing.T) {
	source := "é\r\n// stripped\r\n{{ range . -}}\r\nrow {{ printf \"}}%s\" . }}\r\n{{ else }}empty\r\n{{ end }}tail"
	tmpl := template.New("root")
	values := []string{"alpha", "beta"}
	plain, err := renderFile(tmpl, "fixture", stripLineComments(source), values)
	if err != nil {
		t.Fatal(err)
	}
	rendered, mapping, err := renderWithSourceMap(tmpl, "fixture", source, values)
	if err != nil {
		t.Fatal(err)
	}
	if rendered.String() != plain.String() {
		t.Fatalf("mapped render changed output: %q != %q", rendered.String(), plain.String())
	}

	normalized := strings.ReplaceAll(source, "\r\n", "\n")
	var expressions, rows []string
	for _, span := range mapping.Spans {
		original := normalized[span.SourceStart:span.SourceEnd]
		result := rendered.String()[span.OutputStart:span.OutputEnd]
		if span.Literal && original != result {
			t.Errorf("literal map mismatch: %q != %q", original, result)
		}
		if original == "row " {
			rows = append(rows, result)
		}
		if original == "{{ printf \"}}%s\" . }}" {
			expressions = append(expressions, result)
		}
	}
	if strings.Join(rows, "|") != "row |row " || strings.Join(expressions, "|") != "}}alpha|}}beta" {
		t.Errorf("expected both loop occurrences, got rows %q expressions %q", rows, expressions)
	}
}

func TestSourceMapTreatsHelperOutputsAsCallSites(t *testing.T) {
	tmpl := template.New("root").Funcs(template.FuncMap{"upper": strings.ToUpper})
	tmpl.Funcs(template.FuncMap{"include": include(tmpl)})
	template.Must(tmpl.Parse(`{{ define "helper" }}mixed{{ end }}`))
	source := `a{{ include "helper" | upper }}b{{ template "helper" }}c`
	rendered, mapping, err := renderWithSourceMap(tmpl, "fixture", source, nil)
	if err != nil {
		t.Fatal(err)
	}
	if got := rendered.String(); got != "aMIXEDbmixedc\n" {
		t.Fatalf("unexpected rendered output %q", got)
	}
	var calls []string
	for _, span := range mapping.Spans {
		if !span.Literal {
			calls = append(calls, source[span.SourceStart:span.SourceEnd])
		}
	}
	if got := strings.Join(calls, "|"); got != `{{ include "helper" | upper }}|{{ template "helper" }}` {
		t.Errorf("unexpected call site mappings %q", got)
	}
}
