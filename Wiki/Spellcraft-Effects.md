# Spellcraft Effects

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

{{- $sc := $.Spellcrafter -}}
{{- $effects := list -}}
{{- $maxMana := 0 -}}
{{- range $sc.Effects -}}
  {{- if or (not (hasKey . "Subclasses")) .Subclasses -}}
    {{- $effects = append $effects . -}}
    {{- $maxMana = max $maxMana (int .Mana) -}}
  {{- end -}}
{{- end }}

{{ loca "Spellcrafting" "Selectors.Effects.Description" | linkLocalizedTerms | replace "Learn a Spellcraft effect. T" "**Spellcraft Effects** are passives associated with a particular status condition. For a desired status, you t" }}

[[Spellcrafters | Spellcrafter]] can learn {{ $sc.StartingEffects }} Spellcraft Effect{{ if ne (int $sc.StartingEffects) 1 }}s{{ end }} at level 1 and {{ $sc.EffectsPerLevel }} more at each later level.

**Harmful effects** are applied to enemies hit by your crafted spells that fail the [[Spellcraft Base | Spellcraft-Bases]]'s [[Saving Throw]]. With an attack delivery, the attack roll will have to hit first. On a miss, the mana spent attempting to apply the effect will typically be refunded.

**Beneficial effects** are applied to allies (including you) using [[Spellcraft Base: Willing]] or [[Spellcraft Base: Healing]] spells, without a saving throw.

Effects last {{ $sc.EffectDuration }} turns unless stated otherwise. With [[Spellcraft Focus]] on, most last much longer while you keep Focusing on them.

{{- $levels := list }}{{ range $effects }}{{ $levels = append $levels (int (include "spellcraftEffectUnlockLevel" .)) }}{{ end }}
{{- range $level := untilStep 1 13 1 }}{{ if has $level $levels }}

## Available at Level {{ $level }}

{{- range $mana := until (int (add 1 $maxMana)) }}
{{- range $target := list "Ally" "Enemy" }}
{{- range $effects }}{{ if and (eq (int (include "spellcraftEffectUnlockLevel" .)) $level) (eq (int .Mana) $mana) (eq .Target $target) }}

{{- $iconPath := ternary "Icons/Textures/Icons/Icons_Skills.DDS" "Game/ControllerUIIcons/skills_png" (hasPrefix "Status_" .ToggleIcon) }}

![[{{ $iconPath }}/{{ .ToggleIcon }}.png]]

### {{ loca "Spellcrafting" (printf "Effects.%s.ToggleName" .Name) }}

{{- with .Subclasses }}
{{- $links := list }}
{{- range . }}{{ $links = append $links (printf "[[%s | Spellcrafter---%s]]" . .) }}{{ end }}

**Available to** {{ join ", " $links }}
{{- end }}

{{ loca "Spellcrafting" (printf "Effects.%s.ToggleDescription" .Name) | linkLocalizedTerms }}
{{- if .SelfOnly }}

{{ loca "Spellcrafting" "Effects.SelfOnly" | linkLocalizedTerms }}
{{- end }}
{{- end }}{{ end }}
{{- end }}
{{- end }}
{{- end }}{{ end }}
