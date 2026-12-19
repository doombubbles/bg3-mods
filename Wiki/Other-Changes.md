# Other Changes

**Heat** - Deals 1 damage per turn instead of 1d4 (this then goes to 0 if you have Fire Resistance), and can stack beyond 7 (but Heat Convergence still only consumes up to 7 stacks at a time)

**Goaded and Taunted** - No longer makes player characters actually lose control (theoretically), just keeps their real listed effects of Disadvantage against others.

**Arcane Charge** - Fixed parts of functionality to match description, and fixed parts of description to match functionality: While Threatened, affected entity adds their Proficiency Bonus to damage it deals with spells.

**Dragonborn Breath Weapons** - Damage dice changes from 2d6/3d6/4d6 to 1d12/2d12/3d12, and usable per battle instead of per short rest 

**Hunger of Hadar** - The acid damage portion now uses the correct Save DC

**Radiating Orb** - Now counts as Illuminating the target

**Infernal Rapier** - Cambion will no longer go away when you get CC'd

**Gloves of Power** - Absolute's Bane passive no longer secretly requires the Brand of the Absolute to work

**Cultist Brand** - Now has a weapon action that will apply the Brand of the Absolute to you.

**Drakethroat Glaive** - For QoL purposes you can now cast Elemental Weapon from the Glaive without needing to equip it, however the buff granted will go away if the Glaive leaves your inventory.

**Ring of Mind-Shielding** - Now also gives Advantage on Intelligence Saving Throws

**Shield Dwarves** - Now actually have innate Shield Proficiency

**False Life** - Recasting the spell now correctly replaces its existing effect instead of stacking it.

**Click Heels** - Reaction attacks against the user now correctly have Disadvantage.

**Booming Blade** - Now correctly counts as dealing Thunder damage.

## Non-Gameplay Changes

**Disintegrate** - Changed VFX slightly to include some more red

**Gauntlets of Hill Giant Strength** - Renamed to Gauntlets of Frost Giant Strength

**Haste Helm** - Renamed to Momentum Helm

**Thermodynamic Axe** - Renamed to Thermodynamxe

## Experimental Features

### Caster Extra Attack

Spellcasters with 3rd-level spell slots and above can exchange spell-slot progression for additional attacks:

- "Caster Extra Attack" grants [[Extra Attack]] and reduces casting by one progression step: full caster to half caster, or half caster to one-third caster.
- At character level 11, "Caster Improved Extra Attack" can upgrade an existing Extra Attack to [[Improved Extra Attack]] by reducing casting another progression step.
  - A full caster with natural Extra Attack becomes a half caster.
  - A half caster with natural Extra Attack becomes a one-third caster.
  - A full caster using Caster Extra Attack can upgrade from half-caster to one-third-caster progression.
- Toggling off does not undo that day's exchange, but it will prevent it from being applied again after the next Long Rest.
- Can't be toggled on if you've already exepended any of the relevant higher level spell slots

## Other Mod Changes

These changes will apply to other mods if you have DoombubblesTweaks below them in the Mod Manager load order.

### Cleric Subclasses

Arcana Domain now gets Mage Armour instead of Detect Magic, Counterspell instead of Dispel Magic, and Polymorph instead of Arcane Eye as Domain Spells.

Their Channel Divinity also now correctly starts Banishing creatures at 5th level like in tabletop

### Artificer

Arcane Firearm changed to {{ get .loca "h3a5390c0gc1c0g4ebeg851fg634bb80d803c" | quote }}

This makes it actually follow the BG3 precedent of changing "add to one damage roll" effects like Empowered Evocation to be always applying.

Fixed Flash of Genius to not show up as an interrupt if it wouldn't help
