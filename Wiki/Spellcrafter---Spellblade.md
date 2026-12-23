# Spellblade

<!-- markdownlint-configure-file {"MD013": false, "MD033": false} -->

{{- $strike := $.Spellcrafter.Deliveries.Strike }}

<img align="right" alt="Spellblade Class Icon" height="150" width="150" src="images/ClassIcons/Spellblade.png" />

**Spellblade** is a Subclass of [[Spellcrafter]] that channels crafted spells through weapon attacks.

<h3>

> {{ loca "Spellcrafting" "Subclasses.Spellblade.Description" | linkLocalizedTerms | quote }}

</h3>

## Subclass Features

*This subclass obtains all the features from its base class, [[Spellcrafter]], in addition to its unique features outlined below.*

### Level 1

#### Proficiencies

- [[Light armour]] and [[Martial weapons]]

![[Game/ControllerUIIcons/skills_png/Action_WeaponBond.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellblade.BindSpellWeapon.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellblade.BindSpellWeapon.Description" | linkLocalizedTerms }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Strike_Utility.png]]

#### Strike

You learn [[Spellcraft Delivery: Strike]].

{{ loca "Spellcrafting" "Deliveries.Strike.Description" | linkLocalizedTerms }}

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Shoot_Utility.png]]

#### Shoot

You learn [[Spellcraft Delivery: Shoot]].

{{ loca "Spellcrafting" "Deliveries.Shoot.Description" | linkLocalizedTerms }}

### Level 5

![[Game/ControllerUIIcons/skills_png/PassiveFeature_ExtraAttack.png]]

#### Extra Attack

- You can attack twice, instead of once, whenever you take the Attack action on your turn.

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Strike_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellblade.EfficientStrike.1.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellblade.EfficientStrike.Description" (toString (index $strike.SpellbladeRefunds 0)) | linkLocalizedTerms }}

### Level 10

![[images/ControllerIcons/skills_png/Action_Spellcrafter_Strike_Utility.png]]

#### {{ loca "Spellcrafting" "Subclasses.Spellblade.EfficientStrike.2.Name" }}

{{ loca "Spellcrafting" "Subclasses.Spellblade.EfficientStrike.Description" (toString (index $strike.SpellbladeRefunds 1)) | linkLocalizedTerms }}

*Replaces {{ loca "Spellcrafting" "Subclasses.Spellblade.EfficientStrike.1.Name" }}.*
