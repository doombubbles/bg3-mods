# **[[View the Full Wiki Here | Spellcrafter]]**

{{ $page := tpl (readFile "Wiki/Spellcrafter.md") $ }}

{{ $page | splitList "\n<table>" | first | mdSection "Spellcrafter" "Spellcrafter" }}

{{ $page | mdSection "Select a subclass" "Spellcrafter" }}

## Spellcrafting

{{ $page | mdSection "Spellcrafting" "Spellcrafter" }}
