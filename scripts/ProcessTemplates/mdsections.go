package main

import (
	"bytes"
	"fmt"
	"regexp"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
	"github.com/yuin/goldmark/util"
)

// Goldmark's heading text segments omit the ATX markup and Setext underline.
// Record the opening line so we can slice out the whole heading, even when empty.
type sectionHeadingParser struct {
	parser.BlockParser
	setext bool
}

const sectionHeadingRange = "mdSectionHeadingRange"

func (p sectionHeadingParser) Open(parent ast.Node, reader text.Reader, context parser.Context) (ast.Node, parser.State) {
	_, line := reader.PeekLine()
	node, state := p.BlockParser.Open(parent, reader, context)
	if node != nil && parent.Kind() == ast.KindDocument {
		start := line.Start
		if p.setext {
			start = context.LastOpenedBlock().Node.Lines().At(0).Start
		}
		source := reader.Source()
		start = bytes.LastIndexByte(source[:start], '\n') + 1
		node.SetAttributeString(sectionHeadingRange, sourceRange{Start: start, End: line.Stop})
	}
	return node, state
}

var sectionParser = goldmark.New(goldmark.WithParserOptions(parser.WithBlockParsers(
	// Run immediately before the default Setext and ATX heading parsers.
	util.Prioritized(sectionHeadingParser{BlockParser: parser.NewSetextHeadingParser(), setext: true}, 99),
	util.Prioritized(sectionHeadingParser{BlockParser: parser.NewATXHeadingParser()}, 599),
))).Parser()

var excerptBoundaryPattern = regexp.MustCompile(`^<!--[ \t]*(/?)excerpt:[ \t]*([A-Za-z0-9_-]+)[ \t]*-->$`)

func extractMarkdownExcerpt(markdown, name string) (string, error) {
	source := []byte(markdown)
	document := sectionParser.Parse(text.NewReader(source))
	start, end := -1, -1
	for node := document.FirstChild(); node != nil; node = node.NextSibling() {
		comment, ok := node.(*ast.HTMLBlock)
		if !ok || comment.HTMLBlockType != ast.HTMLBlockType2 || comment.Lines().Len() != 1 || comment.HasClosure() {
			continue
		}
		line := comment.Lines().At(0)
		marker := excerptBoundaryPattern.FindStringSubmatch(strings.TrimSpace(string(line.Value(source))))
		if marker == nil || !strings.EqualFold(marker[2], name) {
			continue
		}
		if marker[1] == "" {
			if start >= 0 {
				return "", fmt.Errorf("Markdown excerpt %q has multiple opening markers", name)
			}
			start = line.Stop
		} else {
			if start < 0 {
				return "", fmt.Errorf("Markdown excerpt %q closes before it opens", name)
			}
			if end >= 0 {
				return "", fmt.Errorf("Markdown excerpt %q has multiple closing markers", name)
			}
			end = line.Start
		}
	}
	if start < 0 {
		return "", fmt.Errorf("Markdown excerpt %q was not found", name)
	}
	if end < 0 {
		return "", fmt.Errorf("Markdown excerpt %q is missing its closing marker", name)
	}
	return strings.Trim(markdown[start:end], "\r\n"), nil
}

func extractMarkdownSection(markdown, heading string) (string, error) {
	source := []byte(markdown)
	document := sectionParser.Parse(text.NewReader(source))
	start, end, level := 0, len(source), 0
	for node := document.FirstChild(); node != nil; node = node.NextSibling() {
		h, ok := node.(*ast.Heading)
		if !ok {
			continue
		}
		savedRange, ok := h.AttributeString(sectionHeadingRange)
		if !ok {
			continue
		}
		bounds := savedRange.(sourceRange)
		if level != 0 && h.Level <= level && end == len(source) {
			end = bounds.Start
		}
		if !strings.EqualFold(cleanHeadingName(string(h.Text(source))), heading) {
			continue
		}
		if level != 0 {
			return "", fmt.Errorf("Markdown heading %q is ambiguous", heading)
		}
		start, level = bounds.End, h.Level
	}
	if level == 0 {
		return "", fmt.Errorf("Markdown heading %q was not found", heading)
	}
	return strings.Trim(markdown[start:end], "\r\n"), nil
}

type markdownSection struct {
	body       string
	sourcePage string
}

type markdownSections map[string]markdownSection

var markdownSectionMarker = regexp.MustCompile(`<!-- process-templates:mdSection:[0-9]+ -->`)

func (sections markdownSections) include(heading string, args ...string) (string, error) {
	return sections.includeMarkdown("mdSection", "heading", extractMarkdownSection, heading, args)
}

func (sections markdownSections) includeExcerpt(name string, args ...string) (string, error) {
	return sections.includeMarkdown("mdExcerpt", "excerpt name", extractMarkdownExcerpt, name, args)
}

func (sections markdownSections) includeMarkdown(function, label string, extract func(string, string) (string, error), name string, args []string) (string, error) {
	if len(args) < 1 || len(args) > 2 {
		return "", fmt.Errorf("%s expects a %s, optional wiki source page, and Markdown text", function, label)
	}
	name = strings.TrimSpace(name)
	if name == "" {
		return "", fmt.Errorf("%s requires a non-empty %s", function, label)
	}
	body, err := extract(args[len(args)-1], name)
	if err != nil || len(args) == 1 {
		return body, err
	}
	sourcePage := strings.TrimSpace(args[0])
	if sections == nil || sourcePage == "" {
		return "", fmt.Errorf("%s requires a source page name from the Wiki build", function)
	}
	if markdownSectionMarker.MatchString(body) {
		return "", fmt.Errorf("%s cannot include another source-aware Markdown excerpt or section", function)
	}
	marker := fmt.Sprintf("<!-- process-templates:mdSection:%d -->", len(sections))
	sections[marker] = markdownSection{body: body, sourcePage: sourcePage}
	return marker, nil
}

func (sections markdownSections) expand(markdown []byte, currentPage string, index *wikiIndex) ([]byte, bool, error) {
	if len(sections) == 0 {
		return markdown, false, nil
	}
	var expandErr error
	changed := false
	result := markdownSectionMarker.ReplaceAllFunc(markdown, func(marker []byte) []byte {
		section, exists := sections[string(marker)]
		if !exists || expandErr != nil {
			return marker
		}
		page := index.Pages[normalizeWikiName(section.sourcePage)]
		if page == nil {
			expandErr = fmt.Errorf("unknown source wiki page %q for Markdown excerpt or section", section.sourcePage)
			return marker
		}
		body, _, err := expandWikiLinksFrom([]byte(section.body), page.Name, currentPage, index)
		if err != nil {
			expandErr = err
			return marker
		}
		changed = true
		return body
	})
	return result, changed, expandErr
}
