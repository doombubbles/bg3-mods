import assert from "node:assert/strict";
import test from "node:test";
import type * as vscode from "vscode";
import { provideTemplateValueCompletions } from "../src/features/templateValues/completions";
import { registerTemplateValueFeatures } from "../src/features/templateValues";
import {
  parseValueYaml,
  valueNodeAtPath,
  valueNodesAtPath,
  valuePathsOverlap,
  valuePreview,
  valueTreeFromYamlFiles,
  WILDCARD
} from "../src/features/templateValues/model";
import { TemplateValueNavigator } from "../src/features/templateValues/navigation";
import {
  analyzeTemplate,
  referenceAtOffset,
  templateActions
} from "../src/features/templateValues/templateRefs";
import { TemplateValueIndex } from "../src/features/templateValues/valueIndex";
import {
  asVscodeApi,
  cancellationToken,
  createDocument,
  createVscodeMock,
  MockVscodeApi,
  Position
} from "./vscodeMock";

function pos(line: number, character: number): vscode.Position {
  return new Position(line, character) as unknown as vscode.Position;
}

class Hover {
  constructor(
    readonly contents: string,
    readonly range: vscode.Range
  ) {}
}

function refs(text: string): string[] {
  return analyzeTemplate(text).references.map(
    (reference) =>
      `${reference.variable ? "var " : ""}${reference.path.join(".")}@${text.slice(
        reference.start,
        reference.end
      )}`
  );
}

const SPELL_YAML = [
  "Selectors: [A, B]",
  "Power:",
  "  - Dice: 1d8",
  "  - Dice: 2d8",
  "Shared: &shared",
  "  Icon: Bolt",
  "Copy: *shared",
  "Merged:",
  "  <<: *shared",
  "  Extra: 1",
  "Map:",
  "  First:",
  "    Mana: 1",
  "  Second:",
  "    Mana: 2"
].join("\n");

test("YAML parser records key ranges, anchors, merges, and block sequences", () => {
  const parsed = parseValueYaml(SPELL_YAML)!;
  assert.deepEqual(parsed.keys.get("Selectors"), {
    line: 0,
    start: 0,
    end: 9
  });
  assert.deepEqual(parsed.keys.get("Map\u0000Second\u0000Mana"), {
    line: 14,
    start: 4,
    end: 8
  });
  assert.deepEqual(parsed.root.Power, [{}, {}]);
  assert.deepEqual(parsed.root.Copy, { Icon: "Bolt" });
  assert.deepEqual(parsed.root.Merged, { Icon: "Bolt", Extra: 1 });
  assert.equal(parsed.root.Icon, undefined);

  const scalars = parseValueYaml("List:\n- one\n- 2\n")!;
  assert.deepEqual(scalars.root.List, ["one", 2]);
});

test("value tree deep-merges files and tracks definition locations", () => {
  const tree = valueTreeFromYamlFiles([
    { relativePath: "Mod/A/Spell.yaml", text: SPELL_YAML },
    { relativePath: "Mod/B/Spell.yaml", text: "Map:\n  Third:\n    Mana: 3\n" },
    { relativePath: "Mod/Paladin.Dice.yaml", text: "Smite: 2d8\n" },
    { relativePath: "Mod/Paladin.yaml", text: "Level: 1\n" }
  ]);

  const map = valueNodeAtPath(tree, ["Spell", "Map"])!;
  assert.deepEqual([...map.children.keys()], ["First", "Second", "Third"]);
  assert.deepEqual(
    map.locations.map((location) => location.relativePath),
    ["Mod/A/Spell.yaml", "Mod/B/Spell.yaml"]
  );
  assert.deepEqual(valueNodeAtPath(tree, ["Spell"])!.locations.length, 2);
  assert.equal(valueNodeAtPath(tree, ["Paladin", "Dice", "Smite"])?.value, "2d8");
  assert.equal(valueNodeAtPath(tree, ["Paladin", "Level"])?.value, 1);

  assert.deepEqual(
    valueNodesAtPath(tree, ["Spell", "Map", WILDCARD, "Mana"]).map(
      (node) => node.value
    ),
    [1, 2, 3]
  );
  assert.equal(valuePreview(valueNodeAtPath(tree, ["Spell", "Power"])!), "2 items");
  assert.equal(
    valuePreview(valueNodeAtPath(tree, ["Spell", "Selectors"])!),
    "[A, B]"
  );
  assert.equal(
    valuePreview(
      valueTreeFromYamlFiles([{ relativePath: "M/L.yaml", text: "X:\n- a\n- b\n" }])
        .children.get("L")!
        .children.get("X")!
    ),
    "[a, b]"
  );

  assert.equal(valuePathsOverlap(["A", WILDCARD, "C"], ["A", "B", "C"]), true);
  assert.equal(valuePathsOverlap(["A", "B"], ["A", WILDCARD]), true);
  assert.equal(valuePathsOverlap(["A", "B"], ["A", "C"]), false);
  assert.equal(valuePathsOverlap(["A"], ["A", "B"]), false);
});

test("template actions skip strings, comments, and trim markers", () => {
  const text = '{{- "}}" -}} {{/* }} */}} {{ $x }} {{ open';
  assert.deepEqual(
    templateActions(text).map((action) => text.slice(action.start, action.end)),
    [' "}}" ', "/* }} */", " $x "]
  );
});

test("analyzer resolves root paths, rootValues indexing, and aliases", () => {
  assert.deepEqual(refs("{{ $.Spell.Selectors }} $.Ignored"), [
    "Spell@Spell",
    "Spell.Selectors@Selectors"
  ]);
  assert.deepEqual(
    refs('{{ (index (rootValues) "Spell" "Map").First.Mana }}'),
    [
      "Spell@Spell",
      "Spell.Map@Map",
      "Spell.Map.First@First",
      "Spell.Map.First.Mana@Mana"
    ]
  );
  assert.deepEqual(refs('{{ index $.Spell $missing "X" }}'), ["Spell@Spell"]);
  assert.deepEqual(
    refs("{{- $sc := $.Spell -}}{{ $sc.Power | len }}{{ printf \"%v\" $sc.Map }}"),
    [
      "Spell@Spell",
      "var Spell@$sc",
      "Spell.Power@Power",
      "var Spell@$sc",
      "Spell.Map@Map"
    ]
  );
  assert.deepEqual(
    refs("{{ $x := $.A | default 1 }}{{ $x.B }}{{ $y := . }}{{ $y.C }} {{ .D }}"),
    ["A@A"]
  );
});

test("analyzer scopes variables to blocks, ranges, and defines", () => {
  const text = [
    "{{ range $k, $v := $.Spell.Map }}{{ $k.X }}{{ $v.Mana }}{{ end }}",
    "{{ range $item := $.Spell.Power }}{{ $item.Dice }}{{ end }}",
    "{{ $item.Dice }}",
    "{{ $v := $.Spell.Map }}{{ if true }}{{ $v = $.Spell.Power }}{{ end }}{{ $v.Y }}",
    '{{ define "T" }}{{ $v.Z }}{{ $r := index (rootValues) "Spell" }}{{ end }}',
    "{{ with $w := $.Spell }}{{ else with $w2 := $.Other }}{{ end }}",
    "{{ $nope.Q }}{{ break }}{{ end }}{{ end }}"
  ].join("\n");
  const references = refs(text);

  assert.ok(references.includes("Spell.Map.*.Mana@Mana"));
  assert.ok(references.includes("Spell.Power.*.Dice@Dice"));
  assert.ok(references.includes("Spell.Power.Y@Y"));
  assert.ok(!references.some((reference) => reference.endsWith("@X")));
  assert.ok(!references.some((reference) => reference.endsWith("@Z")));
  assert.equal(
    references.filter((reference) => reference.endsWith("@Dice")).length,
    1
  );

  const analysis = analyzeTemplate(
    '{{ $a := $.A }}{{ define "T" }}{{ $b := $.B }}{{ block "N" $.C }}{{ $c := $.C }}'
  );
  assert.deepEqual([...analysis.variables], [["$c", ["C"]]]);
  assert.deepEqual(
    [...analyzeTemplate("{{ $a := $.A }}{{ with $.B }}{{ $b := $.B }}").variables],
    [
      ["$b", ["B"]],
      ["$a", ["A"]]
    ]
  );
  assert.ok(
    refs('{{ template "T" $.Spell.Map }}').includes("Spell.Map@Map")
  );

  const found = referenceAtOffset(analyzeTemplate("{{ $.A.B }}").references, 7);
  assert.deepEqual(found?.path, ["A", "B"]);
  assert.equal(referenceAtOffset([], 0), undefined);
});

function projectMock(extraFiles: Record<string, string> = {}): MockVscodeApi {
  const mock = createVscodeMock({
    "Mod/Values.yaml": "Enabled: true\n",
    "Mod/Public/Spell.yaml": SPELL_YAML,
    "Mod/Public/Stats/Spell.txt": [
      "{{ $.Spell.Selectors }}",
      "{{- $sc := $.Spell -}}",
      "{{ $sc.Selectors }}",
      "{{ range $n, $m := $.Spell.Map }}{{ $m.Mana }}{{ end }}"
    ].join("\n"),
    "Mod/Public/Notes.md": "{{ $.Values.Enabled }}",
    "Mod/Public/Data.yaml": "Ignored: true\n",
    "Other/Values.yaml": "Enabled: false\n",
    "Other/Spell.txt": "{{ $.Spell.Selectors }}",
    ...extraFiles
  });
  mock.Hover = Hover;
  return mock;
}

test("navigator links template references to YAML keys", async () => {
  const mock = projectMock();
  const vscodeApi = asVscodeApi(mock);
  const index = new TemplateValueIndex(vscodeApi);
  await index.ready;
  const navigator = new TemplateValueNavigator(vscodeApi, index);
  const text = [
    "{{ $.Spell.Selectors }}",
    "{{ $sc := $.Spell }}{{ $sc.Map.First }}",
    "{{ $.Spell.Missing }} {{ range $x := $.Spell.Map }}{{ $x.Mana }}{{ end }}"
  ].join("\n");
  const document = createDocument("Mod/Public/Stats/New.txt", text);
  const at = (needle: string, offset = 0) =>
    document.positionAt(text.indexOf(needle) + offset);

  const links = navigator.provideTemplateDefinition(document, at("Selectors"))!;
  assert.equal(links.length, 1);
  assert.equal(links[0]!.targetUri.toString(), "file:///C:/workspace/Mod/Public/Spell.yaml");
  assert.deepEqual(links[0]!.targetRange.start, pos(0, 0));
  assert.deepEqual(links[0]!.originSelectionRange!.start, at("Selectors"));

  const variableLinks = navigator.provideTemplateDefinition(document, at("$sc.", 1))!;
  assert.equal(variableLinks[0]!.targetRange.start.line, 0);
  assert.equal(
    navigator.provideTemplateDefinition(document, at("Missing")),
    undefined
  );
  assert.equal(
    navigator.provideTemplateDefinition(document, pos(0, 0)),
    undefined
  );

  const hover = navigator.provideTemplateHover(document, at("Selectors")) as unknown as Hover;
  assert.match(hover.contents, /`\$\.Spell\.Selectors`/);
  assert.match(hover.contents, /\[A, B\]/);
  assert.match(hover.contents, /Defined by Mod\/Public\/Spell\.yaml/);
  const wildcardHover = navigator.provideTemplateHover(document, at("Mana")) as unknown as Hover;
  assert.match(wildcardHover.contents, /2 matching values/);
  assert.equal(navigator.provideTemplateHover(document, at("Missing")), undefined);

  const outside = createDocument("Loose/File.txt", "{{ $.Spell.Selectors }}");
  assert.equal(navigator.provideTemplateHover(outside, pos(0, 12)), undefined);
  assert.equal(
    await navigator.provideTemplateReferences(
      outside,
      pos(0, 12),
      false,
      cancellationToken()
    ),
    undefined
  );

  const usages = (await navigator.provideTemplateReferences(
    document,
    at("$sc.", 6),
    false,
    cancellationToken()
  ))!;
  assert.deepEqual(
    usages.map((location) => `${location.uri.toString().split("/").at(-1)}:${location.range.start.line}`),
    ["Spell.txt:3"]
  );
});

test("navigator finds YAML key usages across the mod, including aliases", async () => {
  const mock = projectMock();
  const vscodeApi = asVscodeApi(mock);
  const index = new TemplateValueIndex(vscodeApi);
  await index.ready;
  const navigator = new TemplateValueNavigator(vscodeApi, index);
  const yamlDocument = createDocument("Mod/Public/Spell.yaml", SPELL_YAML);
  const openTemplate = createDocument(
    "Mod/Public/Stats/Open.lsx",
    "{{ range $key := $.Spell.Selectors }}{{ end }}"
  );
  mock.workspace.textDocuments = [openTemplate];

  const self = navigator.provideYamlDefinition(yamlDocument, pos(0, 3))!;
  assert.equal(self.length, 1);
  assert.equal(self[0]!.targetUri, yamlDocument.uri);
  assert.deepEqual(self[0]!.targetRange.end, pos(0, 9));
  assert.equal(
    navigator.provideYamlDefinition(yamlDocument, pos(2, 6)),
    undefined
  );

  const describe = (locations: vscode.Location[] | undefined) =>
    locations?.map(
      (location) =>
        `${location.uri.toString().split("/").at(-1)}:${location.range.start.line}:${location.range.start.character}`
    );

  assert.deepEqual(
    describe(
      await navigator.provideYamlReferences(
        yamlDocument,
        pos(0, 3),
        false,
        cancellationToken()
      )
    ),
    ["Open.lsx:0:25", "Spell.txt:0:11", "Spell.txt:2:7"]
  );
  assert.deepEqual(
    describe(
      await navigator.provideYamlReferences(
        yamlDocument,
        pos(14, 5),
        true,
        cancellationToken()
      )
    ),
    ["Spell.yaml:14:4", "Spell.txt:3:39"]
  );
  assert.deepEqual(
    await navigator.provideYamlReferences(
      yamlDocument,
      pos(0, 3),
      false,
      cancellationToken(true)
    ),
    []
  );
  assert.equal(
    await navigator.provideYamlReferences(
      yamlDocument,
      pos(3, 0),
      false,
      cancellationToken()
    ),
    undefined
  );

  const loose = createDocument("Loose/Thing.yaml", "Key: 1\n");
  assert.equal(navigator.provideYamlDefinition(loose, pos(0, 1)), undefined);
});

test("completions resolve variables and wildcard range elements", async () => {
  const vscodeApi = asVscodeApi(projectMock());
  const index = new TemplateValueIndex(vscodeApi);
  await index.ready;
  const complete = (text: string) => {
    const document = createDocument("Mod/Public/Stats/New.txt", text);
    return provideTemplateValueCompletions(
      vscodeApi,
      index,
      document,
      document.positionAt(text.length)
    )?.map((item) => item.label);
  };

  assert.deepEqual(complete("{{ $sc := $.Spell }}{{ $sc.S"), ["Selectors", "Shared"]);
  assert.deepEqual(
    complete("{{ range $m := $.Spell.Map }}{{ $m."),
    ["Mana"]
  );
  assert.equal(complete("{{ $unknown."), undefined);
  assert.equal(complete("{{ $.Spell.Nothing."), undefined);
});

test("registration wires template and YAML navigation providers", async () => {
  const definitionPath = "Mod/Public/Stats/Helpers.tpl";
  const definitionText = '\n{{- define "EffectLoca" -}}Example{{- end -}}';
  const otherUsagePath = "Mod/Public/Stats/Effects.txt";
  const otherUsageText = '{{ $value := (include `EffectLoca` .) }}';
  const mock = projectMock({
    [definitionPath]: definitionText,
    [otherUsagePath]: '// {{ include "EffectLoca" . }}',
    "Mod/Example.md": '{{/* (include "EffectLoca" .) */}}\n{{ printf "include %s" "EffectLoca" }}',
    "Other/Helpers.tpl": definitionText,
    "Other/Spells.txt": otherUsageText
  });
  const registered: Array<{ kind: string; pattern: string; provider: any }> = [];
  const register =
    (kind: string) =>
    (selector: Array<{ pattern: string }>, provider: unknown) => {
      for (const filter of selector) {
        registered.push({ kind, pattern: filter.pattern, provider });
      }
      return { dispose() {} };
    };
  mock.languages = {
    registerCompletionItemProvider: register("completion"),
    registerDefinitionProvider: register("definition"),
    registerHoverProvider: register("hover"),
    registerReferenceProvider: register("references")
  };
  mock.workspace.createFileSystemWatcher = () => ({
    dispose() {},
    onDidCreate: () => ({ dispose() {} }),
    onDidChange: () => ({ dispose() {} }),
    onDidDelete: () => ({ dispose() {} })
  });
  mock.workspace.onDidChangeTextDocument = () => ({ dispose() {} });

  registerTemplateValueFeatures(asVscodeApi(mock), {
    subscriptions: []
  } as unknown as vscode.ExtensionContext);
  const provider = (kind: string, pattern: string) =>
    registered.find((entry) => entry.kind === kind && entry.pattern === pattern)!
      .provider;

  const text = "{{ $.Spell.Selectors }}";
  const template = createDocument("Mod/Public/Stats/New.txt", text);
  const position = template.positionAt(text.indexOf("Selectors"));
  const yaml = createDocument("Mod/Public/Spell.yaml", SPELL_YAML);
  const yamlPosition = pos(0, 2);

  assert.equal(
    (await provider("definition", "**/*.txt").provideDefinition(template, position, cancellationToken())).length,
    1
  );
  assert.equal(
    await provider("definition", "**/*.txt").provideDefinition(template, position, cancellationToken(true)),
    undefined
  );
  assert.ok(await provider("hover", "**/*.txt").provideHover(template, position, cancellationToken()));
  assert.equal(
    await provider("hover", "**/*.txt").provideHover(template, position, cancellationToken(true)),
    undefined
  );
  assert.equal(
    (await provider("references", "**/*.txt").provideReferences(template, position, { includeDeclaration: false }, cancellationToken())).length,
    2
  );
  assert.equal(
    (await provider("definition", "**/*.yaml").provideDefinition(yaml, yamlPosition, cancellationToken())).length,
    1
  );
  assert.equal(
    await provider("definition", "**/*.yaml").provideDefinition(yaml, yamlPosition, cancellationToken(true)),
    undefined
  );
  assert.equal(
    (await provider("references", "**/*.yaml").provideReferences(yaml, yamlPosition, { includeDeclaration: true }, cancellationToken())).length,
    3
  );

  const definition = createDocument(definitionPath, definitionText);
  const declarationPosition = definition.positionAt(definitionText.indexOf("EffectLoca"));
  const sourceText = '{{- with include "EffectLoca" `Webbed` | fromJson }}{{ end }}';
  const source = createDocument("Mod/Localization/English/Test.loca.xml", sourceText);
  const sourcePosition = source.positionAt(sourceText.indexOf("EffectLoca"));
  const usage = createDocument(otherUsagePath, otherUsageText);
  mock.workspace.textDocuments = [source, usage];

  const links: vscode.LocationLink[] = await provider("definition", "**/*.loca.xml")
    .provideDefinition(source, sourcePosition, cancellationToken());
  assert.equal(links.length, 1);
  assert.equal(links[0]!.targetUri.toString(), definition.uri.toString());
  assert.deepEqual(links[0]!.targetSelectionRange?.start, declarationPosition);
  assert.equal(source.getText(links[0]!.originSelectionRange), "EffectLoca");

  const selfLinks: vscode.LocationLink[] = await provider("definition", "**/*.tpl")
    .provideDefinition(definition, declarationPosition, cancellationToken());
  assert.equal(selfLinks.length, 1);
  assert.equal(selfLinks[0]!.targetUri.toString(), definition.uri.toString());
  assert.deepEqual(selfLinks[0]!.targetSelectionRange?.start, declarationPosition);

  const usages: vscode.Location[] = await provider("references", "**/*.tpl")
    .provideReferences(definition, declarationPosition, { includeDeclaration: false }, cancellationToken());
  assert.deepEqual(usages.map(({ uri }) => uri.toString()), [
    source.uri.toString(), usage.uri.toString()
  ]);
  assert.equal(usage.getText(usages[1]!.range), "EffectLoca");

  const references: vscode.Location[] = await provider("references", "**/*.loca.xml")
    .provideReferences(source, sourcePosition, { includeDeclaration: true }, cancellationToken());
  assert.equal(references.length, 3);
  assert.ok(references.some(({ uri }) => uri.toString() === definition.uri.toString()));
});
