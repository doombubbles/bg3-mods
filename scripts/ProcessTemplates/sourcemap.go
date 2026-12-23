package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"text/template"
	"text/template/parse"
	"unicode/utf8"
)

// Positions are UTF-8 byte offsets with CRLF normalized to LF.
type templateSourceMap struct {
	Version    int                  `json:"version"`
	SourceHash string               `json:"sourceHash"`
	OutputHash string               `json:"outputHash"`
	Spans      []templateSourceSpan `json:"spans"`
}

type templateSourceSpan struct {
	SourceStart int  `json:"sourceStart"`
	SourceEnd   int  `json:"sourceEnd"`
	OutputStart int  `json:"outputStart"`
	OutputEnd   int  `json:"outputEnd"`
	Literal     bool `json:"literal,omitempty"`
}

type retainedText struct {
	start, end, sourceStart int
}

func sourceMapText(source string) (string, []retainedText, error) {
	var text strings.Builder
	var retained []retainedText
	scanner := bufio.NewScanner(strings.NewReader(source))
	offset := 0
	for scanner.Scan() {
		line := scanner.Text()
		if !strings.HasPrefix(line, "//") {
			start := text.Len()
			text.WriteString(line)
			length := len(line)
			if offset+length < len(source) && source[offset+length] == '\n' {
				length++
			}
			if length > 0 {
				end := start + length
				if n := len(retained); n > 0 && retained[n-1].end == start &&
					retained[n-1].sourceStart+start-retained[n-1].start == offset {
					retained[n-1].end = end
				} else {
					retained = append(retained, retainedText{start, end, offset})
				}
			}
			text.WriteByte('\n')
		}
		offset += len(line) + 1
	}
	return text.String(), retained, scanner.Err()
}

func renderWithSourceMap(tmpl *template.Template, name, source string, data interface{}) (bytes.Buffer, *templateSourceMap, error) {
	var output bytes.Buffer
	if !utf8.ValidString(source) {
		plain, err := renderFile(tmpl, name, stripLineComments(source), data)
		return plain, nil, err
	}
	source = strings.ReplaceAll(source, "\r\n", "\n")
	text, retained, err := sourceMapText(source)
	if err != nil {
		plain, err := renderFile(tmpl, name, stripLineComments(source), data)
		return plain, nil, err
	}
	file, err := tmpl.New(name).Parse(text)
	if err != nil {
		return output, nil, err
	}
	// Keep the shared templates used by include uninstrumented so helper
	// strings and any transformations applied to them remain ordinary text.
	traced, err := file.Clone()
	if err != nil {
		return output, nil, err
	}

	sourceMap := &templateSourceMap{Version: 1, Spans: []templateSourceSpan{}}
	type fragment struct {
		start, end int
		literal    bool
	}
	var fragments []fragment
	depth, current, outputStart := 0, 0, 0
	mark := func(id int) string {
		if id >= 0 {
			if depth == 0 {
				current, outputStart = id, output.Len()
			}
			depth++
		} else {
			depth--
			if depth == 0 && output.Len() > outputStart {
				f := fragments[current]
				sourceMap.record(retained, f.start, f.end, outputStart, output.Len(), f.literal)
			}
		}
		return ""
	}
	const hook = "__processTemplatesSourceMap"
	funcs := template.FuncMap{hook: mark}
	traced.Funcs(funcs)
	marker := template.Must(template.New(hook).Funcs(funcs).Parse("{{" + hook + " -1}}")).Tree.Root.Nodes[0]
	tree := file.Tree.Copy()
	var instrument func(*parse.ListNode)
	instrument = func(list *parse.ListNode) {
		if list == nil {
			return
		}
		nodes := make([]parse.Node, 0, len(list.Nodes))
		for _, node := range list.Nodes {
			var f fragment
			switch n := node.(type) {
			case *parse.IfNode:
				instrument(n.List)
				instrument(n.ElseList)
			case *parse.WithNode:
				instrument(n.List)
				instrument(n.ElseList)
			case *parse.RangeNode:
				instrument(n.List)
				instrument(n.ElseList)
			case *parse.TextNode:
				start := int(n.Position())
				if strings.HasPrefix(text[start:], string(n.Text)) {
					f = fragment{start, start + len(n.Text), true}
				}
			case *parse.ActionNode, *parse.TemplateNode:
				f.start, f.end = actionBounds(text, int(node.Position()))
			}
			if f.start < f.end {
				start := marker.Copy().(*parse.ActionNode)
				number := start.Pipe.Cmds[0].Args[1].(*parse.NumberNode)
				id := len(fragments)
				number.Int64, number.Text = int64(id), strconv.Itoa(id)
				fragments = append(fragments, f)
				nodes = append(nodes, start, node, marker)
			} else {
				nodes = append(nodes, node)
			}
		}
		list.Nodes = nodes
	}
	instrument(tree.Root)
	traced, err = traced.AddParseTree(name, tree)
	if err != nil {
		return output, nil, err
	}
	if err := traced.Execute(&output, data); err != nil {
		return output, nil, err
	}
	generated := output.String()
	var crlf []int
	for i := 0; i+1 < len(generated); i++ {
		if generated[i] == '\r' && generated[i+1] == '\n' {
			crlf = append(crlf, i)
		}
	}
	for i := range sourceMap.Spans {
		span := &sourceMap.Spans[i]
		span.OutputStart -= sort.SearchInts(crlf, span.OutputStart)
		span.OutputEnd -= sort.SearchInts(crlf, span.OutputEnd)
	}
	sourceMap.SourceHash = fmt.Sprintf("%x", sha256.Sum256([]byte(source)))
	sourceMap.OutputHash = fmt.Sprintf("%x", sha256.Sum256([]byte(strings.ReplaceAll(generated, "\r\n", "\n"))))
	return output, sourceMap, nil
}

func actionBounds(text string, pos int) (int, int) {
	start := strings.LastIndex(text[:pos], "{{")
	if start < 0 {
		return 0, 0
	}
	var quote byte
	for i := pos; i+1 < len(text); i++ {
		ch := text[i]
		if quote != 0 {
			if ch == '\\' && quote != '`' {
				i++
			} else if ch == quote {
				quote = 0
			}
		} else if ch == '"' || ch == '\'' || ch == '`' {
			quote = ch
		} else if ch == '}' && text[i+1] == '}' {
			return start, i + 2
		}
	}
	return 0, 0
}

func (m *templateSourceMap) record(retained []retainedText, start, end, outputStart, outputEnd int, literal bool) {
	first := sort.Search(len(retained), func(i int) bool { return retained[i].end > start })
	if !literal {
		last := sort.Search(len(retained), func(i int) bool { return retained[i].end >= end })
		if first < len(retained) && last < len(retained) {
			m.Spans = append(m.Spans, templateSourceSpan{
				retained[first].sourceStart + start - retained[first].start,
				retained[last].sourceStart + end - retained[last].start, outputStart, outputEnd, false,
			})
		}
		return
	}
	for _, run := range retained[first:] {
		if run.start >= end {
			break
		}
		left, right := max(start, run.start), min(end, run.end)
		m.Spans = append(m.Spans, templateSourceSpan{
			run.sourceStart + left - run.start, run.sourceStart + right - run.start,
			outputStart + left - start, outputStart + right - start, true,
		})
	}
}

func validateSourceMapDirectory(root, destination string) error {
	root, err := filepath.Abs(root)
	if err != nil {
		return err
	}
	destination, err = filepath.Abs(destination)
	if err != nil {
		return err
	}
	rel, err := filepath.Rel(destination, root)
	if err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return fmt.Errorf("source maps must be outside the rendered output: %s", root)
	}
	return nil
}

func (m *templateSourceMap) write(root, destination, output string, single bool) error {
	rel := filepath.Base(output)
	if !single {
		var err error
		rel, err = filepath.Rel(destination, output)
		if err != nil {
			return err
		}
	}
	path := filepath.Join(root, rel+".map.json")
	raw, err := json.Marshal(m)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return err
	}
	return os.WriteFile(path, raw, 0644)
}
