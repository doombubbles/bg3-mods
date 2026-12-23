# Spellcrafter

<!-- markdownlint-configure-file {"MD013": false, "MD033": false, "MD024": {"siblings_only": true}, "MD036": false, "MD055": false, "MD056": false} -->

{{- $sc := $.Spellcrafter -}}
{{- $startingEffects := int $sc.StartingEffects -}}
{{- $effectsPerLevel := int $sc.EffectsPerLevel -}}
{{- $capPeriod := ternary "Turn" "Spell" $sc.LimitManaPerTurn }}
{{- $powerNames := list "I" "II" "III" "IV" "V" "VI" }}

**Spellcrafter** is a new class added by the Spellcrafting mod. Instead of getting [[Spell Slots]] and learning normal spells, Spellcrafters get a pool of [[Mana]] to spend on customized spells that they assemble at the moment of casting. Crafted spells have 3 main components: a [[Spellcraft Base | Spellcraft-Bases]] that sets its damage type and/or saving throw, a [[Spellcraft Delivery | Spellcraft-Deliveries]] that sets its range / targets / area / etc., and optionally a [[Spellcraft Effect | Spellcraft-Effects]] to apply a status condition. Spellcrafters use Intelligence for their casting.

**Hotbar tip:** Press K and drag your Spellcraft toggles in the Common tab onto the main hotbar. Use the + button to make room, and the Lock icon to unlock for easier movement.

<img align="right" alt="Spellcrafter Class Icon" height="150" width="150" src="images/ClassIcons/Spellcrafter.png" />


<h3>

> {{ loca "Spellcrafting" "Class.Description" | quote }}

</h3>

The Spellcrafter subclasses are:

<span>
<h3>
[[Spellslinger | Spellcrafter---Spellslinger]]
&nbsp;⋅
[[Spellblade | Spellcrafter---Spellblade]]
&nbsp;⋅
[[Spellwarden | Spellcrafter---Spellwarden]]
</h3>
</span>

{{- $features := dict
  "1" "[[Spellcrafting | #spellcrafting]], [[Spellcraft Power I]], [[Spellcraft Focus]], [[Choose a subclass | #level-1]]"
  "2" "-"
  "3" "[[Spellcraft Power II]]"
  "4" "[[Feat]]"
  "5" (printf "[[Spellcraft Power III]], [[%s]], [[Subclass Feature | #level-5]]" (loca "Spellcrafting" "Dice.2.Name"))
  "6" "-"
  "7" "[[Spellcraft Power IV]]"
  "8" "[[Feat]]"
  "9" "[[Spellcraft Power V]]"
  "10" (printf "[[%s]], [[Subclass Feature | #level-10]]" (loca "Spellcrafting" "Dice.3.Name"))
  "11" "[[Spellcraft Power VI]]"
  "12" "[[Feat]]"
}}

<table>
  <tbody>
    <tr>
      <th colspan="7"><div align="center">Spellcrafter Class Progression</div></th>
    </tr>
    <tr>
      <th><div align="center">Level</div></th>
      <th><div align="center">Features</div></th>
      <th><div align="center">Bases<br/>Known</div></th>
      <th><div align="center">Deliveries<br/>Known</div></th>
      <th><div align="center">Effects<br/>Known</div></th>
      <th><div align="center">Mana</div></th>
      <th><div align="center">Max Mana<br/>per {{ $capPeriod }}</div></th>
    </tr>
{{- range $level := untilStep 1 13 1 }}
    <tr>
      <td>[[{{ $level }} | #level-{{ $level }}]]</td>
      <td>{{ index $features (toString $level) }}</td>
      <td><div align="center">{{ add 2 $level }}</div></td>
      <td><div align="center">{{ add 2 (div (sub $level 1) 2) }}</div></td>
      <td><div align="center">{{ add $startingEffects (mul $effectsPerLevel (sub $level 1)) }}</div></td>
      <td><div align="center">{{ mul $sc.ManaPerLevel $level }}</div></td>
      <td><div align="center">{{ mul $sc.MaxManaPerSpellPerLevel $level }}</div></td>
    </tr>
{{- end }}
  </tbody>
</table>

**Note**: Bases Known doesn't count bases that can be given automatically at level 1, such as [[Spellcraft Base: Willing]] or [[Spellcraft Base: Healing]].

## Class Information

**Hit points**

- At level 1: 6 + [[CON]] Modifier
- On level up: 4 + [[CON]] Modifier

**Key abilities**

- [[Intelligence]] for Spell Save DCs and Spell Attack Rolls
- [[Constitution]] for Hit Points and keeping [[Spellcraft Focus]]

**Saving Throw Proficiencies**

- [[Intelligence]], [[Constitution]]

**Equipment proficiencies**

- [[Simple weapons]]
- No armour or shield proficiencies

**Skills with proficiency (Choose 2)**

- [[Arcana]], [[History]], [[Insight]], [[Investigation]], [[Medicine]], [[Religion]]

**Starting Equipment**

- The same as a ?[[Wizard]], including a Quarterstaff, a Robe, Shoes and 2 Potions of Healing.

*When [[Multiclassing]] into Spellcrafter, the base class grants no proficiencies. You gain the equipment proficiencies listed for your chosen subclass.*

### Spellcrafting

Spellcrafters learn Spellcraft components and assemble individual spells when casting. Most components are passive toggles.

- **[[Spellcraft Bases | Spellcraft-Bases]]** are passive toggles for choosing whether your spells deal a type of damage, heal, or deal no damage, and which ability targets use if they make a saving throw.
- **[[Spellcraft Effects | Spellcraft-Effects]]** are passive toggles that add a condition or buff. Harmful effects land on enemies that fail your chosen harmful base's saving throw. Beneficial effects apply to allies when you use a non-damaging base.
- **[[Spellcraft Deliveries | Spellcraft-Deliveries]]** are the spells you cast from your hotbar. They determine how your spell reaches its targets, such as through a projectile, a melee attack, or an area of effect. Additional targets and larger areas cost more Mana.
- **[[Spellcraft Power]]** toggles spend extra Mana to increase damage or healing, or to apply a stronger version of an effect.
- **[[Spellcraft Focus]]** is a passive toggle that makes your spell effects last much longer for {{ $sc.Focus.Mana }} extra Mana. You can maintain only one focused effect at a time through a status similar to Concentration.

Your crafted spells cost the delivery's Mana plus the extra Mana for every toggle that's on. {{ loca "Spellcrafting" "Bases.EffectSurcharge" | linkLocalizedTerms }}

![[Game/ActionResources_c/Icons/ArcaneRecoveryPoint.png]]

#### Mana

{{ loca "Spellcrafting" "Resources.Mana.Description" }} You gain {{ $sc.ManaPerLevel }} Mana per Spellcrafter level, and regain all of it on a [[Long Rest]].

![[Game/ActionResources_c/Icons/ArcaneRecoveryPoint.png]]

#### Max Mana per {{ $capPeriod }}

{{ loca "Spellcrafting" "Resources.MaxManaPerSpell.Description" }} It's {{ $sc.MaxManaPerSpellPerLevel }} per Spellcrafter level.{{ if $sc.LimitManaPerTurn }} Mana refunds also restore that much of your turn budget.{{ end }}

#### Damage

{{- $dice := $sc.DiceLevels }}

Most deliveries deal {{ (index $dice 0).Dice }} of their base's damage, increasing with your Spellcrafter level (not character level){{ range $i, $d := rest $dice }}{{ if $i }} and{{ end }} to {{ $d.Dice }} at level {{ $d.Level }}{{ end }}. [[Spellcraft Delivery: Strike]] and [[Spellcraft Delivery: Shoot]] instead add a flat 1d8 to their weapon damage.
{{- range $i, $d := rest $dice }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Remote_Utility.png]]

##### {{ loca "Spellcrafting" (printf "Dice.%d.Name" (add $i 2)) }}

{{ loca "Spellcrafting" "Dice.Description" (index $dice $i).Dice $d.Dice | linkLocalizedTerms }}
{{- end }}

![[Game/ControllerUIIcons/skills_png/Action_Mag_SpellSlotRestoration.png]]

#### Spellcraft Power

Each Spellcraft Power tier is a separate toggle that adds damage or healing dice to your crafted spells for extra Mana. Only one tier can be on at a time. With [[Spellcraft Base: Willing]], Power instead upcasts effects such as [[False Life | Spellcraft Effect: False Life]].

| Tier | Gained at Level | Extra Mana | Extra Damage or Healing |
| ---- | --------------- | ---------- | ----------------------- |
{{- range $i, $p := $sc.Power }}
{{- $name := index $powerNames $i }}
| [[{{ $name }} | #spellcraft-power-{{ lower $name }}]] | {{ add 1 (mul 2 $i) }} | {{ add 1 $i }} | {{ $p.Dice }} |
{{- end }}

![[Game/ControllerUIIcons/skills_png/PassiveFeature_IronMind.png]]

#### Spellcraft Focus

{{ loca "Spellcrafting" "Focus.ToggleDescription" | linkLocalizedTerms }}

![[Game/ControllerUIIcons/skills_png/PassiveFeature_MageSlayer_BreakConcentration.png]]

##### End Focus

{{ loca "Spellcrafting" "Focus.EndDescription" }}

## Level Information

### Level 1

#### Mana: {{ $sc.ManaPerLevel }}, Max Mana per {{ $capPeriod }}: {{ $sc.MaxManaPerSpellPerLevel }}

#### Spellcraft Bases

- Learn [[Spellcraft Base: Willing]].
- Choose 3 [[Spellcraft Bases | Spellcraft-Bases]] to learn.

#### Spellcraft Deliveries

- Learn [[Spellcraft Delivery: Self]] and [[Spellcraft Delivery: Remote]].{{- if gt $startingEffects 0 }}

#### Spellcraft Effects

- Choose {{ $startingEffects }} [[Spellcraft Effect{{ if ne $startingEffects 1 }}s{{ end }} | Spellcraft-Effects]] to learn.
{{- end }}

#### Toggles

![[Game/ControllerUIIcons/skills_png/Action_Mag_SpellSlotRestoration_1.png]]

##### Spellcraft Power I

- Gain the [Spellcraft Power I](#spellcraft-power) and [[Spellcraft Focus]] toggles.

#### Select a subclass

<table>
  <tbody>
    <tr>
      <th>
        <div align="center">
          <img src="images/ClassIcons/Spellslinger.png" alt="Spellslinger" height=150 width="150" />
          <br/>
          [[Spellslinger | Spellcrafter---Spellslinger]]
        </div>
      </th>
      <th>
        <div align="center">
          <img src="images/ClassIcons/Spellblade.png" alt="Spellblade" height=150 width="150" />
          <br/>
          [[Spellblade | Spellcrafter---Spellblade]]
        </div>
      </th>
      <th>
        <div align="center">
          <img src="images/ClassIcons/Spellwarden.png" alt="Spellwarden" height=150 width="150" />
          <br/>
          [[Spellwarden | Spellcrafter---Spellwarden]]
        </div>
      </th>
    </tr>
    <tr>
      <td>
        <ul>
          <li>[[Spellcraft Delivery: Bolt and Beam]]</li>
        </ul>
      </td>
      <td>
        <ul>
          <li>[[Light armour]] and [[Martial weapons]] proficiency</li>
          <li>[[Spellcraft Delivery: Strike]]</li>
          <li>[[Spellcraft Delivery: Shoot]]</li>
        </ul>
      </td>
      <td>
        <ul>
          <li>[[Medium armour]], ?[[Shields]] and [[Simple weapons]] proficiency</li>
          <li>[[Spellcraft Base: Healing]]</li>
          <li>[[Warding Spellcraft]]</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>

{{- range $level := untilStep 2 13 1 }}

### Level {{ $level }}

{{- if has $level (list 4 8 12) }}

#### Choose a [[Feat]]

{{- end }}

#### Mana: {{ mul $sc.ManaPerLevel $level }}, Max Mana per {{ $capPeriod }}: {{ mul $sc.MaxManaPerSpellPerLevel $level }}

#### Spellcraft Bases

- Choose 1 additional [[Spellcraft Base | Spellcraft-Bases]] to learn.
{{- $newBases := list }}
{{- range $sc.Bases }}
  {{- if and (not .Friendly) (eq (int (.Level | default 1)) $level) }}
    {{- $newBases = append $newBases (printf "[[%s | Spellcraft Base: %s Save]]" .Name .Name) }}
  {{- end }}
{{- end }}
{{- if $newBases }}
- Newly available: {{ join ", " $newBases }}
{{- end }}
{{- if eq (mod $level 2) 1 }}

#### Spellcraft Deliveries

- Choose 1 additional [[Spellcraft Delivery | Spellcraft-Deliveries]] to learn.
{{- $newDeliveries := list }}
{{- range $name, $d := $sc.Deliveries }}
  {{- if eq (int ($d.Level | default 0)) $level }}
    {{- $newDeliveries = append $newDeliveries (printf "[[%s | %s]]" $name (loca "Spellcrafting" (printf "Deliveries.%s.Name" $name))) }}
  {{- end }}
{{- end }}
{{- if $newDeliveries }}
- Newly available: {{ join ", " $newDeliveries }}
{{- end }}
{{- end }}{{- if gt $effectsPerLevel 0 }}

#### Spellcraft Effects

- Choose {{ $effectsPerLevel }} additional [[Spellcraft Effect{{ if ne $effectsPerLevel 1 }}s{{ end }} | Spellcraft-Effects]] to learn.
{{- $newEffects := list }}
{{- range $sc.Effects }}
  {{- if and (eq (int (include "spellcraftEffectUnlockLevel" .)) $level) (or (not (hasKey . "Subclasses")) .Subclasses) }}
    {{- $name := loca "Spellcrafting" (printf "Effects.%s.ToggleName" .Name) }}
    {{- $newEffects = append $newEffects (printf "[[%s | %s]]" (trimPrefix "Spellcraft Effect: " $name) $name) }}
  {{- end }}
{{- end }}
{{- if $newEffects }}
- Newly available: {{ join ", " $newEffects }}
{{- end }}
{{- end }}
{{- if eq (mod $level 2) 1 }}
{{- $tier := div (sub $level 1) 2 }}
{{- $name := index $powerNames $tier }}

![[Game/ControllerUIIcons/skills_png/Action_Mag_SpellSlotRestoration_{{ add 1 $tier }}.png]]

#### Spellcraft Power {{ $name }}

- Gain the [Spellcraft Power {{ $name }}](#spellcraft-power) toggle, adding {{ (index $sc.Power $tier).Dice }} damage or healing for {{ add 1 $tier }} extra Mana.
{{- end }}
{{- range $i, $d := rest $sc.DiceLevels }}{{ if eq (int $d.Level) $level }}

#### Damage: {{ $d.Dice }}

- Gain [[{{ loca "Spellcrafting" (printf "Dice.%d.Name" (add $i 2)) }}]], increasing your crafted spells' damage to {{ $d.Dice }}.
{{- end }}{{ end }}
{{- if has $level (list 5 10) }}

#### Subclass feature

<table>
  <tbody>
    <tr>
      <th><div align="center">[[Spellslinger | Spellcrafter---Spellslinger]]</div></th>
      <th><div align="center">[[Spellblade | Spellcrafter---Spellblade]]</div></th>
      <th><div align="center">[[Spellwarden | Spellcrafter---Spellwarden]]</div></th>
    </tr>
    <tr>
      <td>
{{- if eq $level 5 }}
        <ul>
          <li>[[Counterspell | Spellcrafter---Spellslinger#counterspell]]</li>
          <li>[[Improved Delivery: Bolt and Beam]]</li>
        </ul>
{{- else }}
        <ul>
          <li>[[Superior Delivery: Bolt and Beam]]</li>
        </ul>
{{- end }}
      </td>
      <td>
{{- if eq $level 5 }}
        <ul>
          <li>[[Extra Attack | Spellcrafter---Spellblade#extra-attack]]</li>
          <li>[[Improved Delivery: Strike and Shoot]]</li>
        </ul>
{{- else }}
        <ul>
          <li>[[Superior Delivery: Strike and Shoot]]</li>
        </ul>
{{- end }}
      </td>
      <td>
{{- if eq $level 5 }}
        <ul>
          <li>[[Spell Ward]]</li>
          <li>[[Improved Delivery: Remote]]</li>
        </ul>
{{- else }}
        <ul>
          <li>[[Superior Delivery: Remote]]</li>
        </ul>
{{- end }}
      </td>
    </tr>
  </tbody>
</table>
{{- end }}
{{- end }}
