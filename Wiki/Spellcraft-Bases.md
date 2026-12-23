# Spellcraft Bases

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

{{- $sc := $.Spellcrafter }}

{{ loca "Spellcrafting" "Selectors.Bases.Description" | linkLocalizedTerms | replace "Learn a Spellcraft Base. Toggle it on" "**Spellcraft Bases** are used" }}

Every [[Spellcrafter]] knows [[Spellcraft Base: Willing]] alongside 3 more bases of their choice at level 1, and learns 1 more every level after that. Only one base can be toggled on at a time.

{{ loca "Spellcrafting" "Bases.EffectSurcharge" | linkLocalizedTerms }}

## Always Known

{{- range $sc.Bases }}{{ if and .Friendly (not .Heal) }}

{{ include "spellcraftBaseEntry" . | trim }}{{ "\n" -}}

- Used to simply apply your beneficial [[Spellcraft Effects]] to allies. 
- [[Spellcraft Power]] can only be toggled on with it to apply upcasted versions of certain effects, such as [[False Life | Spellcraft Effect: False Life]], [[Armour of Agathys | Spellcraft Effect: Armour of Agathys]] or [[Aid | Spellcraft Effect: Aid]].
{{- end }}{{ end }}

## Damage Bases

Damage bases give crafted spells a damage type and a saving throw. Base damage increases{{ range $i, $band := rest $sc.DiceLevels }}{{ if $i }} and{{ end }} to {{ $band.Dice }} at Spellcrafter level {{ $band.Level }}{{ end }}. [[Spellcraft Delivery: Strike]] and [[Spellcraft Delivery: Shoot]] use their own fixed dice for this damage.
{{- range $sc.Bases }}{{ if not (or .NoDamage .Friendly) }}

{{ include "spellcraftBaseEntry" . | trim }}
{{- end }}{{ end }}

## Saving Throw Bases

Saving throw bases deal no damage, but let you target a specific saving throw with your Spellcraft effects.
{{- range $sc.Bases }}{{ if and .NoDamage (not .Friendly) }}

{{ include "spellcraftBaseEntry" . | trim }}
{{- end }}{{ end }}

## Spellwarden Only

{{- range $sc.Bases }}{{ if .Heal }}

{{ include "spellcraftBaseEntry" . | trim }}{{ "\n" -}}

- Heals {{ .Dice }}, plus the dice of your [[Spellcraft Power]] tier.

{{- end }}{{ end }}
