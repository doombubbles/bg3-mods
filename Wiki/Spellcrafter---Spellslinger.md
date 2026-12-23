# Spellslinger

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

<img align="right" alt="Spellslinger Class Icon" height="150" width="150" src="images/ClassIcons/Spellslinger.png" />

**Spellslinger** is a Subclass of [[Spellcrafter]] that focuses on hurling crafted spells at range with spell attacks.

<h3>

> {{ loca "Spellcrafting" "Subclasses.Spellslinger.Description" | linkLocalizedTerms | quote }}

</h3>

## Subclass Features

*This subclass obtains all the features from its base class, [[Spellcrafter]], in addition to its unique features outlined below.*

### Level 1

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Bolt_Utility.png]]

#### Bolt and Beam

You learn [[Spellcraft Delivery: Bolt and Beam]].

{{ loca "Spellcrafting" "DeliveryPassives.BoltAndBeam.Description" | linkLocalizedTerms }}

### Level 5

![[Game/ControllerUIIcons/skills_png/Spell_Abjuration_Counterspell.png]]

#### Counterspell

You can cast ?[[Counterspell]] as a [[Reaction]] by spending [[Mana]]. As you gain Spellslinger levels, you can spend more Mana to cast it at a higher spell level.

| Spellslinger Level | Spell Level | Mana |
| --- | --- | --- |
| 5 | 3 | 4 |
| 7 | 4 | 5 |
| 9 | 5 | 6 |
| 11 | 6 | 7 |

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Bolt_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellslinger.ArcaneRebound.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellslinger.ArcaneRebound.Description" (index $.Spellcrafter.SpellslingerMissRefunds 0 | toString) | linkLocalizedTerms }}

### Level 10

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Bolt_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellslinger.ArcaneRebound.2.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellslinger.ArcaneRebound.Description" (index $.Spellcrafter.SpellslingerMissRefunds 1 | toString) | linkLocalizedTerms }}

Replaces [[Improved Delivery: Bolt and Beam]].
