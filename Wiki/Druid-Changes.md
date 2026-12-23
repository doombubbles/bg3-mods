{{- $wa := .Druid.WildAspect -}}
# Druid Changes

## Wild Aspect

<img align="right" alt="Wild Aspect icon" height="150" width="150" src="Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape.png" />

<!-- excerpt: overview -->

**Wild Aspect** is a new [Druid](https://bg3.wiki/wiki/Druid) feature that sits alongside [Wild Shape](https://bg3.wiki/wiki/Wild_Shape). Instead of turning into a beast, you channel its spirit: you keep your own body, gear and spells, but pick up the beast's toughness and a couple of its signature abilities.

Every Druid learns Wild Aspect at Level 2, and each Wild Aspect form unlocks at the same level and for the same Circles as its Wild Shape counterpart.

<!-- /excerpt: overview -->

### How it works

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape.png]]

#### Wild Aspect Action

{{ getf .loca (ternary "h82fa6140g705bg4db4gb55cgce195e7d038c" "h624ad6ddgace1g42e1g8049g1ef0a0a24761" $wa.UnarmoredOnly) "1d4 Bludgeoning damage (1d6 at Druid Level 4, 1d8 at Level 8, 1d10 at Level 12)" | include "wikify" }}

- Costs 1 [[Bonus Action]] and 1 [[Wild Shape Charge]] (2 for the Myrmidons)
- Lasts until dismissed, and you can't cast spells while it's active (see the toggle below)
- You can't use Wild Aspect while in Wild Shape, or Wild Shape while a Wild Aspect is active.
- Use **Dismiss Wild Aspect** to end it early.

Circle of the Moon Druids also get their Wild Shape perks while in a Wild Aspect:

- [Lunar Mend](https://bg3.wiki/wiki/Lunar_Mend) is available.
- [Wild Strike](https://bg3.wiki/wiki/Wild_Strike) and Improved Wild Strike grant their extra attacks, for both weapon and unarmed attacks.
- [Primal Strike](https://bg3.wiki/wiki/Primal_Strike) makes your unarmed attacks magical.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape.png]]

#### Wild Aspect toggle

Every Druid also gets a toggleable **Wild Aspect** passive at Level 2.

- {{ getf .loca "he952e76dg31c1g44a8gb097gd3f018d546aa" (print $wa.Duration) | include "wikify" }}
- While it's off, [Lunar Mend](https://bg3.wiki/wiki/Lunar_Mend) and the aspects' own abilities can still be used despite spellcasting being blocked.

### Forms

Each form raises your Strength, Dexterity and Constitution to at least the beast's scores, and{{ if $wa.UnarmoredOnly }} while you aren't wearing armour{{ end }} sets your [[Armour Class]] to the beast's base AC + your [[Dexterity Modifier]].

| Form | Available | STR | DEX | CON | Base AC |
| --- | --- | ---: | ---: | ---: | ---: |
{{- range list
  (list "Badger" "Badger" "Level 2")
  (list "Cat" "Cat" "Level 2")
  (list "Spider" "Giant Spider" "Level 2")
  (list "Wolf_Dire" "Dire Wolf" "Level 2")
  (list "Bear_Polar" "Polar Bear" "Moon Level 2")
  (list "DeepRothe" "Deep Rothé" "Level 4")
  (list "Raven" "Dire Raven" "Moon Level 4")
  (list "Panther" "Panther" "Level 6")
  (list "Owlbear" "Owlbear" "Level 6")
  (list "SaberTooth_Tiger" "Sabre-Toothed Tiger" "Moon Level 8")
  (list "Dilophosaurus" "Dilophosaurus" "Level 10")
  (list "Myrmidon_Air" "Air Myrmidon" "Moon Level 10")
  (list "Myrmidon_Earth" "Earth Myrmidon" "Moon Level 10")
  (list "Myrmidon_Fire" "Fire Myrmidon" "Moon Level 10")
  (list "Myrmidon_Water" "Water Myrmidon" "Moon Level 10")
}}
{{- $f := get $wa.Forms (index . 0) }}
| [[{{ index . 1 }}]] | {{ index . 2 }} | {{ $f.Str }} | {{ $f.Dex }} | {{ $f.Con }} | {{ $f.Armor }} |
{{- end }}

Abilities granted by a Wild Aspect are temporary and disappear when it ends. Abilities marked as weapon or unarmed come in two versions, and you only see the one that matches what's in your main hand.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_GiantBadger.png]]

#### Badger

- [[Resistance]] to [[Bludgeoning Damage | Bludgeoning]], [[Piercing Damage | Piercing]] and [[Slashing Damage | Slashing]] damage.
- Immune to being Poisoned, [[Frightened]] and Charmed.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_Cat.png]]

#### Cat

- **Feline Fall** - Take half damage from falling.
- **Nimble As a Cat** - +1 to Dexterity Saving Throws and +1.5m jump distance.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_GiantSpider.png]]

#### Giant Spider

- **Web** - Costs 1 [[Bonus Action]], once per combat. Covers a 4.5m area within 18m in webs.
- **Web Walker** - You can't get stuck in webs, and attackers have [[Disadvantage]] against you while you're in them.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_DireWolf.png]]

#### Dire Wolf

- **Pack Tactics** - [[Advantage]] on attack rolls while a conscious ally is within 3m.
- **Inciting Howl** - Costs 1 [[Action]]. Allies within 9m gain 3m of [[Movement Speed]] on their next turn.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_PolarBear.png]]

#### Polar Bear

- **Goading Roar** - Costs 1 [[Action]]. Enemies within 9m make a [[Wisdom]] Saving Throw or are Taunted for 2 turns.
- [[Advantage]] on [[Strength]] Checks.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_DeepRothe.png]]

#### Deep Rothé

- **Bull Rush** - Costs 1 [[Action]] and the movement travelled, once per turn. Charge up to 9m, pushing creatures in your path 3m away unless they succeed a Strength Saving Throw.
- **Unwavering Bull** - You can't be pushed against your will, and have [[Advantage]] on Saving Throws against being [[Restrained]].

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_Raven.png]]

#### Dire Raven

- **[[Fly]]** - Once per Short Rest. Fly up to 18m, costing half the distance in movement.
- **Rend Vision** (weapon or unarmed) - Costs 1 [[Action]], once per combat. A melee attack that [[Blinds | Blinded]] the target for 2 turns on a hit.

![[Game/ControllerUIIcons/skills_png/Action_WildShape_Panther.png]]

#### Panther

- **Prowl** - Once per Short Rest. Turn invisible; your first attack while invisible deals an extra 1d8 damage.
- **Pounce** - Costs 1 [[Bonus Action]] and the distance leapt in movement, once per turn. Leap at a creature, which makes a [[Strength]] Saving Throw or takes 2d8 + your Strength Modifier [[Bludgeoning Damage]] and is knocked [[Prone]].
- **Jugular Strike** (weapon or unarmed) - Costs 1 [[Action]], once per combat. A melee attack that deals an extra 2d6 [[Piercing Damage]] against a Prone target.

![[Game/ControllerUIIcons/skills_png/Skill_Druid_WildShape_Owlbear.png]]

#### Owlbear

- **Rupture** - Costs 1 [[Action]]. Creatures within 4m make a [[Strength]] Saving Throw or take 2d8 + your [[Strength Modifier]] or [[Dexterity Modifier]] (whichever is higher) [[Bludgeoning Damage]] and are pushed 3m. Half damage on a successful save.
- **Crushing Flight** - Costs 1 [[Bonus Action]] and 6m of movement, once per combat. Leap up to 16m; enemies within 3m of where you land make a Strength Saving Throw or are knocked [[Prone]].

![[Game/ControllerUIIcons/skills_png/Action_WildShape_SaberTooth.png]]

#### Sabre-Toothed Tiger

- **Jugular Strike** (weapon or unarmed) - Same as the [[Panther | #panther]]'s.
- **Animalistic Vitality** - +3.5m [[Movement Speed]]. While below half your hit points, regain 1d8 hit points at the start of each turn.

![[Game/ControllerUIIcons/skills_png/Action_WildShape_Dilophosaurus.png]]

#### Dilophosaurus

- **Corrosive Spit** - Costs 1 [[Action]], 18m range. The target makes a [[Constitution]] Saving Throw or takes 3d8 [[Acid Damage]] and loses 1 [[Armour Class]] each turn, up to -5. Water washes it off.
- **Pounce** - Same as the [[Panther | #panther]]'s.

### Myrmidons

Every Myrmidon aspect costs 2 Wild Shape Charges, gives you proficiency with that Myrmidon's weapons, and grants:

- **Elemental Warp** - Costs 1 [[Bonus Action]], once per combat. Teleport up to 18m.

![[Game/ControllerUIIcons/skills_png/Action_ElementalWildShape_Myrmidon_Air.png]]

#### Air Myrmidon

Proficiency with Flails.

- **Electrified Flail** (weapon) - Once per turn. A melee weapon attack that deals an extra 1d10 [[Lightning Damage]]. The target makes a [[Constitution]] Saving Throw or is [[Stunned]] for 2 turns.
- **Invisibility** - Once per Short Rest, requires [[Concentration]].
- **Raging Vortex** - Costs 1 [[Action]], once per combat. Summon a vortex within 18m that deals 2d8 [[Bludgeoning Damage]] per turn and Silences creatures inside it.

![[Game/ControllerUIIcons/skills_png/Action_ElementalWildShape_Myrmidon_Earth.png]]

#### Earth Myrmidon

- **Grounded Thunder Strike** (unarmed) - Once per turn. An unarmed attack that deals an extra 1d10 [[Thunder Damage]]. The target makes a [[Constitution]] Saving Throw or is knocked [[Prone]].
- **Muck to Metal** - Costs 5m of movement, only while you aren't wearing armour. +2 [[Armour Class]] for 4 turns.
- **Sludgy Sling** - Costs 1 [[Action]]. Creatures within 3m make a [[Dexterity]] Saving Throw or take 2d6 + your [[Wisdom Modifier]] [[Bludgeoning Damage]], and the ground around you turns to mud.

![[Game/ControllerUIIcons/skills_png/Action_ElementalWildShape_Myrmidon_Fire.png]]

#### Fire Myrmidon

Proficiency with Scimitars.

- **Scorching Strike** (weapon) - Once per turn. A melee weapon attack that deals an extra 1d10 [[Fire Damage]]. The target makes a [[Constitution]] Saving Throw or starts [[Burning]].
- **Cinderous Swipe** (weapon) - Costs 1 [[Action]], once per combat. Creatures in a 5m cone take 2d6 [[Fire Damage]] plus your weapon damage, or half on a successful [[Dexterity]] Saving Throw.
- **Myrmidon's Immolation** - Costs 1 [[Action]], once per Short Rest, requires [[Concentration]]. Gain [[Haste]] for 3 turns, followed by 1 turn of [[Lethargic]] when it ends.

![[Game/ControllerUIIcons/skills_png/Action_ElementalWildShape_Myrmidon_Water.png]]

#### Water Myrmidon

Proficiency with Tridents and Spears.

- **Hiemal Strike** (weapon) - Once per turn. A melee weapon attack that deals an extra 1d10 [[Cold Damage]]. The target makes a [[Constitution]] Saving Throw or is Chilled for 2 turns.
- **Explosive Icicle** - Costs 1 [[Action]], once per combat. A spell attack within 18m that deals 3d8 [[Cold Damage]] and freezes the ground where it lands.
- **Healing Vapours** - Costs 1 [[Action]], once per Short Rest, combat only. Other creatures within 9m regain 2d8 hit points, and the area fills with water.
