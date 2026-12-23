# Spellcrafter: vanilla class spells as Spellcraft effect candidates

Source: every spell in the base class spell lists (Bard, Cleric, Druid, Paladin, Ranger, Sorcerer, Warlock incl. patron
expanded lists, Wizard; cantrips through level 6), merged across Shared/SharedDev/Gustav/GustavX. Subclass-only lists
(domains, oaths, Hexblade, etc.) are not included.

An effect is a toggle that applies one status (or functor) to whatever a crafted spell hits, for `EffectDuration`
(2) turns, extendable with Maintain Focus. So a good candidate is a spell whose value is a single status on the target,
which still makes sense on a short duration and alongside damage.

Suggested Mana uses the default rule, which gives the effect's own (yaml, user-facing) cost:
- start at the spell's level (cantrips and ritual spells count as 0 and stay 0);
- +1 if it's single-target (self counts), -1 if it's AoE or multi-target (Bless, Bane, Slow): an effect lands on every
  target of the crafted spell, and spreading it over an area is the delivery's job;
- -1 if the spell also deals damage alongside the status ("dmg");
- at least 1 if the effect grants temporary HP or heals ("temp HP" / "heal"), and otherwise at least 0.

Ritual spells (vanilla `RitualCosts`: Longstrider, Silence, ...) cost 0, since they're castable without a slot.

Duration doesn't change the cost (tags like "long" in the notes are just descriptive). Damage bases add
`EffectSurcharge` on top while an effect is on. An effect's `Level` (Spellcrafter level it unlocks at) is set
separately, no earlier than 2L-1 for a level L source spell.

## Done already

| Effect | From | Status | Mana | Rule |
|---|---|---|---|---|
| Webbed | Web (L2, AoE, long) | SPELLCRAFTER_WEBBED | 1 | 1 |
| Blinded | Blindness (L2, single, long) | BLINDNESS | 3 | 3 |
| Hold Person | Hold Person (L2, single, long) | HOLD_PERSON | 3 | 3 |
| Blessed | Bless (L1, multi, long) | BLESS | 0 | 0 |
| Silenced | Silence (L2, AoE, long) | SILENCED | 0 | 0 |
| Faerie Fire | Faerie Fire (L1, AoE, long) | FAERIE_FIRE | 0 | 0 |
| Poisoned | Ray of Sickness (L1, single, dmg) | POISONED | 1 | 1 |
| Burning | Burning Hands (L1, AoE, dmg) | BURNING | 0 | 0 |
| Bane | Bane (L1, multi, long) | BANE | 0 | 0 |
| Hideous Laughter | Tasha's Hideous Laughter (L1, single, long) | HIDEOUS_LAUGHTER | 2 | 2 |
| Thunderwave | Thunderwave (L1, AoE, dmg) | Force(4.5) | 0 | 0 |
| Heroism | Heroism (L1, single, long, temp HP) | HEROISM | 2 | 2 |
| Blur | Blur (L2, self, long) | BLUR | 3 | 3 |
| Enlarge / Reduce | Enlarge/Reduce (L2, single, long) | ENLARGE / REDUCE | 3 | 3 |
| Crown of Madness | Crown of Madness (L2, single, long) | CROWN_OF_MADNESS | 3 | 3 |
| Aid | Aid (L2, multi, long, heal) | AID (until long rest, Power upcasts) | 1 | 1 |
| Sleeping | Sleep (L1, multi) | SLEEP (wakes on damage; undead immune; +1 since it has no HP pool limit) | 1 | 0 |
| Compelled Duel | Compelled Duel (L1, single) | COMPELLED_DUEL (Focus 3) | 2 | 2 |
| Mage Armour | Mage Armor (L1, single, long) | MAGE_ARMOR (until long rest, unarmoured only) | 2 | 2 |
| Mirror Image | Mirror Image (L2, self) | MIRROR_IMAGE_1 + ExtraStatuses 3 and 2 | 3 | 3 |
| Polymorphed | Polymorph (L4, single) | POLYMORPH_SHEEP (Focus 5) | 5 | 5 |
| Dominated | Dominate Person (L5, single) | DOMINATE_PERSON (humanoid, not undead) | 6 | 6 |
| Thoroughly Stuffed | Heroes' Feast (L6, multi, long) | HEROES_FEAST (until long rest) | 5 | 5 |

## Would definitely work

Plain statuses with no owner link, no item requirement, and sensible on a 2-turn duration. All implemented (2026-12-09)
except the ones marked **Deferred**, which are superseded or nearly superseded by another effect at the same or lower
Mana (Vicious Mockery, Guiding Bolt and Ray of Frost by Frightened/Faerie Fire/Webbed, Resistance by Blessed, Off
Balanced by Faerie Fire, Stoneskin by Blade Ward).

### Enemy

| Spell | Status | Mana | Notes |
|---|---|---|---|
| Ray of Frost | RAY_OF_FROST | 0 | **Deferred.** (dmg) -3 m movement. |
| Chill Touch | CHILL_TOUCH | 0 | (dmg) Can't regain HP; undead get disadvantage on attacks vs you. |
| Shocking Grasp | SHOCKING_GRASP | 0 | (dmg) No reactions. |
| Vicious Mockery | VICIOUSMOCKERY | 0 | **Deferred.** (dmg) Disadvantage on its next attack. |
| Guiding Bolt | GUIDING_BOLT | 1 | **Deferred.** (dmg) Next attack against it has advantage. |
| Create Water | WET | 0 | (long) Synergy with Cold/Lightning bases (vulnerability) and stops Burning. |
| Melf's Acid Arrow | ACID_ARROW | 2 | (dmg) 2d4 acid at end of turn; an Acid counterpart to Burning. |
| Dissonant Whispers | FRIGHTENED | 1 | (dmg) Disadvantage on everything, can't move. |
| Ray of Enfeeblement | RAY_OF_ENFEEBLEMENT | 3 | (long) Halved Strength weapon damage; own Con repeat save. |
| Gust of Wind | OFF_BALANCED | 1 | **Deferred.** Advantage against, disadvantage on Str/Dex checks; ends on hit. |
| Thunderous Smite | PRONE | 1 | (dmg) Knocked prone. |
| Slow | SLOW | 2 | (long) Own Wis repeat save. |
| Fear | FEARED | 2 | Own repeat save. |
| Confusion | CONFUSION | 3 | (long) Own Wis repeat save. |
| Contagion | CONTAGION_SLIMY_DOOM | 6 | (long) Disadvantage on Con checks/saves (pairs with Poison/Necrotic). |
| Hold Monster | HOLD_MONSTER | 6 | (long) Hold Person without the humanoid condition. |
| Otto's Irresistible Dance | IRRESISTIBLE_DANCE | 7 | (long) Own Wis repeat save. |

### Ally

| Spell | Status | Mana | Notes |
|---|---|---|---|
| Resistance | RESISTANCE | 0 | **Deferred.** (long) +1d4 saves. |
| Shield of Faith | SHIELD_OF_FAITH | 2 | (long) +2 AC. |
| Blade Ward | BLADE_WARD | 0 | Physical weapon resistance. |
| Longstrider | LONGSTRIDER | 0 | **Disabled** (commented out in the yaml and loca). (long) +3 m movement. |
| False Life | FALSE_LIFE | 2 | (long, temp HP) 7 temp HP. Until long rest, not Focusable; Power upcasts it on Friendly spells. |
| Sanctuary | SANCTUARY | 2 | (long) Ends if the target attacks. |
| Divine Favor | DIVINE_FAVOR | 2 | (long) +1d4 radiant weapon damage. |
| Protection from Evil and Good | PROTECTION_FROM_EVIL_AND_GOOD | 2 | (long) Your DoombubblesTweaks eyeball necklace reacts to this too. |
| Protection from Poison | PROTECTION_FROM_POISON | 3 | (long) Poison resistance and advantage vs poisoned. |
| Armor of Agathys | ARMOR_OF_AGATHYS | 2 | (long, temp HP) Temp HP + cold retaliation. Until long rest, not Focusable; Power upcasts it on Friendly spells. |
| Barkskin | BARKSKIN | 3 | (long) AC 16 floor. |
| Calm Emotions | CALM_EMOTIONS | 1 | (long) Charm/fear immunity. |
| Invisibility | INVISIBILITY | 3 | (long) Breaks on casting/attacking. |
| Fly | FLY | 4 | (long) Unlocks the Fly jump. |
| Freedom of Movement | FREEDOM_OF_MOVEMENT | 5 | (long) Paralysis/restraint/difficult terrain immunity. |
| Beacon of Hope | BEACON_OF_HOPE | 2 | (long) Maximised healing; pairs with the Healing base. |
| Haste | HASTE | 4 | (long) Vanilla Haste applies Lethargic when it ends; check that still happens. |
| Greater Invisibility | GREATER_INVISIBILITY | 5 | (long) |
| Stoneskin | STONESKIN | 5 | **Deferred.** (long) |
| Death Ward | DEATH_WARD | 5 | (long) |

## Would possibly work

Needs a helper status, a condition, a custom version, or design thought.

| Spell | Status / approach | Target | Concern |
|---|---|---|---|
| Hypnotic Pattern | HYPNOTIC_PATTERN | Enemy | Ends on damage, so it only works with no-damage bases. |
| Charm Person / Animal Friendship | CHARMED | Enemy | Ends when attacked; humanoid/beast conditions; no-damage only. |
| Command (Halt / Flee / Grovel / Approach) | COMMAND_* | Enemy | Halt is a full incapacitate; all want `Duration: 1`, or one effect per command. |
| Phantasmal Force | PHANTASMAL_FORCE | Enemy | Its damage tick is AI_ONLY in the status; check the player version. |
| Phantasmal Killer | PHANTASMAL_KILLER | Enemy | Frightened plus psychic damage each turn; strong. |
| Banishment | BANISHED | Enemy | Vanilla pairs it with BANISHMENT_OWNER on the caster. |
| Flesh to Stone | FLESH_TO_STONE_1 | Enemy | Multi-stage escalation; would need its stages to still chain. |
| Hex | HEX_STRENGTH etc. | Enemy | The bonus damage needs HEX_OWNER on the caster; the ability disadvantage alone works. |
| Hunter's Mark | HUNTERS_MARK | Enemy | Same owner-status pairing as Hex. |
| True Strike | TRUE_STRIKE | Enemy | Advantage for the source only; overlaps Guiding Bolt. |
| Bestow Curse / Eyebite | container variants | Enemy | Several sub-statuses; would pick one or make several effects. |
| Heat Metal | HEAT_METAL | Enemy | Needs a metal weapon/armour; item-targeted in vanilla. |
| Fear (disarm part) | DISARM | Enemy | Only matters for wielders. |
| Lesser Restoration / Remove Curse / Greater Restoration | Functor: RemoveStatus(SG_...) | Ally | Works as a functor effect ("Cleansing"); no status to Focus on. |
| Protection from Energy | PROTECTION_FROM_ENERGY_* | Ally | Five variants; could pick the element from the active base. |
| Enhance Ability | BEARS_ENDURANCE etc. | Ally | Six variants; one effect each, or pick one or two. |
| Blink | BLINK | Ally | Ends out of combat; per-turn chance mechanics. |
| Warding Bond | WARDING_BOND | Ally | Needs WARDING_BOND_CASTER on the caster. |
| Grease, Fog Cloud, Darkness, Entangle, Spike Growth, Stinking Cloud, Cloudkill, Plant Growth | Functor: CreateSurface at the target | Enemy | A possible "surface" effect family; needs testing that the passive's CreateSurface lands on the target. |

## Unnecessary

Covered by bases, deliveries, Power, or an existing effect.

- **Pure damage:** Fire Bolt, Acid Splash, Poison Spray, Sacred Flame, Toll the Dead, Eldritch Blast, Magic Missile,
  Scorching Ray, Chromatic Orb, Ice Knife, Inflict Wounds, Shatter, Fireball, Lightning Bolt, Call Lightning, Blight,
  Cone of Cold, Flame Strike, Circle of Death, Chain Lightning, Disintegrate, Lightning Arrow, Hail of Thorns, Ice
  Storm, Insect Plague, Sunbeam (damage part), Bursting Sinew, Thorn Whip (pull).
- **Healing:** Cure Wounds (+ Mass), Healing Word (+ Mass), Prayer of Healing, Heal, Lay on Hands.
- **Duplicates an existing or candidate effect:** Color Spray, Sunbeam, Blinding Smite (Blinded); Arms of Hadar (no
  reactions, same as Shocking Grasp); Searing Smite (Burning); Ensnaring Strike (Webbed); Wrathful Smite (Frightened);
  Branding Smite (Faerie Fire); Enthrall (weak FOV narrowing).
- **Out-of-combat utility:** Guidance, Friends, Darkvision, Feather Fall, Jump, See Invisibility, Pass without Trace,
  Speak with Animals, Speak with Dead, Detect Thoughts, Thaumaturgy, Divine Sense.

## Doesn't make sense

- **Summons:** Find Familiar, Animate Dead, Create Undead, Conjure Elemental(s), Conjure Woodland Beings, Planar Ally,
  Spiritual Weapon, Guardian of Faith, Flaming Sphere, Mage Hand, Minor Illusion, Dancing Lights, Cloud of Daggers,
  Moonbeam, Hunger of Hadar, Spirit Guardians, Daylight, Glyph of Warding, Goodberry, Freezing Sphere, Grasping Vine,
  Black Tentacles, Sleet Storm, Globe of Invulnerability, Silence (aura - the status is already used).
- **Walls, teleports and movement:** Wall of Fire/Ice/Stone/Thorns, Blade Barrier, Misty Step, Dimension Door, Arcane
  Gate, Wind Walk, Expeditious Retreat, Gaseous Form.
- **Weapon or item enchantments:** Magic Weapon, Elemental Weapon, Shillelagh, Flame Blade, Shadow Blade, Light,
  Produce Flame, Arcane Lock, Knock, Booming Blade, Divine Smite.
- **Reactions, self-only or one-off mechanics:** Shield, Counterspell, Hellish Rebuke, Fire Shield, Disguise Self, Seeming, Feign Death, Crusader's Mantle (aura), Aura of Vitality, Dispel Evil and Good,
  Witch Bolt (linked beam), Vampiric Touch (self-buff to the caster), Harm (huge max-HP cut), Revivify, Resilient
  Sphere, Telekinesis, Conjure Barrage.
