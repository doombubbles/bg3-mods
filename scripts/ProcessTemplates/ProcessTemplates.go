package main

import (
	"bufio"
	"bytes"
	"encoding/xml"
	"fmt"
	"io"
	"log"
	"math/big"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"text/template"

	"github.com/Masterminds/sprig/v3"
	jsoniter "github.com/simonwu-os/json-iterator-go"
	flag "github.com/spf13/pflag"
	"sigs.k8s.io/yaml"
)

var json = jsoniter.ConfigCompatibleWithStandardLibrary

const sharedTemplateExtension = ".tpl"

var nonTemplateExtensions = []string{
	".dds",
	".gr2",
	".png",
}

var src (string)
var destination (string)
var valuesFiles ([]string)
var resultValues (string)
var singleFile = false
var incremental = false
var sourceMaps string

type Values map[string]interface{}
type AnyValue interface{}

func main() {
	// Get the current directory
	rootDir, err := os.Getwd()
	if err != nil {
		log.Fatalf("error getting current directory: %v", err)
	}

	flag.StringVarP(&src, "source", "s", filepath.Base(rootDir), "The source folder to read from")
	flag.StringVarP(&destination, "destination", "d", "build/"+filepath.Base(rootDir), "The destination folder to put things in")
	flag.StringArrayVarP(&valuesFiles, "values", "v", []string{}, "Places to read values files from other than the source folder")
	flag.StringVarP(&resultValues, "result-values", "r", "build/values.yaml", "Place to save the result values to, if any")
	flag.BoolVar(&incremental, "incremental", false, "Preserve and skip existing static output files")
	flag.StringVar(&sourceMaps, "source-maps", "", "Directory for rendered text source maps")
	flag.Parse()

	singleFile = filepath.Ext(src) != "" && filepath.Ext(destination) != ""
	isWiki := !singleFile && strings.EqualFold(filepath.Base(filepath.Clean(src)), "Wiki")
	var sections markdownSections
	if isWiki {
		sections = make(markdownSections)
	}
	if sourceMaps != "" && !isWiki {
		if err := validateSourceMapDirectory(sourceMaps, destination); err != nil {
			log.Fatal(err)
		}
	}

	// Delete all files in the build directory
	err = cleanBuildDirectory(destination, incremental)
	if err != nil {
		log.Fatalf("error cleaning build directory: %v", err)
	}

	// Build the values map
	values := make(Values)
	for _, valuePath := range append(valuesFiles, src) {
		err = buildValuesMap(valuePath, &values)
		if err != nil {
			log.Fatalf("error building values map: %v", err)
		}
	}

	funcMap := template.FuncMap{}
	tmpl := template.New("template")

	funcMap["include"] = include(tmpl)
	funcMap["getf"] = getf
	funcMap["mdSection"] = sections.include
	funcMap["mdExcerpt"] = sections.includeExcerpt
	funcMap["loca"] = func(mod, key string, args ...interface{}) (string, error) {
		localization, _ := values["loca"].(Values)
		return namedLocalization(localization, mod, key, args...)
	}
	funcMap["linkLocalizedTerms"] = linkLocalizedTerms
	funcMap["rootValues"] = func() Values {
		return values
	}
	funcMap["ireplace"] = func(old string, new string, src string) string {
		searchRegex := regexp.MustCompile("(?i)" + old)
		return searchRegex.ReplaceAllString(src, new)
	}
	funcMap["packVersion"] = func(major, minor, revision, build uint32) string {
		return packVersion(major, minor, revision, build).String()
	}
	funcMap["packVersionS"] = func(versionStr string) string {
		result, err := packVersionS(versionStr)
		if err != nil {
			return fmt.Sprintf("error: %v", err)
		}
		return result.String()
	}
	funcMap["readFile"] = func(path string) (string, error) {
		data, err := os.ReadFile(path)
		if err != nil {
			return "", fmt.Errorf("readFile error: %w", err)
		}
		return string(data), nil
	}
	modName := modNameFromSource(src, singleFile)
	funcMap["handle"] = func(parts ...string) string {
		return locaHandle(modName, parts...)
	}
	funcMap["handleFor"] = locaHandle
	funcMap["uuid"] = func(parts ...string) string {
		return derivedUUID(modName, parts...)
	}
	funcMap["uuidFor"] = derivedUUID
	funcMap["tpl"] = func(tmplStr string, data interface{}) (string, error) {
		t, err := template.New("inline").Funcs(sprig.FuncMap()).Funcs(funcMap).Parse(tmplStr)
		if err != nil {
			return "", fmt.Errorf("tpl parse error: %w", err)
		}
		var buf bytes.Buffer
		if err := t.Execute(&buf, data); err != nil {
			return "", fmt.Errorf("tpl execute error: %w", err)
		}
		return buf.String(), nil
	}

	// Apply sprig after custom functions so they don't override yours
	tmpl.Funcs(sprig.FuncMap()).Funcs(funcMap)

	// Defines in .tpl files must be parsed up front so they are visible to every
	// file, not just ones that filepath.Walk happens to reach later.
	err = parseSharedTemplates(src, tmpl)
	if err != nil {
		log.Fatalf("error parsing shared templates: %v", err)
	}

	// Walk through and process all files
	err = filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		return processFile(path, info, err, values, tmpl)
	})
	if err != nil {
		log.Fatalf("error walking the path: %v", err)
		os.Exit(1)
	}

	if isWiki {
		if err := processWikiLinks(destination, filepath.Join(src, "!wikilinks.yaml"), sections); err != nil {
			log.Fatalf("error processing wiki links: %v", err)
		}
	}
}

func parseSharedTemplates(root string, tmpl *template.Template) error {
	return filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if info.IsDir() || filepath.Ext(path) != sharedTemplateExtension {
			return nil
		}
		content, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		if _, err := tmpl.Parse(stripLineComments(string(content))); err != nil {
			return fmt.Errorf("%s: %w", path, err)
		}
		return nil
	})
}

func stripLineComments(content string) string {
	var builder strings.Builder
	scanner := bufio.NewScanner(strings.NewReader(content))
	for scanner.Scan() {
		line := scanner.Text()
		if !strings.HasPrefix(line, "//") {
			builder.WriteString(line + "\n")
		}
	}
	if err := scanner.Err(); err != nil {
		fmt.Println("Error reading string:", err)
	}
	return builder.String()
}

func cleanBuildDirectory(path string, preserveStatic bool) error {
	// Create build directory if not exists
	if _, err := os.Stat(path); os.IsNotExist(err) {
		if err := os.MkdirAll(path, os.ModePerm); err != nil {
			return err
		}
	}

	if preserveStatic {
		err := filepath.Walk(path, func(currentPath string, info os.FileInfo, err error) error {
			if err != nil {
				return err
			}
			if info.IsDir() || isExcluded(currentPath) {
				return nil
			}
			return os.Remove(currentPath)
		})
		if err != nil {
			return err
		}

		log.Println("Build directory cleaned; existing static files preserved")
		return nil
	}

	// Remove the results directory if it exists
	err := os.RemoveAll(path)
	if err != nil {
		return err
	}

	log.Println("Build directory cleaned")
	return nil
}

func asValues(value AnyValue) (Values, bool) {
	switch value := value.(type) {
	case Values:
		return value, true
	case map[string]interface{}:
		return Values(value), true
	default:
		return nil, false
	}
}

// Maps merge recursively; all other values, including lists and null, are
// replaced by the later source. False, zero, and empty strings are overrides.
func mergeValues(existing, incoming AnyValue) AnyValue {
	oldMap, oldIsMap := asValues(existing)
	newMap, newIsMap := asValues(incoming)
	if !oldIsMap || !newIsMap {
		return incoming
	}
	for key, value := range newMap {
		oldMap[key] = mergeValues(oldMap[key], value)
	}
	return oldMap
}

func buildValuesMap(rootDir string, values *Values) error {

	err := filepath.Walk(rootDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		// Ignore buildDir and directories starting with "."
		if info.IsDir() {
			rel, err := filepath.Rel(destination, path)
			if err != nil {
				return err
			}
			if !strings.HasPrefix(rel, "..") || strings.HasPrefix(info.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}

		// Check if the file is a .yaml file
		if strings.HasSuffix(info.Name(), ".yaml") {
			// Read the YAML file
			data, err := os.ReadFile(path)
			if err != nil {
				return fmt.Errorf("error reading file %s: %v", path, err)
			}

			// Parse the YAML content
			var fileValue AnyValue
			err = yaml.Unmarshal(data, &fileValue)
			if err != nil {
				return fmt.Errorf("error parsing YAML in file %s: %v", path, err)
			}

			// Get the file name without extension
			fileName := strings.TrimSuffix(info.Name(), filepath.Ext(info.Name()))

			// Add the parsed values to the main values map
			parts := strings.Split(fileName, ".")
			current := *values
			for i, part := range parts {
				if part == "" {
					continue
				}
				if i == len(parts)-1 {
					current[part] = mergeValues(current[part], fileValue)
				} else {
					nested, ok := asValues(current[part])
					if !ok {
						nested = make(Values)
					}
					current[part] = nested
					current = nested
				}
			}
		}

		// Struct for parsing XML content
		type Content struct {
			ContentUID string `xml:"contentuid,attr"`
			Text       string `xml:",chardata"`
		}

		type ContentList struct {
			Contents []Content `xml:"content"`
		}

		// Handle .loca.xml files
		if strings.HasSuffix(info.Name(), ".loca.xml") {
			// Read the XML file
			data, err := os.ReadFile(path)
			if err != nil {
				return fmt.Errorf("error reading file %s: %v", path, err)
			}

			// Parse the XML content
			var contentList ContentList
			err = xml.Unmarshal(data, &contentList)
			if err != nil {
				return fmt.Errorf("error parsing XML in file %s: %v", path, err)
			}

			// Add the parsed values to the main values map
			if _, exists := (*values)["loca"]; !exists {
				(*values)["loca"] = make(Values)
			}
			locaValues := (*values)["loca"].(Values)
			for _, content := range contentList.Contents {
				locaValues[content.ContentUID] = replacePlaceholdersAndTags(content.Text)
			}
		}

		return nil
	})

	if err != nil {
		return fmt.Errorf("error processing YAML files: %v", err)
	}

	yamlData, err := yaml.Marshal(values)
	if err != nil {
		fmt.Printf("  Error marshaling YAML: %v\n", err)
	} else if resultValues != "" {
		filePath := resultValues
		resultInfo, err := os.Stat(resultValues)
		if err == nil && resultInfo.IsDir() {
			filePath = filepath.Join(resultValues, "values.yaml")
		}
		err = os.WriteFile(filePath, yamlData, 0644)
		if err != nil {
			fmt.Printf("error writing values.yaml: %v", err)
		}
	}

	return nil
}

// Function to replace [1], [2], etc., with %s and remove XML tags
func replacePlaceholdersAndTags(text string) string {
	// Replace placeholders
	rePlaceholder := regexp.MustCompile(`\[\d+\]`)
	text = rePlaceholder.ReplaceAllString(text, "%s")

	reBreaks := regexp.MustCompile(`<br>`)
	text = reBreaks.ReplaceAllString(text, "\n\n")

	// Remove XML tags and retain inner text
	reTags := regexp.MustCompile(`<.*?>`)
	text = reTags.ReplaceAllString(text, "**")
	text = strings.ReplaceAll(text, "****", " ")

	return strings.TrimSpace(text)
}

// include passes a single argument through unchanged; multiple arguments arrive
// as a list so shared templates can take positional parameters via `index . N`.
func include(tmpl *template.Template) func(name string, args ...interface{}) (string, error) {
	return func(name string, args ...interface{}) (string, error) {
		var data interface{}
		switch len(args) {
		case 0:
		case 1:
			data = args[0]
		default:
			data = args
		}
		buf := new(bytes.Buffer)
		err := tmpl.ExecuteTemplate(buf, name, data)
		if err != nil {
			return "", err
		}
		return buf.String(), nil
	}
}

func getf(obj Values, key string, args ...interface{}) string {
	format := ""
	if val, ok := obj[key].(string); ok {
		format = val
	}
	return fmt.Sprintf(format, args...)
}

func namedLocalization(localization Values, mod, key string, args ...interface{}) (string, error) {
	value, _ := localization[locaHandle(mod, key)].(string)
	if value == "" {
		return "", fmt.Errorf("missing %s localization for %s", mod, key)
	}
	if len(args) > 0 {
		return fmt.Sprintf(value, args...), nil
	}
	return value, nil
}

func packVersion(major, minor, revision, build uint32) *big.Int {
	result := big.NewInt(0)

	// (int64(major) & 0x7f) << 55
	majorPart := big.NewInt(int64(major & 0x7f))
	majorPart.Lsh(majorPart, 55)

	// (int64(minor) & 0xff) << 47
	minorPart := big.NewInt(int64(minor & 0xff))
	minorPart.Lsh(minorPart, 47)

	// (int64(revision) & 0xffff) << 31
	revisionPart := big.NewInt(int64(revision & 0xffff))
	revisionPart.Lsh(revisionPart, 31)

	// (int64(build) & 0x7fffffff)
	buildPart := big.NewInt(int64(build & 0x7fffffff))

	// result = majorPart | minorPart | revisionPart | buildPart
	result.Or(majorPart, minorPart)
	result.Or(result, revisionPart)
	result.Or(result, buildPart)

	return result
}

func packVersionS(versionStr string) (*big.Int, error) {
	parts := strings.Split(versionStr, ".")
	if len(parts) != 4 {
		return nil, fmt.Errorf("expected 4 components in version string, got %d", len(parts))
	}

	toUint32 := func(s string) (uint32, error) {
		val, err := strconv.ParseUint(s, 10, 32)
		return uint32(val), err
	}

	major, err := toUint32(parts[0])
	if err != nil {
		return nil, fmt.Errorf("invalid major version: %w", err)
	}
	minor, err := toUint32(parts[1])
	if err != nil {
		return nil, fmt.Errorf("invalid minor version: %w", err)
	}
	revision, err := toUint32(parts[2])
	if err != nil {
		return nil, fmt.Errorf("invalid revision version: %w", err)
	}
	build, err := toUint32(parts[3])
	if err != nil {
		return nil, fmt.Errorf("invalid build version: %w", err)
	}

	return packVersion(major, minor, revision, build), nil
}

func processFile(path string, info os.FileInfo, err error, values Values, tmpl *template.Template) error {
	if err != nil {
		log.Printf("prevent panic by handling failure accessing a path %q: %v\n", path, err)
		return err
	}
	if info.IsDir() {
		return nil // Skip directories
	}
	if strings.EqualFold(filepath.Base(path), "!wikilinks.yaml") {
		return nil // Build-time metadata, not a generated Wiki page.
	}
	if strings.HasPrefix(filepath.Base(path), ".") {
		return nil // Skip hidden files
	}
	if filepath.Ext(path) == sharedTemplateExtension {
		return nil // Parsed up front by parseSharedTemplates; never part of the build.
	}

	// Create the output directory structure
	outputPath := destination

	if !singleFile {
		rel, err := filepath.Rel(src, path)
		if err != nil {
			log.Printf("prevent panic by handling failure accessing a path %q: %v\n", path, err)
			return err
		}
		outputDir := filepath.Join(destination, filepath.Dir(rel))
		err = os.MkdirAll(outputDir, os.ModePerm)
		if err != nil {
			log.Printf("error creating output directory %s: %v", outputDir, err)
			return err
		}

		outputPath = filepath.Join(outputDir, filepath.Base(path))
	}

	// Check if the file should be excluded from template processing
	if isExcluded(path) {
		if incremental {
			if _, err := os.Stat(outputPath); err == nil {
				return nil
			} else if !os.IsNotExist(err) {
				return err
			}
		}
		return copyFile(path, outputPath)
	}

	// Read file content
	content, err := os.ReadFile(path)
	if err != nil {
		log.Printf("error reading file %s: %v", path, err)
		return err
	}

	isYAML := filepath.Ext(path) == ".yaml" || filepath.Ext(path) == ".yml"
	var buf bytes.Buffer
	var sourceMap *templateSourceMap
	if sourceMaps != "" && !isYAML && (singleFile || !strings.EqualFold(filepath.Base(filepath.Clean(src)), "Wiki")) {
		buf, sourceMap, err = renderWithSourceMap(tmpl, path, string(content), values)
	} else {
		buf, err = renderFile(tmpl, path, stripLineComments(string(content)), values)
	}
	if err != nil {
		log.Printf("error rendering template %s: %v", path, err)
		return err
	}

	// Check if the file is a YAML file
	if isYAML {
		// Change the output file extension to .json
		outputPath = strings.TrimSuffix(outputPath, filepath.Ext(outputPath)) + ".json"

		// Parse YAML
		var data interface{}
		err = yaml.Unmarshal(buf.Bytes(), &data)
		if err != nil {
			log.Printf("error parsing YAML file %s: %v", path, err)
			return err
		}

		// Convert to JSON
		jsonData, err := json.MarshalIndent(data, "", "  ")
		if err != nil {
			log.Printf("error converting YAML to JSON for file %s: %v", path, err)
			return err
		}

		// Write JSON to the output file
		err = os.WriteFile(outputPath, jsonData, 0644)
		if err != nil {
			log.Printf("error writing JSON file %s: %v", outputPath, err)
			return err
		}
	} else {
		// For non-YAML files, write the processed content as-is
		err = os.WriteFile(outputPath, buf.Bytes(), 0644)
		if err != nil {
			log.Printf("error writing output file %s: %v", outputPath, err)
			return err
		}
	}
	if sourceMap != nil {
		if err := sourceMap.write(sourceMaps, destination, outputPath, singleFile); err != nil {
			return fmt.Errorf("writing source map for %s: %w", outputPath, err)
		}
	}

	log.Printf("Processed and created: %s", outputPath)
	return nil
}

// renderFile gives each file its own named template in the shared set because
// text/template keeps a template's previous body when re-parsed with only
// whitespace, so reusing one template made empty files repeat the prior file.
func renderFile(tmpl *template.Template, name, text string, data interface{}) (bytes.Buffer, error) {
	var buf bytes.Buffer
	fileTmpl, err := tmpl.New(name).Parse(text)
	if err != nil {
		return buf, err
	}
	err = fileTmpl.Execute(&buf, data)
	return buf, err
}

func isExcluded(path string) bool {
	lowercasePath := strings.ToLower(path)
	for _, ext := range nonTemplateExtensions {
		if strings.HasSuffix(lowercasePath, strings.ToLower(ext)) {
			return true
		}
	}
	return false
}

func copyFile(src, dst string) error {
	sourceFile, err := os.Open(src)
	if err != nil {
		return err
	}
	defer sourceFile.Close()

	destFile, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer destFile.Close()

	_, err = io.Copy(destFile, sourceFile)
	if err != nil {
		return err
	}

	log.Printf("Copied file: %s", dst)
	return nil
}
