// Each Mana cost also spends the same amount from the resource that enforces the casting limit.
{{- define "ManaCost" -}}
Mana:{{.}};MaxManaPerSpell:{{.}}
{{- end -}}

{{- define "SpellcrafterContainerCosts" -}}
{{- $mana := int .Mana -}}
{{- with .Sizes -}}
  {{- $mana = int (first .).Mana -}}
  {{- range rest . -}}
    {{- $mana = min $mana (int .Mana) -}}
  {{- end -}}
{{- end -}}
ActionPoint:1;{{ include "ManaCost" $mana }}
{{- end -}}

{{- define "ModifyManaCost" -}}
ModifyUseCosts(Add,Mana,{{.}},0),ModifyUseCosts(Add,MaxManaPerSpell,{{.}},0)
{{- end -}}

// Takes (list amount [condition]); refunds restore the same amount of the turn budget when enabled.
{{- define "SpellcrafterManaRefund" -}}
{{- $amount := first . -}}
{{- $condition := rest . | first -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
{{- $resources := ternary (list "Mana" "MaxManaPerSpell") (list "Mana") $sc.LimitManaPerTurn -}}
{{- range $i, $resource := $resources -}}
{{- if $i }};{{ end -}}
{{- if $condition }}IF({{ $condition }}):{{ end -}}
RestoreResource(SELF,{{ $resource }},{{ $amount }},0)
{{- end -}}
{{- end -}}

{{- define "SpellcrafterEffectMissRefund" -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
{{- $surcharge := not .NoDamage -}}
{{ range $i, $bit := $sc.ManaBits }}{{ if $i }};{{ end }}IF(SpellcrafterEffectRefundBit({{ $surcharge }},{{ $bit }})):ApplyStatus(SELF,SPELLCRAFTER_RANGED_MISS_REFUND_{{ $bit }},100,0){{ end }}
{{- end -}}

{{- define "ManaLimitBoosts" -}}
ActionResource(MaxManaPerSpell,{{.}},0){{ if (index (rootValues) "Spellcrafter").DisplayMaxManaPerSpell }};ActionResource(DisplayMaxManaPerSpell,{{.}},0){{ end }}
{{- end -}}

// Takes (list delivery base); the custom icon of that base's sub-spell for the delivery.
{{- define "SpellcrafterSpellIcon" -}}
{{- $b := index . 1 -}}
Action_Spellcrafter_{{ index . 0 }}_{{ $b.IconPalette | default $b.Name }}
{{- end -}}

// Takes a Heal base; its healing functors: its dice plus whichever Power tier is toggled on (Power's DamageBonus can't
// raise healing).
{{- define "SpellcrafterHeal" -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
RegainHitPoints({{ .Dice | default $sc.BaseDice }}){{ range $i, $p := $sc.Power }};IF(HasStatus('SPELLCRAFTER_POWER_{{ add $i 1 }}',context.Source)):RegainHitPoints({{ $p.Dice }}){{ end }}
{{- end -}}

{{- define "SpellcrafterDebugIcon" -}}
{{- if (rootValues).Spellcrafter.DebugStatuses }}
data "Icon" "{{ . }}"
{{- end -}}
{{- end -}}

// Takes a StatusPropertyFlags string; DebugStatuses drops the flags that hide internal statuses.
{{- define "SpellcrafterStatusFlags" -}}
{{- if (index (rootValues) "Spellcrafter").DebugStatuses -}}
{{- $out := list }}{{ range splitList ";" . }}{{ if not (has . (list "DisableOverhead" "DisableCombatlog" "DisablePortraitIndicator")) }}{{ $out = append $out . }}{{ end }}{{ end -}}
{{ join ";" $out }}
{{- else -}}
{{ . }}
{{- end -}}
{{- end -}}

{{- define "SpellcrafterDamageProperties" -}}
{{- if not (or .NoDamage .Friendly) -}}
{{- join ";" (.DamageEffects | default list) -}}
{{- end -}}
{{- end -}}

{{- define "SpellcrafterDeliveryAllowed" -}}
{{- $base := index . 0 -}}
{{- $name := index . 1 -}}
{{- $delivery := index (rootValues).Spellcrafter.Deliveries $name -}}
{{- if $delivery.FriendlyOnly -}}
  {{- if $base.Friendly }}true{{ end -}}
{{- else if $delivery.Hostile -}}
  {{- if not $base.Friendly }}true{{ end -}}
{{- else if or (hasKey $base.Spells $name) (and $delivery.VisualsFrom (hasKey $base.Spells $delivery.VisualsFrom)) -}}
  true
{{- end -}}
{{- end -}}

{{- define "SpellcrafterBaseSpellIds" -}}
{{- $base := first . -}}
{{- $only := rest . | first -}}
{{- $ids := list -}}
{{- range $name, $delivery := (rootValues).Spellcrafter.Deliveries -}}
  {{- if and (or (not $only) (eq $only $name)) (include "SpellcrafterDeliveryAllowed" (list $base $name)) -}}
    {{- $prefix := print $delivery.Spell "_" $base.Name -}}
    {{- if $delivery.Sizes -}}
      {{- range $delivery.Sizes -}}
        {{- $ids = append $ids (print $prefix "_" .Id) -}}
      {{- end -}}
    {{- else -}}
      {{- $ids = append $ids $prefix -}}
    {{- end -}}
  {{- end -}}
{{- end -}}
{{- join ";" $ids -}}
{{- end -}}

// JSON of each delivery passive's name to the deliveries it unlocks (Passive, default the delivery's own name).
{{- define "SpellcrafterDeliveryPassives" -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
{{- $out := dict -}}
{{- range $dname := keys $sc.Deliveries | sortAlpha }}{{ $p := (index $sc.Deliveries $dname).Passive | default $dname }}{{ $_ := set $out $p (append (get $out $p | default (list)) $dname) }}{{ end -}}
{{ toJson $out }}
{{- end -}}

{{- define "SpellcrafterUpcastSpellIds" -}}
{{- $out := list -}}
{{- range (index (rootValues) "Spellcrafter").Bases }}{{ if .UpcastEffects }}{{ $out = append $out (include "SpellcrafterBaseSpellIds" (list .)) }}{{ end }}{{ end -}}
{{ join ";" $out }}
{{- end -}}

// Takes an effect; its duration while Focused.
{{- define "SpellcrafterFocusDuration" -}}
{{- .FocusDuration | default (index (rootValues) "Spellcrafter").Focus.Turns -}}
{{- end -}}

// Takes an effect; non-empty if Focus can lengthen it.
{{- define "SpellcrafterFocusable" -}}
{{- $fd := int (include "SpellcrafterFocusDuration" .) -}}
{{- $dur := int (.Duration | default (index (rootValues) "Spellcrafter").EffectDuration) -}}
{{- if and .Status (ne $dur -1) (or (eq $fd -1) (gt $fd $dur)) }}true{{ end -}}
{{- end -}}

// Takes an effect; non-empty if a Glyph can apply it: a harmful status that doesn't depend on its source (the glyph is gone
// by the time it applies), and isn't NoGlyph.
{{- define "SpellcrafterGlyphEffect" -}}
{{- if and .Status (eq .Target "Enemy") (not .NoGlyph) }}true{{ end -}}
{{- end -}}

{{- define "SpellcrafterFunctorChunks" -}}
{{- $chunks := list -}}
{{- $chunk := list -}}
{{- $size := 0 -}}
{{- range . -}}
  {{- if and $chunk (gt (add $size (len .)) 1800) -}}
    {{- $chunks = append $chunks (join ";" $chunk) -}}
    {{- $chunk = list -}}
    {{- $size = 0 -}}
  {{- end -}}
  {{- $chunk = append $chunk . -}}
  {{- $size = add $size (len .) 1 -}}
{{- end -}}
{{- if $chunk -}}
  {{- $chunks = append $chunks (join ";" $chunk) -}}
{{- end -}}
{{- dict "Chunks" $chunks | toJson -}}
{{- end -}}

// Takes a dict of Prefix, Statuses and Duration; ;-joined ApplyStatus functors, each behind Prefix.
{{- define "SpellcrafterApplyStatuses" -}}
{{- $d := . -}}
{{- $out := list -}}
{{- range $d.Statuses }}{{ $out = append $out (printf "%sApplyStatus(%s,100,%v)" $d.Prefix . $d.Duration) }}{{ end -}}
{{ join ";" $out }}
{{- end -}}

// The StackId suffixes the Focusing statuses use (one per effect group when they're split).
{{- define "SpellcrafterFocusStacks" -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
{{- $out := list -}}
{{- range $sc.Effects }}{{ if include "SpellcrafterFocusable" . }}{{ $out = append $out (ternary (print "_" (upper (toString .Target))) "" (and $sc.SplitEffectGroups (not (empty .Target)))) }}{{ end }}{{ end -}}
{{ $out | uniq | sortAlpha | join ";" }}
{{- end -}}

// Use subclass selectors from the first level with a configured subclass restriction.
{{- define "SpellcrafterFirstSubclassEffectLevel" -}}
{{- $firstLevel := 256 -}}
{{- range .Effects -}}
  {{- if hasKey . "Subclasses" -}}
    {{- if not (kindIs "slice" .Subclasses) -}}
      {{- fail (printf "%s: Subclasses must be a list" .Name) -}}
    {{- end -}}
    {{- $effect := . -}}
    {{- range .Subclasses -}}
      {{- if not (has . $.SubclassNames) -}}
        {{- fail (printf "%s: unknown Spellcrafter subclass %v" $effect.Name .) -}}
      {{- end -}}
    {{- end -}}
    {{- $firstLevel = int (min $firstLevel (int .Level)) -}}
  {{- end -}}
{{- end -}}
{{- $firstLevel -}}
{{- end -}}

// ModifyTooltipDescription uses this text without substituting DescriptionParams.
{{- define "SpellcrafterEffectLoca" -}}
{{- $sc := index (rootValues) "Spellcrafter" -}}
{{- $name := . -}}
{{- $fx := dict -}}
{{- range $sc.Effects -}}
  {{- if eq .Name $name -}}
    {{- $fx = . -}}
    {{- break -}}
  {{- end -}}
{{- end -}}
{{- $turns := $fx.Duration | default $sc.EffectDuration -}}
{{- with $fx.DurationParam }}{{ $turns = regexReplaceAll `^Distance\((.*)\)$` . "${1}m" }}{{ end -}}
{{- $focus := "" -}}
{{- if include "SpellcrafterFocusable" $fx -}}
{{- $tag := `&lt;LSTag Type="Passive" Tooltip="SpellcrafterFocus"&gt;Focus&lt;/LSTag&gt;` -}}
{{- $fd := include "SpellcrafterFocusDuration" $fx -}}
{{- $focus = ternary (printf " (or as long as you keep %s)" $tag) (printf " (%s with %s)" $fd $tag) (eq $fd "-1") -}}
{{- end -}}
{{- $mana := `&lt;LSTag Type="ActionResource" Tooltip="Mana"&gt;Mana&lt;/LSTag&gt;` -}}
{{- $for := ternary (printf "For %v more %s per spell, " $fx.Mana $mana) (printf "At no extra %s cost, " $mana) (gt (int $fx.Mana) 0) -}}
{{- dict "Name" $fx.Name "Mana" $fx.Mana "For" $for "Turns" $turns "Focus" $focus | toJson -}}
{{- end -}}

// Takes a status id. Variants only reach spells unlocked before them, so a newly toggled base's spells miss the costs on
// cost statuses already on. The base applies SPELLCRAFTER_VARIANT_REFRESH, and the status answers its removal (after the
// base's unlocks are in) by removing and re-adding itself.
{{- define "SpellcrafterVariantRefresh" }}
data "RemoveEvents" "OnStatusRemoved"
data "RemoveConditions" "IsStatusEvent(StatusEvent.OnStatusRemoved) and StatusId('SPELLCRAFTER_VARIANT_REFRESH')"
data "OnRemoveFunctors" "IF(RemoveCause(StatusRemoveCause.Condition)):ApplyStatus({{ . }},100,-1)"
{{- end -}}
