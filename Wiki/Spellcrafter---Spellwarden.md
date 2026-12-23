# Spellwarden

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

<img align="right" alt="Spellwarden Class Icon" height="150" width="150" src="images/ClassIcons/Spellwarden.png" />

**Spellwarden** is a Subclass of [[Spellcrafter]] that focuses on healing and buffing allies.

<h3>

> {{ loca "Spellcrafting" "Subclasses.Spellwarden.Description" | linkLocalizedTerms | quote }}

</h3>

## Subclass Features

*This subclass obtains all the features from its base class, [[Spellcrafter]], in addition to its unique features outlined below.*

### Level 1

#### Proficiencies

- [[Medium armour]], ?[[Shields]] and [[Simple weapons]]

![[Game/ControllerUIIcons/skills_png/Spell_Evocation_CureWounds.png]]

#### Healing

You learn [[Spellcraft Base: Healing]].

{{ loca "Spellcrafting" "Bases.Healing.ToggleDescription" | linkLocalizedTerms }}

![[Game/ControllerUIIcons/skills_png/Spell_Abjuration_WardingBond.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellwarden.WardingSpellcraft.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellwarden.WardingSpellcraft.Description" | linkLocalizedTerms }}

### Level 5

![[Game/ControllerUIIcons/skills_png/Spell_Shield.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellwarden.SpellWard.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellwarden.SpellWard.Description" ($.Spellcrafter.SpellWardMana | toString) | linkLocalizedTerms }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Remote_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellwarden.SharedBlessings.1.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellwarden.SharedBlessings.Description" (index $.Spellcrafter.SharedBlessingsManaCaps 0 | toString) | linkLocalizedTerms }}

The limit uses the effect's own Mana cost.

### Level 10

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Remote_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellwarden.SharedBlessings.2.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellwarden.SharedBlessings.Description" (index $.Spellcrafter.SharedBlessingsManaCaps 1 | toString) | linkLocalizedTerms }}

Replaces [[Improved Delivery: Remote]].
