# Spellcraft Deliveries

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

{{- $sc := $.Spellcrafter -}}
{{- $d := $sc.Deliveries }}

**Spellcraft Deliveries** are the actual spell components of a crafted spell that control how their damage and/or effect is applied to targets.
Each delivery is a spell that costs an [[Action]] and uses the [[Spellcraft Base | Spellcraft-Bases]] you have toggled on.

Every [[Spellcrafter]] knows [[Spellcraft Delivery: Self]] and [[Spellcraft Delivery: Remote]], and chooses 1 more delivery every odd numbered level.

The Mana listed for each delivery is its starting cost. Your [[Spellcraft Base | Spellcraft-Bases]], [[Spellcraft Effect | Spellcraft-Effects]], [[Spellcraft Power]] and [[Spellcraft Focus]] toggles can add to it.

Deliveries deal {{ (index $.Spellcrafter.DiceLevels 0).Dice }} of the base's damage, increasing with Spellcrafter level{{ range $i, $d := rest $.Spellcrafter.DiceLevels }}{{ if $i }} and{{ end }} to {{ $d.Dice }} at level {{ $d.Level }}{{ end }} due to [[{{ loca "Spellcrafting" "Dice.2.Name" }}]].

## Always Known

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Self_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Self.Name" }}

- Available at Level 1
- Costs 0 [[Mana]].
- {{ loca "Spellcrafting" "Deliveries.Self.Description" | linkLocalizedTerms }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Remote_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Remote.Name" }}

{{- $remoteCosts := list }}
{{- range $d.Remote.Sizes }}
{{- $target := ternary "target" "targets" (eq (int .Targets) 1) }}
{{- $remoteCosts = append $remoteCosts (printf "%v [[Mana]] for %v %s" .Mana .Targets $target) }}
{{- end }}

- Available at Level 1
- Costs {{ join ", " (initial $remoteCosts) }} or {{ last $remoteCosts }}.
- {{ $d.Remote.TargetRadius }}m range
- {{ loca "Spellcrafting" "Deliveries.Remote.Description" "1, 2 or 3" | linkLocalizedTerms }}
- When at least 1 [[Mana]] is spent on the spell in total, targets will take half damage even if they succeed on the saving throw.

## Spell Attacks

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Bolt_Utility.png]]

### {{ loca "Spellcrafting" "DeliveryPassives.BoltAndBeam.Name" }}

[[Spellcraft Delivery: Bolt]] and [[Spellcraft Delivery: Beam]] are learned together. [[Spellslinger | Spellcrafter---Spellslinger]] learns both automatically at level 1. Other Spellcrafters can unlock both with one delivery choice starting at level 3. Spellslingers gain [[Improved Delivery: Bolt and Beam]] at level 5 and [[Superior Delivery: Bolt and Beam]] at level 10. These passives can also refund Mana spent on the base and Power.

{{- range $attackName := list "Bolt" "Beam" }}
{{- $bases := list }}
{{- range $sc.Bases }}
{{- if hasKey .Spells $attackName }}
{{- $baseName := loca "Spellcrafting" (printf "Bases.%s.ToggleName" .Name) }}
{{- $bases = append $bases (printf "[[%s | Spellcraft-Bases#%s]]" .Name $baseName) }}
{{- end }}
{{- end }}

![[images/ControllerIcons/skills_png/{{ (index $d $attackName).Icon }}.png]]

#### {{ loca "Spellcrafting" (printf "Deliveries.%s.Name" $attackName) }}

- Costs 0 [[Mana]].
- {{ (index $d $attackName).TargetRadius }}m range
- {{ loca "Spellcrafting" (printf "Deliveries.%s.Description" $attackName) | linkLocalizedTerms }}
- On a miss, you get back any [[Mana]] spent trying to apply a Spellcraft Effect.
- Works with the {{ join ", " (initial $bases) }} and {{ last $bases }} damage bases.
{{- end }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Touch_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Touch.Name" }}

- Available at Level 3
- Costs 0 [[Mana]].
- {{ loca "Spellcrafting" "Deliveries.Touch.Description" | linkLocalizedTerms }}
- On a miss, all Mana spent is refunded.

## Areas

These deliveries hit every creature in the area. Targets make the base's [[Saving Throw]], taking half damage and no Spellcraft effect on a success. Larger sizes cost more Mana. With [[Spellcraft Base: Willing]] or [[Spellcraft Base: Healing]], they only affect allies and have no saving throw.

{{- range $name := list "Cone" "Line" "Sphere" "Emanation" }}
{{- $delivery := index $d $name }}
{{- $dimension := ternary (lower $name) "radius" (has $name (list "Cone" "Line")) }}
{{- $sizes := list }}
{{- $costs := list }}
{{- range $delivery.Sizes }}
{{- $size := printf "%vm" (.Range | default .AreaRadius) }}
{{- $sizes = append $sizes $size }}
{{- $costs = append $costs (printf "%v [[Mana]] for a %s %s" .Mana $size $dimension) }}
{{- end }}
{{- $sizeText := printf "%s or %s" (join ", " (initial $sizes)) (last $sizes) }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_{{ $name }}_Utility.png]]

### {{ loca "Spellcrafting" (printf "Deliveries.%s.Name" $name) }}

- Available at Level 3
- Costs {{ join ", " (initial $costs) }} or {{ last $costs }}.
{{- if eq $name "Cone" }}
- {{ $delivery.Angle }}° cone in front of you
{{- else if eq $name "Line" }}
- {{ $delivery.Base }}m wide line in front of you
{{- else if eq $name "Sphere" }}
- {{ $delivery.TargetRadius }}m range
{{- else if eq $name "Emanation" }}
- Centered on you. For [[Spellcraft Base: Willing]] and [[Spellcraft Base: Healing]] you will be included as a target.
{{- end }}
- {{ loca "Spellcrafting" (printf "Deliveries.%s.Description" $name) $sizeText | linkLocalizedTerms }}
{{- end }}

## Traps

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Glyph_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Glyph.Name" }}

- Available at Level {{ $d.Glyph.Level }}
- {{ $d.Glyph.TargetRadius }}m range
- Costs {{ $d.Glyph.Mana }} [[Mana]].
- {{ loca "Spellcrafting" "Deliveries.Glyph.Description" (printf "%vm" $d.Glyph.AreaRadius) | linkLocalizedTerms }}
- Can't be used with [[Spellcraft Base: Willing]] or [[Spellcraft Base: Healing]].

## Weapon Attacks

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Strike_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Strike.Name" }}

- Learned by the [[Spellblade | Spellcrafter---Spellblade]] at level 1
- Costs {{ $d.Strike.Mana }} [[Mana]].
- {{ loca "Spellcrafting" "Deliveries.Strike.Description" | linkLocalizedTerms }}
- On a miss, all Mana spent is refunded.

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Shoot_Utility.png]]

### {{ loca "Spellcrafting" "Deliveries.Shoot.Name" }}

- Learned by the [[Spellblade | Spellcrafter---Spellblade]] at level 1
- Costs {{ $d.Shoot.Mana }} [[Mana]].
- {{ loca "Spellcrafting" "Deliveries.Shoot.Description" | linkLocalizedTerms }}
- On a miss, you get back any [[Mana]] spent trying to apply a Spellcraft Effect.
