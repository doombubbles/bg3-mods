# Spellcrafter: Minimal-Visual Delivery Setups

This doc covers how to keep Spellcrafter's deliveries fully working (targeting preview, hit/save resolution, damage, AoE target selection, tooltips) with the normal projectile, zone and explosion visuals removed, and with visuals placed on entities and on the ground instead. It builds on [SPELLCRAFTER_DELIVERY_ANIMATIONS.md](SPELLCRAFTER_DELIVERY_ANIMATIONS.md), which covers body animations and donor VFX, and doesn't repeat it.

Paths are relative to `bin/bg3-modders-multitool/UnpackedData/` unless they start with `DoombubblesTweaks/`. Confidence tags: **High** means data evidence plus well-known BG3 behaviour, **Medium** means a reasonable inference from the data, **Unverified** means it needs an in-game test.

**How the effect names were resolved.** The previous doc noted that `MultiEffectInfos/<guid>.lsf` files are binary. LSLib's `Divine.exe` is installed at `C:/Program Files/lslib/Tools/`, and `Divine.exe -g bg3 -a convert-resources -s <dir> -d <out> -i lsf -o lsx` converts them all. Converting the effect banks (`*/Content/Assets/Effects/**/_merged.lsf`) the same way maps each `EffectResourceGuid` to a `VFX_*` name. Every MultiEffectInfo (MEI) breakdown below (effect names, bones, durations) comes from those conversions.

## TL;DR

| Delivery    | SpellType                                      | Blank                                                                              | Caster visual                                   | Target / ground visual                                                       |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------- |
| Touch       | `Target`                                       | `TargetEffect`                                                                     | `PrepareEffect` + hand-only `CastEffect`        | Per-element hit `EFFECT` status (duration 0) on success                       |
| Beam        | `Target` + `Attack(AttackType.RangedSpellAttack)` | `Trajectories` (n/a), `TargetEffect`                                            | same                                            | Optional `BeamEffect`; hit status on success                                 |
| Beam (alt.) | `Projectile` with `Trajectories` = `Projectile_InvisibleHelper` | n/a                                                                | same                                            | Hit status on success                                                        |
| Remote      | `Target`                                       | `TargetEffect`                                                                     | same                                            | Hit status on success                                                        |
| Cone        | `Zone`, `Shape "Cone"`                         | `CastEffect` (it contains the cone VFX), `TargetEffect`                            | `PrepareEffect` + a **hand-only** `CastEffect` from another spell | Hit status per target                                          |
| Line        | `Zone`, `Shape "Square"`                       | `CastEffect`, `BeamEffect`, `HitEffect`                                            | same                                            | Hit status per target                                                        |
| Sphere point | `Target` + `AreaRadius`                       | `PositionEffect`                                                                   | same                                            | Hit status per target; optional ring via a helper summoned on `GROUND:`      |
| Sphere self | `Shout` + `AreaRadius`                         | `CastEffect` (root/body area parts), `TargetEffect`                                | same                                            | Hit status per target; optional ring status on `SELF`                         |
| Aura pulse  | Same as Sphere self, with a self-cast gesture (section 8) | `CastEffect` area parts, `TargetEffect`                                 | same                                            | Hit status per target                                                        |
| Aura (persistent) | `Shout` + `AreaRadius` (preview only) + `TargetConditions "Self()"`, applying an aura status with `AuraRadius`/`AuraStatuses` | Aura status `StatusEffect` | same | Child status: save + damage + hit status on enter/tick |
| Square      | `Zone`, `Shape "Square"`, `Range` = `Base` (Thunderwave 5×5) | `CastEffect` (it contains the square), `TargetEffect`              | Prepare + hand-only `CastEffect`                | Hit status per target. A square at a chosen point isn't possible natively (section 9). |

- **Nothing in the spell data scales an effect to `AreaRadius`, `Range`, `Angle` or `Base`.** Effects are authored at a fixed size. The base game ships separate size variants instead, e.g. `VFX_UI_Circle_Range_02_2m/_4m/_5m/_6m/_7m` and `VFX_Projectiles_Fireball_4m_Impact_01`. The only things that do match the gameplay shape are the engine's targeting previews and **surfaces**. See [Scaling](#5-scaling).
- **Neutral (no-element) profile:** use the *Control* intent family, which Friends, Sleep and Hold Person share: `PrepareEffect` `Generic_Control_PrepareEffect`, `CastEffect` `Generic_Control_TargetSingle_CastEffect`, and hit flash `Generic_Control_TargetEffect` (status-safe). BG3 spell VFX are organised by **intent** (Damage/Control/Buff/Debuff/Utility) and element, **not by school**. See [section 10](#10-neutral-visual-profile).
- **The targeting preview is engine UI**, not part of any spell visual field. Blanking `CastEffect`/`TargetEffect`/`PositionEffect`/`HitEffect`/`BeamEffect` doesn't affect preview, target selection, rolls, damage or tooltips (**High**).

---

## 1. Projectile spells without a visible projectile

### Invisible projectile template exists: `Projectile_InvisibleHelper`

`Gustav/Public/Gustav/RootTemplates/_merged.lsf.lsx`, MapKey **`f346b284-854e-4dd9-b87c-3938f5178265`**, `Name "Projectile_InvisibleHelper"`, `Type "projectile"`.

| Attribute                                                                      | Value                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `VisualTemplate`, `PhysicsTemplate`, `ImpactFX`, `ParentTemplateId`            | empty                                                        |
| `TrailFX`, `BeamFX`, `GroundImpactFX`, `PreviewPathImpactFX`, `PreviewPathMaterial` | absent                                                  |
| `InitialSpeed`                                                                 | `30` (no `Speed`)                                             |
| `CastBone`                                                                     | `Cast_FX`                                                    |

For comparison, Scorching Ray's trajectory (`76dc68a0-…`, Shared) has `Speed 200`, `InitialSpeed 200`, a `BeamFX`, `ImpactFX`, `GroundImpactFX`, and `PreviewPathImpactFX VFX_UI_DestinationBeam_Projectile_01` + `PreviewPathMaterial 312a1494-…`.

Base-game spells that use it as their only trajectory, including player-facing ones with rolls:

| Spell                                                  | File                                                       | Notes                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `Projectile_SpikeTrap_Trap`                            | `Shared/.../Spell_Projectile.txt`                          | `TargetRadius 18`, `AreaRadius 2`, `ExplodeRadius 2`, Dex save, damage, tooltips      |
| `Projectile_WaterSplash`                               | `Shared/.../Spell_Projectile.txt`                          | `AreaRadius 2`, `ExplodeRadius 2`, `ApplyStatus(WET)`                                |
| `Projectile_ArrowOfFire_Burning`                       | `Shared/.../Spell_Projectile.txt`                          | `using Projectile_ArrowOfFire`, blanks `PrepareEffect`/`CastEffect`                   |
| `Projectile_CRE_GithyankiInquisitor_Mindsteal_Tempest` | `Gustav/Public/GustavDev/.../Spell_Projectile.txt`         | Int save, `ExplodeRadius 40`                                                         |
| `Projectile_Wraith_Douse_Technical`                    | `Shared/Public/SharedDev/.../Spell_Projectile.txt`         | `ExplodeRadius 8`                                                                    |
| `ProjectileStrike_END_BrainBattle_NautiloidStrike`     | `Gustav/Public/GustavDev/.../Spell_ProjectileStrike.txt`   | ProjectileStrike variant                                                             |

Other parentless projectile templates with no trail, beam or impact: `VFX_Projectile_Spell_GlyphOfWarding_01` (`67561504-3131-468a-ba38-c052a008d0ed`, used by `Projectile_GlyphOfWarding_Acid_Trap`, which carries its visuals in `CastEffect` + `HitEffect`) and `VFX_Projectile_Spell_Flight_01` (`972b8892-…`). Both do have `PreviewPathImpactFX`.

**Don't leave `Trajectories` blank.** No base spell outside thrown items does (`Projectile_ALCH_Solution_Grenade_Web` blanks it, but grenades fly as the item). `Shared/Public/Shared/ProjectileDefaults/ProjectileDefaults.lsx` points both default types at `6c2f2e14-…` `VFX_Projectile_Force_Preview_01`, whose `TrailFX` is `VFX_Projectiles_Arrow_Normal_01`. A blank trajectory may therefore fall back to a visible **arrow** (**Unverified**).

### Does a ranged spell attack need `SpellType "Projectile"`? No

`Target_ChillTouch` (Bone Chill, `Shared/.../Spell_Target.txt`) is a `Target` spell with `TargetRadius "18"`, `SpellRoll "Attack(AttackType.RangedSpellAttack)"`, `TooltipAttackSave "RangedSpellAttack"` and `HasHighGroundRangeExtension`. It has no trajectory, and its visuals are hand `CastEffect` `d97c5b65-…` (`ChillTouch_CastEffect`, R_HandFX only) plus `TargetEffect` `ef274710-…` (body FX on the target). **High**.

### Trade-offs

| Aspect                 | `Target` + RangedSpellAttack                                                                                                     | `Projectile` + `Projectile_InvisibleHelper`                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Targeting preview      | Target highlight + hit chance. No path line.                                                                                     | Default path preview. `VFX.lsx` maps `VFX_Projectile_Default_Preview_Path` → `VFX_UI_ProjectileTrajectory_01` (template sets no preview, **Medium**) |
| Obstruction            | Needs line of sight (the `IgnoreVisionBlock` flag exists to waive it). Intervening creatures/objects don't intercept it. **High** | Uses the projectile path, so blocked shots show the "trajectory blocked" icon (`VFX_Trajectory_Blocked` → `VFX_UI_Icon_Blocked_01`), like Fire Bolt. **High** |
| Timing                 | Resolves at the `Cast` text key. Instant.                                                                                        | Travels at `InitialSpeed 30`, about 0.6 s over 18 m. A copy of the template with `Speed`/`InitialSpeed 200` would make it near-instant.         |
| `GROUND:` functors     | Clicked point                                                                                                                    | Impact point                                                                                                                                    |
| Data churn             | Needs no root template                                                                                                           | Reuses a Gustav template; a faster copy needs a new root template                                                                               |

Recommendation: use **`Target`** for Beam. It matches Bone Chill exactly, has no travel time and doesn't depend on a template. Only use Projectile if you want shots that can be physically blocked.

---

## 2. Zone (cone/line) spells without zone VFX

### Where the zone visual lives

Resolving the MEIs shows the cone/line visual is bundled **inside `CastEffect`** together with the hand flourish. Blanking `CastEffect` therefore removes the hand glow too, so supply a hand-only replacement (section 6).

| Spell (file)                                 | Field          | MEI name → effects                                                                                                                                                                                                                                   |
| -------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Zone_BurningHands` (`Shared/.../Spell_Zone.txt`) | `CastEffect 5438d3f5-…` | `BurningHands_CastEffect`: `…Fire_ZoneCone_CastFX_Textkey_01` @R_HandFX, **`…Fire_ZoneCone_CastFX_Textkey_02` @Dummy_CastFX, detached (the cone)**, `…ZoneCone_PostProcess_Textkey_01`, `…ZoneCone_HandFX_01/02` (both hands) |
|                                              | `TargetEffect a4786ee9-…` | `BurningHands_TargetEffect`: `…Fire_Zone_Impact_BodyFX_01` (detached) + `…Fire_BodyFX_Overlay_01`, per creature hit                                                                                                                  |
| `Zone_ConeOfCold` (`SharedDev/.../Spell_Zone.txt`) | `CastEffect 043b39c7-…` | `ConeOfCold_CastEffect`: eye/hand overlays + `…Cold_ProjectileBeam_CastFX_Textkey_01` + **`…Cold_Zone_ConeOfCold_CastFX_TextKey_01`**                                                                                         |
|                                              | `TargetEffect 7d30207d-…` | `Generic_Cold_Zone_TargetEffect` (impact + overlay + `VFX_Sound_Spell_Impact_GenericCold_01`)                                                                                                                                       |
| `Zone_LightningBolt` (`SharedDev/.../Spell_Zone.txt`) | `CastEffect a6aab94c-…` | `LightningBolt_CastEffect`: hand + root + CastFX                                                                                                                                                                           |
|                                              | `BeamEffect 6a1dbffa-…` | `LightningBolt_BeamEffect`: **`…Lightning_Zone_LightningBolt_CastFX_Textkey_01`, r≈12, detached (the bolt)**                                                                                                                          |
|                                              | `HitEffect f2ca2970-…` | `LightningBolt_HitEffect`: per-target impact + overlay + `VFX_Sound_Spell_Impact_LightningBolt_01`                                                                                                                                         |

### What controls the shape and preview

| Field                       | Role                                                                                                                                                     | Visual baked in?                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Shape` (`Cone`/`Square`)   | Zone geometry                                                                                                                                            | No                                                                                                                                     |
| `Range`                     | Length (m)                                                                                                                                               | No                                                                                                                                     |
| `Angle`                     | Cone angle                                                                                                                                               | No                                                                                                                                     |
| `Base`                      | Line width (`Zone_LightningBolt` `Base "2"`)                                                                                                             | No                                                                                                                                     |
| `FrontOffset`               | Shifts the origin (`-2` on Burning Hands and Lightning Bolt)                                                                                             | No                                                                                                                                     |
| `SurfaceType "Sentinel"` + `SurfaceGrowStep`/`SurfaceGrowInterval`/`SurfaceLifetime "0"` | Present on every damage zone; the zone spreads as a technical "Sentinel" surface | No. But a real surface type paints the shape (see below).                                                     |
| `PreviewCursor`             | **Mouse cursor icon only.** `ValueLists.txt` `CursorMode`: `Cast`, `Bow`, `Melee`, `Wand`, …                                                             | No                                                                                                                                     |
| `PreviewEffect`             | Used only by Rush spells (`Shared/.../Spell_Rush.txt`, `1615a7f7-…`)                                                                                     | Irrelevant to Zone                                                                                                                     |

Source: `Shared/Public/Shared/Stats/Generated/Structure/Modifiers.txt` (SpellData) and `Base/ValueLists.txt`.

The ground preview is engine-drawn from these numbers, so a Zone with blank visual fields still previews its shape and picks targets. **High**: the visual fields are cosmetic. The base game rarely does this (parentless zones without a `CastEffect` are only the trap/script zones `Zone_UND_KethericCity_Trap_FireWave` and `Zone_TWN_MasonsGuild_*`), so give it a quick in-game test.

### Shape-exact ground paint: `SurfaceType`

A Zone with a real surface type paints that surface over its exact shape. Example: `Zone_Mephit_FireBreath` (`Shared/.../Spell_Zone.txt`) has `SurfaceType "Fire"` and `SurfaceLifetime "3"`. Other zones use `WaterFrozen`, `Mud`, `Grease`, `Hellfire`, `Vines` and `BladeBarrier`. This is the **only data-side visual that exactly matches a cone/line of any size** (**High** that it paints the shape). The downside is gameplay: surfaces replace whatever surface was already on the ground and carry their own effects. `SurfaceAsh` (Shared RootTemplates surface, `DefaultLifeTime 600`, no surface statuses, decal `cb225fd0-…`) looks like the most cosmetic option. Whether it has no gameplay effect, and how it interacts with existing surfaces, is **Unverified**.

---

## 3. Sphere/AoE without explosion VFX

| Option                                        | Preview                                                                                       | Where the burst visual lives                                                                                                                                                 | Blank                                     | Verdict                                                                        |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| **`Target` + `AreaRadius`** (Shatter)         | Radius ring at the cursor (`VFX.lsx`: `VFX_AoE` → `VFX_UI_Circle_Range_01`, engine-scaled), **High** | `PositionEffect`. `Shatter_PositionEffect 326e77b8-…` = four `…Thunder_TargetAoE_Impact_*` entries with no bone, i.e. at the point. `Shatter_CastEffect ee3c85ae-…` is **hand only** | `PositionEffect`                          | **Recommended** for a targeted sphere: cleanest split, instant                  |
| `Projectile` + `AreaRadius` + `ExplodeRadius` (Fireball) | Arc + radius ring                                                                  | Trajectory `ImpactFX` (`VFX_Projectiles_Fireball_4m_Impact_01`) + `TrailFX`. `HitEffect` (`41de42e1-…` `Fireball_HitEffect`) is **per creature** (`Dummy_BodyFX`), not the explosion | Use `Projectile_InvisibleHelper`; blank or replace `HitEffect` | Works (Spike Trap precedent), but adds travel time for no benefit             |
| **`Shout` + `AreaRadius`** (Arms of Hadar)    | Ring around the caster                                                                        | `CastEffect`. `ArmsOfHadar_CastEffect 104d98d3-…` mixes the hand (`…ArmsofHadar_R_HandFX_01`) with **root/body area FX** (`…Necrotic_ShoutAoE_Root_Textkey_01` r≈5, detached, etc.). `TargetEffect 63def50f-…` is per target | `CastEffect` → replace with hand-only; `TargetEffect` | **Recommended** for a self-centred sphere                                     |

`HitEffect` on AoE spells plays per creature hit, not at the centre. Evidence: Fireball (`Fireball_HitEffect`, BodyFX), Lightning Bolt (`LightningBolt_HitEffect`), and Glyph of Warding Acid, which uses `HitEffect 81b6ad2d-…` = `Generic_Acid_HitEffect`. **High**.

---

## 4. Placing effects on entities and the ground

MEI entries bind to a bone (`TargetBone`, e.g. `Dummy_BodyFX`, `Dummy_Root`, `Dummy_R_HandFX`, `Dummy_CastFX`, `Dummy_HeadFX`) or to nothing (position). `DetachTarget True` ("detached") makes the effect stay where it spawned instead of following the entity. Every base MEI binds source→`SourceEntity` and target→`TargetEntity`. `Pivot` is `Target` in 12,148 entries and `Source` in 117.

### Spell fields

| Field                     | Fires                                                                           | Attaches to                                                  | Lifetime                         | Notes                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `PrepareEffect`           | While aiming (prepare loop)                                                     | Caster bones                                                 | Loops until cast/cancel           | `Generic_<Element>_PrepareEffect` exist (section 7)                                                                                        |
| `CastEffect`              | At cast (text keys in the cast animation)                                       | Caster bones, or detached at the caster/`Dummy_CastFX`        | One-shot                         | Often also holds the area visual (cones, Arms of Hadar)                                                                                    |
| `TargetEffect`            | Per target (`Target`, `Zone`, `Shout` spells)                                   | Each target's bones                                          | One-shot                         | Plays on every selected target. Whether it also plays on a miss/save is **Unverified**, so put hit-only visuals on a `SpellSuccess` status. |
| `HitEffect`               | Per creature hit by Zone/Projectile AoE                                         | Target bones                                                 | One-shot                         | `Generic_<Element>_HitEffect` exist                                                                                                        |
| `PositionEffect`          | At the cast point (`Target` spells with `AreaRadius`)                           | Position                                                     | One-shot                         | Fixed size                                                                                                                                 |
| `BeamEffect`              | Caster → target(s) at cast                                                      | Both ends                                                    | One-shot                         | `Target_Harm` uses it on a Target spell (`44a01293-…`), and `Zone_LightningBolt` for the line. Distance-scaled (see Scaling).               |
| `DisappearEffect`         | Teleport spells                                                                 | Caster                                                       | One-shot                         | Teleport-only (`Spell_Teleportation.txt`); not useful here                                                                                 |
| `TargetGroundEffect`, `TargetHitEffect`, `ImpactEffect`, `SpellEffect`, `SelectedPositionEffect`, `SelectedCharacterEffect`, `StormEffect`, `SpawnEffect`, `WallStartEffect`, `WallEndEffect` | n/a | n/a | n/a | In `Modifiers.txt`, but effectively unused: 0–4 occurrences each, mostly blanked. Don't rely on them. |

### Status fields (`Modifiers.txt` StatusData)

| Field                          | Fires                                        | Lifetime                       | Base usage (Shared+Gustav+GustavX `Status_*.txt`)        | Notes                                                                                                         |
| ------------------------------ | -------------------------------------------- | ------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `StatusEffect`                 | While the status is active                   | Persistent; **one-shot when duration 0** | 1,166                                           | See the duration-0 precedent below                                                                             |
| `ApplyEffect`                  | On application                               | One-shot                       | 265                                                      | e.g. `SILENCED_AURA`                                                                                          |
| `EndEffect`                    | On removal                                   | One-shot                       | 18 (Honour statuses)                                     |                                                                                                               |
| `StatusEffectOnTurn`           | Each turn tick                               | One-shot per turn              | 33                                                       |                                                                                                               |
| `BeamEffect`                   | Beam status source → bearer                  | While active / one-shot at duration 0 | 27                                                | `BEE_ATTACK_VFX`, `WITCH_BOLT`                                                                                |
| `StatusEffectOverride`         | Replaces item/weapon status effect           | n/a                            | 7 (`DIPPED_*`, `WILD_MAGIC_ENCHANT`, …)                  | Weapon-coating niche                                                                                          |
| `MeshEffect`                   | Mesh-sampled particles                       | Persistent                     | 1 (`CREATURE_SPORE_SERVANT`, opaque encoded string)      | Not practical                                                                                                 |

**Duration-0 one-shot visual: base-game precedent (High).** These are `EFFECT` statuses that exist only to show a visual:

- `INTERRUPT_SMITE_DIVINE_VFX` (`Shared/.../Status_EFFECT.txt`; `using "_PASSIVES"`, which sets `DisableOverhead;DisableCombatlog;DisablePortraitIndicator`) has `StatusEffect 5e94d23c-…` (`INTERRUPT_SMITE_DIVINE_StatusEffect`: `…Paladin_Target_DivineSmite_Impact_*` @Dummy_Root/BodyFX). The Divine Smite interrupt applies it with **`ApplyStatus(INTERRUPT_SMITE_DIVINE_VFX,100,0)`**. This is the smite flash everyone sees in game.
- `BEE_ATTACK_VFX` (`GustavX/.../Status_EFFECT.txt`) has `StatusEffect` + `BeamEffect`, applied with `ApplyStatus(OBSERVER_TARGET,BEE_ATTACK_VFX,100,0)`. Also `MOTH_ATTACK_VFX` and `JELLYFISH_ATTACK_VFX`, plus `*_MISS_VFX` variants for misses.
- `DIVINESTRIKE_MELEE_VFX` and `TOUCHOFDEATH_VFX` (GustavX) use duration 1.

This settles the previous doc's open question. Put visuals on a **separate `EFFECT` status** applied with duration 0, not on the `BOOST` `SPELLCRAFTER_SPELL_HIT`.

**Text-key gotcha (Medium).** Spell-side MEIs (`*_TargetEffect`, `*_PositionEffect`, `*_CastEffect`) usually gate entries on `StartTextKey "Cast"` (e.g. `DissonantWhispers_TargetEffect`, `Generic_Fire_Zone_TargetEffect`, `Shatter_PositionEffect`). Status MEIs almost never do: only 6 of the first 300 `*_StatusEffect` MEIs have one. `Generic_<Element>_HitEffect` and `<Element>_CriticalHitFX` have **no** text keys. A text-keyed MEI used as a `StatusEffect` may never fire, so use status MEIs, `HitEffect` MEIs or `CriticalHitFX` MEIs there.

### Functors that put something at a position

There is **no show-effect/play-effect functor**. Functor counts across Shared/Gustav/GustavX stats: `Summon` 361, `CreateSurface` 188, `SurfaceChange` 140, `CreateExplosion` 92, `SpawnExtraProjectiles` 88, `Spawn` 74. `CreateZone`, `FireProjectile`, `CreateWall` and `CreateConeSurface` have **zero** uses in the data.

| Mechanism                                                                  | Base example                                                                                                                                                                                                         | Attaches to                                | Lifetime                         | Notes                                                                                                                                                                                                      |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GROUND:Summon(<helper item>, <turns>, <AI helper>, , <stackId>, <STATUS…>)` | `Target_CloudOfDaggers`: `GROUND:Summon(0ba4af65-…, 10,,,,CLOUD_OF_DAGGERS_AURA)`. Silence: `GROUND:Summon(edca6656-…, 100,Projectile_AiHelper_Silence,,,SILENCED_AURA)`. MAG explosive jump: `GROUND:Summon(49cb4cda-…, 1,,,InvisibleHelperStack,MAG_EXPLOSIVE_JUMP_TARGET_DUMMY_TECHNICAL)` | An invisible item at the point; the status's `StatusEffect`/`ApplyEffect` play on it | Turns given; status persistent or one-shot | **Main tool for a ground marker.** Helpers: `Helper_Invisible_Summon` `49cb4cda-ec8c-47d2-bb51-fef980da6a70` (parent `BASE_HELP_Item` `06f96d65-…`, which carries the `INVISIBLE_HELPER` tag `f9650813-…`, plus `CanShootThrough`, `CanClickThrough` and `WalkThrough`). `Helper_Spell_*` items (Silence `edca6656-…`, Cloud of Daggers `0ba4af65-…`, Whirlwind, Sleet Storm, Hunger of Hadar, Insect Plague, Magic Circle). Damage zones exclude them via `not Tagged('INVISIBLE_HELPER')`. |
| `GROUND:Spawn(<template>, <AI helper>, <STATUS>, …)`                       | `GROUND:Spawn(29d32b36-…,,EXPLOSIVE_MINE_ORTHON,,,,true)`                                                                                                                                                            | Spawned entity                             | Until removed                    | No built-in lifetime; prefer `Summon` with a duration                                                                                                                                                      |
| `CreateExplosion(<Projectile spell>)`                                      | `CreateExplosion(Projectile_ArrowOfFire_Burning)` (uses `Projectile_InvisibleHelper`)                                                                                                                                | At the current target/position              | One-shot                         | Runs a projectile spell's explosion in place: its `ExplodeRadius`, functors and `HitEffect`/`ImpactFX`. Handy for a second AoE layer.                                                                     |
| `GROUND:CreateSurface(radius, turns, type)`                                | `Projectile_IceKnife`: `GROUND:CreateSurface(2,2,WaterFrozen)`                                                                                                                                                       | Ground, **radius-exact**                   | Turns                            | Gameplay surface (see Scaling)                                                                                                                                                                             |
| Zone `SurfaceType`                                                         | `Zone_Mephit_FireBreath`                                                                                                                                                                                             | Ground, **shape-exact**                    | `SurfaceLifetime`                | Same caveat                                                                                                                                                                                                |
| Status `AuraRadius`                                                        | `CLOUD_OF_DAGGERS_AURA` `AuraRadius 2` + `StatusEffect 993d17c3-…`                                                                                                                                                   | Bearer                                     | Persistent                       | The aura is gameplay; its visual is still fixed-size                                                                                                                                                       |
| `ProjectileStrike` + `Distribution` (`Random`/`Normal`/`Edge`/`EdgeCenter`) + `StrikeCount` | `ProjectileStrike_END_HighHallInterior_NautiloidStrike` (`EdgeCenter`, `AreaRadius 5`)                                                                                                                | N impact points spread over/around `AreaRadius` | One-shot                   | A possible tiling route (section 5). **Unverified** as a decoration layer.                                                                                                                                  |

---

## 5. Scaling

Short answer: **No spell field scales an effect, and MEIs have no numeric scale field.** What does exist:

| Route                                 | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Status                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MEI attributes                        | All 3,839 base MEIs use only `UseScaleOverride`, `KeepScale` and `KeepRotation` (bools) plus `UseDistance`/`MinDistance`/`MaxDistance`. There is no scale value. `UseScaleOverride True` appears in only 5 MEIs (`VowOfEmnity_TargetEffect`, `AbjureEnemy_TargetEffect`, `ArrowOfWraithsEmbrace_TargetEffect`, `Pseudopod_Ooze_Gray_TargetEffect`, `MAG_HARPERS_SINGING_SWORD_BANE_StatusEffect`). The repo's MEI `DoombubblesTweaks/Public/DoombubblesTweaks/MultiEffectInfos/f39a062b-….lsf.lsx` (`DestructiveWave_Thunder_CastEffect`) has the same shape: `KeepScale True`, `UseScaleOverride False`. | **Doesn't scale** (High)                                                                                                                                       |
| Size-specific variants                | `VFX_UI_Circle_Range_02_2m/_4m/_5m/_6m/_7m` (`Shared/.../Effects/[PAK]_UI` bank) used by `AI_HELPER_AVOIDAREA_RADIUS2/4/5/6/7` (`Shared/.../Status_BOOST.txt`; `AuraRadius` N + `StatusEffect` = ring of matching size). Fireball's `VFX_Projectiles_Fireball_4m_Impact_01`.                                                                                                                                                                                                                                                    | **This is how Larian does it** (High). One effect per size.                                                                                                    |
| Custom `.lsfx` with edited parameters | The converted repo lsfx `DoombubblesTweaks/Public/DoombubblesTweaks/Assets/Effects/Effects_Banks/VFX_Spells_Cast_Cleric_Shout_DestructiveWave_Thunder_TextKey_01.lsfx` exposes editable properties per component: `Uniform Scale` (39), `Scale` (75), `Radius` (49), `Dimensions` (21), `Axis Scale`, `Scale By Effect Distance.*`, `Length`, `Height`. The repo already ships this pattern: a copied lsfx + an `EffectBank` entry in `Assets/Effects/Effects/_merged.lsf.lsx` (`ID b45e4657-…`) + a MEI pointing at it (commit `6393d61`). The MEI isn't currently referenced by any spell.             | **Feasible** (Medium). Author one variant per supported radius. Convert with `Divine.exe` (lsfx is LSF), edit, convert back.                                    |
| Beam distance                         | MEI `UseDistance`/`MinDistance`/`MaxDistance`, and lsfx `Scale By Effect Distance.*`, stretch beams between source and target                                                                                                                                                                                                                                                                                                                                                                                         | Scales with **distance**, not radius. Useful for Beam/Line. Whether Lightning Bolt's line stretches to a shorter `Range` is still **Unverified**.             |
| Entity scale                          | Item root templates support `Scale` (e.g. `QUEST_UND_LeomundSecretChest 0.1`, `DOOR_…_RemoveScalingWhenDestubbing 1.5`). MEIs default to `KeepScale True`. The `ScaleMultiplier(x)` boost exists (`ENLARGE`/`REDUCE`-style statuses in `Shared/.../Status_BOOST.txt`).                                                                                                                                                                                                                     | **Unverified**. A per-radius helper template (or a `ScaleMultiplier` status on the helper) *might* scale the effects attached to it.                           |
| Surfaces                              | `CreateSurface(radius,…)` and Zone `SurfaceType` match gameplay size exactly                                                                                                                                                                                                                                                                                                                                                                                                                                           | **Scales** (High), but surfaces have gameplay consequences. `Ash` may be cosmetic (Unverified).                                                               |
| Tiling                                | Functors can't offset positions: `GROUND:` is only the cast/impact point, and `TARGET:`/`SELF` are entities. Per-target statuses tile the area by the creatures in it. `ProjectileStrike` `Distribution "Edge"/"EdgeCenter"` with N `StrikeCount` could scatter small impacts around a radius.                                                                                                                                                                                                                                    | Per-target: **works** (High). ProjectileStrike ring: **Unverified**, and needs a second spell (e.g. via `UseSpell`/`CreateExplosion` chaining, also Unverified). |

Practical conclusion: don't fight the fixed size. Show the area with **per-target hits** plus, optionally, a **ring at the centre picked from a small set of sizes** (copy the `AI_HELPER_AVOIDAREA_RADIUS*` pattern onto a summoned helper, or author lsfx variants). Use surfaces only if the gameplay side effect is acceptable.

---

## 6. Recommended minimal setup per delivery

Common pattern for all deliveries:

- Keep `SpellAnimation` (from the previous doc), `PrepareEffect` = `Generic_<Element>_PrepareEffect`, and the sounds.
- `CastEffect` = a **hand-only** MEI (table in section 7).
- **Hit visual:** one `EFFECT` status per element, `SPELLCRAFTER_HIT_VFX_<ELEMENT>`, modelled on `INTERRUPT_SMITE_DIVINE_VFX`. Give it `StatusEffect` = `<Element>_CriticalHitFX` (small, silent) or `Generic_<Element>_HitEffect` (bigger, with impact sound), and apply it as `ApplyStatus(SPELLCRAFTER_HIT_VFX_<ELEMENT>,100,0)` next to `SPELLCRAFTER_SPELL_HIT` in `SpellSuccess`. The element passives that react to `SPELLCRAFTER_SPELL_HIT` could apply it instead, which keeps it out of every delivery's data. For the save-for-half `SpellFail`, either apply the same status or skip it so saves read differently.
- Blank the spell's `TargetEffect`/`HitEffect`/`PositionEffect` so hit visuals don't play twice and the hit/miss difference stays readable.
- Generated from `Spellcrafter.yaml` per element, this adds one status per element plus a yaml field for its MEI. That's far below the ~4,000-character line limit.

```text
new entry "SPELLCRAFTER_HIT_VFX_FIRE"
type "StatusData"
data "StatusType" "EFFECT"
data "DisplayName" ""
data "StatusPropertyFlags" "DisableOverhead;DisableCombatlog;DisablePortraitIndicator"
data "StatusEffect" "23ebafcb-e11c-4f9a-a4b2-e10396ea11cc"
```

| Delivery         | SpellType / shape                                                                                                         | Blank                                                     | Caster                                                            | Target / ground                                                                                                                                                                                | Gotchas                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Touch**        | `Target`, `TargetRadius "1.5"`, `IsMelee`, `Attack(AttackType.MeleeSpellAttack)`                                          | `TargetEffect`                                            | Prepare + hand `CastEffect`                                       | Hit status                                                                                                                                                                                     | The touch gesture already carries the read; a miss shows nothing on the target, which is fine                                                                                   |
| **Beam**         | `Target`, `TargetRadius "18"`, `Attack(AttackType.RangedSpellAttack)` (Bone Chill)                                        | `TargetEffect`; no `Trajectories`                          | Prepare + hand `CastEffect`                                       | Hit status. Optional caster→target line via spell `BeamEffect` (one-shot, plays hit or miss), or a duration-0 status `BeamEffect` (`BEE_ATTACK_VFX` pattern; hit-only if applied in `SpellSuccess`) | Different obstruction rules than Projectile (section 1). The current `Projectile_SpellcrafterBeam` sub-spells would drop `Trajectories`/`ProjectileCount` and switch `SpellType`. |
| **Remote**       | `Target` (unchanged)                                                                                                      | `TargetEffect`                                            | Prepare + hand `CastEffect`                                       | Hit status                                                                                                                                                                                     | Visually almost the same as Beam without a beam; differentiate with a ground mark via a `Dummy_Root` detached entry, or a head/body entry                                       |
| **Cone**         | `Zone`, `Shape "Cone"`, `Range`, `Angle`, `FrontOffset`, `SurfaceType "Sentinel"`, `SurfaceLifetime "0"`, `SurfaceGrowStep "5"`, `SurfaceGrowInterval "10"` | **`CastEffect` (contains the cone)**, `TargetEffect` | Prepare + **hand-only** `CastEffect` from another spell          | Hit status per target. Optional shape-exact `SurfaceType` (gameplay surface)                                                                                                                   | Use `TargetConditions … and not Tagged('INVISIBLE_HELPER')` like the base zones                                                                                                  |
| **Line**         | `Zone`, `Shape "Square"`, `Range`, `Base`, `FrontOffset` + the Sentinel fields                                            | `CastEffect`, `BeamEffect`, `HitEffect`                   | Prepare + hand-only `CastEffect`                                  | Hit status per target                                                                                                                                                                          | Optionally keep a `BeamEffect` as the line. It's distance-driven but authored for 30 m (Unverified at other lengths).                                                            |
| **Sphere point** | `Target`, `TargetRadius`, `AreaRadius` (Shatter)                                                                          | `PositionEffect`                                          | Prepare + hand-only `CastEffect` (`Shatter_CastEffect` is already hand-only) | Hit status per target. Optional centre ring: `GROUND:Summon(49cb4cda-ec8c-47d2-bb51-fef980da6a70,1,,,,SPELLCRAFTER_RING_<R>)` with a ring `StatusEffect` sized for R | The helper may show for a turn. Choose `AreaRadius` values that match the ring sizes you have. `CanAreaDamageEvade` if you want Evasion.                                        |
| **Sphere self**  | `Shout`, `AreaRadius`, `TargetConditions "not Self() …"`                                                                  | `CastEffect` (root/body area parts), `TargetEffect`       | Prepare + hand-only `CastEffect`                                  | Hit status per target. Optional ring: duration-0 `EFFECT` status on `SELF` with a `Dummy_Root` detached ring                                                                                   | A ring status on the caster is fixed-size, like everything else                                                                                                                 |
| **Aura pulse**   | `Shout`, `AreaRadius`, `SpellRoll` save, `TargetConditions "not Self() …"`; Arms of Hadar gesture (section 8)             | `CastEffect` root/body parts, `TargetEffect`              | Prepare + hand-only `CastEffect`                                  | Hit status per target                                                                                                                                                                          | The same as Sphere self, with a self-cast gesture                                                                                                                               |
| **Aura (persistent)** | `Shout`, `AreaRadius` = the aura's `AuraRadius` (preview only), `TargetConditions "Self()"`, `SpellProperties "ApplyStatus(SPELLCRAFTER_AURA_<E>,100,10)"` | Aura status `StatusEffect`/`SoundLoop` | Prepare + Buff-family self gesture; optional small hand `CastEffect` | Child status (`AuraStatuses`) rolls on apply and on tick, deals damage and applies `SPELLCRAFTER_SPELL_HIT` + the hit VFX status | Needs a once-per-turn guard status (as `SPIRIT_GUARDIANS_DAMAGE_RECEIVED` does). Neither the aura nor its preview shows a ring while the aura is up. |
| **Square**       | `Zone`, `Shape "Square"`, `Range "5"`, `Base "5"`, no `FrontOffset`, Sentinel fields (Thunderwave)                        | `CastEffect` (`Thunderwave_CastEffect` contains the square), `TargetEffect` | Prepare + hand-only thunder `CastEffect` (`Shatter_CastEffect`) | Hit status per target                                                                                                                                                                          | It always starts at the caster. A square at a chosen point isn't possible (section 9).                                                                                          |

---

## 7. Reusable effects

All are MEI GUIDs that can go in the spell's `*Effect` fields or a status's `StatusEffect`. "Text keys" means the MEI waits on an animation text key (bad for statuses). Names and contents come from the conversions described at the top. Appearance claims are limited to what the effect names show unless marked.

### Per-element hit flashes (target body)

| Element   | `<Element>_CriticalHitFX` (single `VFX_Combat_<E>_Damage_Critical_01`, 2 s, @Dummy_BodyFX, no text keys, no sound) | `Generic_<Element>_HitEffect` (generic impact, detached + body overlay + impact sound, no text keys) |
| --------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Acid      | `7d815feb-075b-4c56-a9bb-a55c24a3e0c8`                                                                       | `81b6ad2d-3c22-4e2d-8f3d-036b50f87ee9` (sound is `…GenericFire_01`)                               |
| Cold      | `fbf84ffe-13e0-4cdc-90f3-eed60846148d`                                                                       | `f6672806-9b2f-401b-aed9-fe1aa0e2b27a`                                                            |
| Fire      | `23ebafcb-e11c-4f9a-a4b2-e10396ea11cc`                                                                       | `0da464b2-eb00-44b6-8371-45964cac8bfa`                                                            |
| Lightning | `1ba77ac8-14d4-4ffd-a566-4bf1ad096a80`                                                                       | `fb0e0061-e277-43e0-ac8e-4e216130210e` (silent variant: `Generic_Lightning_NoSound_TargetEffect` `78392bca-…`, which is text-keyed) |
| Thunder   | `89dc7308-3fae-44e3-8333-d8307efec4a7`                                                                       | `62c93179-7074-43f1-9fb9-71851615c279`                                                            |
| Poison    | `168df269-f2d3-4cf7-8e79-113b146d9bb3`                                                                       | `d80a4409-016a-4b20-acff-75453a5fb103`                                                            |
| Necrotic  | `366b5ab6-8280-44fa-84b0-56ef89216d08`                                                                       | `878dfe31-5d87-4a20-b47f-97a8b5742c79` (10 s detached body FX, no sound)                          |
| Radiant   | `cad6a0a7-08e1-45eb-85bc-5ea35fa34683`                                                                       | `3f463e65-07d8-4ece-92fb-0a82cb1d8678`                                                            |
| Psychic   | `9ef115db-4a1d-4846-b286-3364cd5fdc28`                                                                       | none. Status-safe alternative: `PHANTASMAL_FORCE_StatusEffectOnTurn` `db534ff8-…` (psychic head FX) |
| Force     | `38e81436-b403-4c8b-abe3-616e5600016e`                                                                       | none. Eldritch Blast impacts as status MEIs: `PASSIVE_AGONIZING_BLAST_StatusEffect` `768bd17b-…`, `PASSIVE_REPELLING_BLAST_StatusEffect` `541e982b-…` |
| Generic   | `Default_CriticalHitFX` `54cee685-7ba1-4ab4-96b8-f5b2323027a3`                                               | n/a                                                                                               |

The CriticalHitFX MEIs are what the engine plays on critical hits of that damage type (by name; **Medium**). They'd look like a short elemental pop on the body.

### Hand flourish (`CastEffect`), hand-only

| Element   | MEI                                                                      | Contents                                                                       |
| --------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Acid      | `ChromaticOrb_Acid_CastEffect` `eb96a8c6-37b4-4a13-a622-034a1dcbee60`    | one `…Acid_ProjectileSingle_ChromaticOrb_R_HandFX_01` @R_HandFX                |
| Cold      | `ChromaticOrb_Cold_CastEffect` `31fdeb9c-f917-4fc5-a0ac-93993a17cab4`    | same pattern                                                                   |
| Fire      | `ChromaticOrb_Fire_CastEffect` `3911e604-b850-43da-baa6-816ca49aa823`    | same pattern                                                                   |
| Lightning | `ChromaticOrb_Lightning_CastEffect` `fa7b3b8f-3187-45c2-9895-f1ce4c432679` | same pattern                                                                 |
| Poison    | `ChromaticOrb_Poison_CastEffect` `ecd2a765-5888-42bc-bc88-7bb2303e82b7`  | same pattern                                                                   |
| Thunder   | `ChromaticOrb_Thunder_CastEffect` `2b284468-04a1-4730-a5c0-8ce54afbd937`, or `Shatter_CastEffect` `ee3c85ae-0078-4223-9345-c2594535d1f2` | single R_HandFX entry |
| Necrotic  | `ChillTouch_CastEffect` `d97c5b65-eccd-4b54-a665-64539e7924bf`           | two R_HandFX entries                                                           |
| Psychic   | `DissonantWhispers_CastEffect` `bd2fc245-5645-452f-a2cd-d158b751bbe4`    | two R_HandFX entries                                                           |
| Radiant   | `SacredFlame_CastEffect` `2f784038-2bea-49ba-b7c1-7b128b16b167`          | R_HandFX + a `Dummy_CastFX` burst                                              |
| Force     | `MagicMissile_CastEffect` `655f8b6b-f392-4c5d-8d74-d2a9df5f8f9d`         | hand + `Dummy_CastFX` (red force)                                              |

Prepare loops: `Generic_<Element>_PrepareEffect`. Acid `41193b01-…`, Cold `ee97e6e4-…`, Fire `c88e9cfa-…`, Lightning `77241e8c-…`, Necrotic `ec80b3cd-…`, Poison `61249cfa-…`, Psychic `752219e2-…`, Radiant `be75ea00-…`, Thunder `2af907e1-…`. There is no Force entry; `MagicMissile_PrepareEffect` `f9785481-…` is the closest.

### Ground markers / rings

| MEI                                                                     | Contents                                              | Use                                                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `AI_HELPER_AVOIDAREA_RADIUS2_StatusEffect` `bfbcada0-b698-438b-9b33-632b07d761fa` | `VFX_UI_Circle_Range_02_2m` (looping, no bone) | Radius-2 ring on a helper. Same family: R4 `69dba763-…`, R5 `08752210-…`, R6 `6ff8d191-…` (R7 `eca3c694-…` reuses the 6 m ring). These are UI-style range rings; the exact colour/look is **Unverified**. |
| `Generic_Control_TargetEffect` `7217d9c4-6a37-461e-856c-a936aefa313e`   | `…Intent_Control_TargetSingle_Impact_Root_Textkey_01` @Dummy_Root, detached, + body FX + `VFX_Status_Feared_Apply_01` | A ground mark at a target's feet. Despite the "Textkey" in the effect names, the MEI has **no `StartTextKey`**, so it's status-safe (section 10). |
| `Generic_Buff_TargetEffect` `32d71967-b080-4ac9-a1cf-c2829839bd90`      | `…Intent_Buff_TargetTouch_Impact_Root_01` @Dummy_Root | Small root burst (buff-coloured)                                                            |

---

## 8. Aura / Emanation

### How the base game builds the two kinds

| Kind                                      | Base example                                                                                                                                                                                                                                                                   | Mechanism                                                                                                                                                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One-shot pulse                            | `Shout_ArmsOfHadar` (`Shared/.../Spell_Shout.txt`): `AreaRadius "3"`, `SpellRoll "not SavingThrow(Ability.Strength, SourceSpellDC())"`, `SpellSuccess "DealDamage(2d6, Necrotic,Magical); ApplyStatus(ARMS_OF_HADAR,100,1)"`. `Shout_DestructiveWave` (SharedDev): `AreaRadius "9"` | `Shout` + `AreaRadius`. The roll and functors run once per creature in the radius at cast. This is the same as Sphere self (sections 3 and 6).                                                                                                                    |
| Persistent aura that moves with the caster | `Shout_SpiritGuardians_Radiant` (`Shared/.../Spell_Shout.txt`, `using Shout_SpiritGuardians`): `SpellProperties "ApplyStatus(SPIRIT_GUARDIANS_RADIANT_AURA,100,10)"`. The parent has `AreaRadius "3"`, `TargetConditions "Self()"` and `IsConcentration`. | The Shout only puts an **aura status on the caster**. The Shout's `AreaRadius` equals the status's `AuraRadius "3"`, so it serves purely as the targeting preview. The status's `AuraStatuses` apply a child status to everyone inside, and the aura moves with its bearer. **High** |
| Passive aura                              | `AURA_OF_PROTECTION` (`SharedDev/.../Status_BOOST.txt`): `AuraRadius "3"`, `AuraStatuses "IF(Ally() and not Tagged('INANIMATE')):ApplyStatus(AURA_OF_PROTECTION_BUFF)"`, no `StatusEffect`                                                                                     | A status granted by a passive. There's no cast, so there's nothing to preview.                                                                                                                                                                                    |
| Zone left in place                        | Cloud of Daggers, Silence, Sleet Storm: `GROUND:Summon(<Helper_Spell_*>, …, <AURA status>)`                                                                                                                                                                                  | The aura sits on a summoned helper, so it **doesn't** follow the caster. No base spell attaches a zone to the caster except through an aura status.                                                                                                              |
| Self buff ("Shield of Faith-ish")         | `Target_ShieldOfFaith` (Shared `Spell_Target.txt`, a Target spell); self-only Shouts such as `Shout_Blur` and `Shout_ArmorOfAgathys`                                                                                                                                          | `SpellProperties ApplyStatus(X)` on self. No area.                                                                                                                                                                                                                |

Aura status fields (`Modifiers.txt` StatusData): `AuraRadius`, `AuraStatuses`, `AuraFlags` (`ShouldCheckLOS`, `IgnoreCharacters`, `IgnoreItems`, `DangerousOnlyToEnemies`, `DangerousForPathfinding`, `AIIgnoreOnSelf`, `CanAffectInvisibleItems`), and `AuraFX`. **`AuraFX` has zero uses** in Shared/Gustav/GustavX, out of 200 statuses that have `AuraRadius`. So no base aura visual is tied to the radius.

### Per-target hits inside a persistent aura: the Spirit Guardians pattern

| Status (`Shared/.../Status_BOOST.txt`) | Key fields |
| --- | --- |
| `SPIRIT_GUARDIANS_RADIANT_AURA` (on caster) | `AuraRadius "3"`, `AuraStatuses "TARGET:IF(Enemy() and not (Dead() or HasStatus('KNOCKED_OUT'))):ApplyStatus(SPIRIT_GUARDIANS_RADIANT,100,-1)"`, `AuraFlags "ShouldCheckLOS"`, `StatusPropertyFlags "InitiateCombat;BringIntoCombat"`, `SoundLoop`, `StatusEffect 0ed23914-…`, `TooltipSave`/`TooltipDamage` |
| `SPIRIT_GUARDIANS_RADIANT` (on each enemy inside) | `OnApplyRoll "not SavingThrow(Ability.Wisdom, SourceSpellDC())"` → `OnApplySuccess`/`OnApplyFail` deal full/half damage. `OnTickRoll` → `OnTickSuccess`/`OnTickFail` likewise. `StatusPropertyFlags "TickingWithSource"`. `StatusEffect cbb2672a-…`, `StatusEffectOnTurn 04546e68-…` |
| `SPIRIT_GUARDIANS_DAMAGE_RECEIVED` | Duration-1 guard so enter + tick in the same turn only deal damage once (`IF(not HasStatus('SPIRIT_GUARDIANS_DAMAGE_RECEIVED') or StatusDurationLessThan(…, 0.1))`) |

So a saving throw inside an aura = `OnApplyRoll`/`OnTickRoll` on the child status, with `SourceSpellDC()` resolving against the aura's caster (**High**: base Spirit Guardians works this way). The child is applied with duration `-1`, so it lasts while the target is inside the aura and goes when they leave (**Medium**). When exactly the tick fires (with `TickingWithSource`, presumably on the source's turn) is **Unverified**. For Spellcrafter, put `DealDamage(…)` + `ApplyStatus(SPELLCRAFTER_SPELL_HIT,100,0)` + `ApplyStatus(SPELLCRAFTER_HIT_VFX_<E>,100,0)` in `OnApplySuccess`/`OnTickSuccess`, and the half damage in `*Fail`, mirroring the Spirit Guardians guard.

Whether element passives that react to `SPELLCRAFTER_SPELL_HIT` fire correctly when it's applied from a status functor (the source is the aura owner, but no spell is being cast) is **Unverified**. Check any `SpellcrafterSpellCheck()`-style condition that assumes a spell context.

### Baked visuals to blank

| Effect                                                                              | Field                                         | Contents                                                                                                                                        |
| ----------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `SpiritGuardians_Good_CastEffect` `3a86e372-…` (also `SpiritGuardians_CastEffect` `56ea5092-…`) | spell `CastEffect`                 | Cleric hand/eye overlays + Bless CastFX + **`…Intent_Buff_TargetAoE_BeaconOfHope_Impact_Textkey_01` @Dummy_Root, r=10** (area burst)            |
| `SpiritGuardians_PrepareEffect` `2534712b-…`                                        | `PrepareEffect`                               | Includes a `…Bless_Root_01` ground loop (r=6) + hands + prepare sound                                                                            |
| `SPIRIT_GUARDIANS_GOOD_StatusEffect` `0ed23914-…`                                   | aura `StatusEffect`                           | `VFX_Status_SpiritGuardians_Good_01` looping @Dummy_Root (the spirits). **Fixed size**, no radius link.                                          |
| `SPIRIT_GUARDIANS_GOOD_IMPACT_StatusEffect` `cbb2672a-…` / `…_TURN_IMPACT_…` `04546e68-…` | child `StatusEffect` / `StatusEffectOnTurn` | Chest-bone hit on each target (no text keys). These already act as status-safe per-target hit visuals.                                          |
| `ArmsOfHadar_CastEffect` `104d98d3-…`, `ArmsOfHadar_PrepareEffect` `80a4c9a2-…`     | pulse cast/prepare                            | The cast has root/body area FX (r≈5). The prepare has a `…ArmsOfHadar_GroundFX_Textkey_01` ground loop.                                         |
| `Generic_Buff_ShoutSelf_CastEffect` `1a4b0423-…` (`Shout_Blur`)                     | `CastEffect`                                  | Body + root + both hands, all bone-bound with no radius. A small self flourish; keep it or blank it.                                             |
| `Paladin_ShoutSelf_Buff_CastEffect02` `8265c6d6-…` (Aura of Vitality), `CrusadersMantle_CastEffect` `ab2f9793-…` | `CastEffect` | Paladin body/hand FX + a `…Paladin_Buff_Generic_Impact_Texkey_*` ground burst (r=7)                                                             |

### Preview and rings

- **Pulse:** the `Shout` `AreaRadius` draws the engine radius ring around the caster while aiming (`VFX_AoE` → `VFX_UI_Circle_Range_01`). **High**.
- **Persistent aura:** set the Shout's `AreaRadius` equal to `AuraRadius` purely for the preview, as Spirit Guardians does. Once the aura is up, base data shows no ring: `AuraFX` is unused and the aura `StatusEffect` is a fixed-size loop. Nothing scales with `AuraRadius` (**High**). For a visible boundary, put a size-matched ring in the aura status's own `StatusEffect`, e.g. the `AI_HELPER_AVOIDAREA_RADIUS*_StatusEffect` MEIs (2/4/5/6 m, section 7), which are status MEIs with no text keys (**Unverified** look).

### Clean self-cast gestures (`SpellAnimation`)

Animation slot names are from `Shared/Public/Shared/Animation/ShortNames.lsx`. Prepare families: Buff = `03496c4a-…` prepare, `a9682ef9-…` loop, `32fb4d91-…` cancel. Damage = `3ff87abf-…` / `d8925ce4-…` / `eadedcce-…` (see the previous doc). Groupings come from scanning every `IsSpell` Shout in Shared/Gustav/GustavX `Spell_Shout.txt`.

| Gesture (slot 2 / slot 3)                                          | Users                                                                                                     | Fit                                                                                                    | Full string                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SPL_Somatic_Aoe_Rise_01` `7abe77ed-…` / `cb171bda-…`, Damage prepare | `Shout_ArmsOfHadar`, `Shout_WitchBolt_Activate`                                                         | **Damaging pulse** (recommended)                                                                       | `3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;7abe77ed-9c77-4eac-872c-5b8caed070b6,,;cb171bda-f065-4520-b470-e447f678ba1f,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,`                                    |
| `SPL_Somatic_Cone_01` `5e7e63e1-…` / `e9ad50df-…`, Buff prepare     | `Shout_SpiritGuardians`, `Shout_BeaconOfHope`, `Shout_AuraOfVitality`, `Shout_CrusadersMantle`            | **Persistent aura** (recommended); it's what every base self-aura uses                                 | `03496c4a-49e0-4132-b585-3e5ecd1ad8e5,,;,,;5e7e63e1-0e69-46e7-ade7-fe3dadcc9184,,;e9ad50df-e7f1-43a0-b782-4c08f92b0f5a,,;a9682ef9-5d9e-4ac0-8144-2c7fe6eb868c,,;,,;32fb4d91-7fde-4b05-9144-ea87b9a4284a,,;,,;,,` (Crusader's Mantle / Aura of Vitality) |
| `SPL_Somatic_Aoe_01` `09ae2f11-…` / `10caea0e-…`, Buff prepare      | `Shout_DestructiveWave` (damage, `AreaRadius 9`), `Shout_PassWithoutTrace`; Utility prepare: `Shout_FireShield`, `Shout_DetectEvilAndGood` | Big pulse                                                                                              | `03496c4a-49e0-4132-b585-3e5ecd1ad8e5,,;,,;09ae2f11-f5b4-42f5-ae16-687a5b57d500,,;10caea0e-c949-4d91-8ab7-3b50019dd054,,;a9682ef9-5d9e-4ac0-8144-2c7fe6eb868c,,;,,;32fb4d91-7fde-4b05-9144-ea87b9a4284a,,;,,;,,` (Destructive Wave)                  |
| `SPL_Somatic_Self_02` `4156d364-…` / `6f0a29b6-…`, Buff prepare     | `Shout_Blur`, `Shout_MirrorImage`, `Shout_BladeWard`, `Shout_Thaumaturgy`                                 | Personal buff, not an area                                                                             | `03496c4a-49e0-4132-b585-3e5ecd1ad8e5,,;,,;4156d364-d2c0-4a01-908c-3552f78f434d,,;6f0a29b6-0ae8-4ebf-a1e4-8069c4a6ad16,,;a9682ef9-5d9e-4ac0-8144-2c7fe6eb868c,,;,,;32fb4d91-7fde-4b05-9144-ea87b9a4284a,,;,,;,,` (Blur)                              |
| `SPL_Somatic_Self_Circle_01` `dada6495-…` / `8ce53f9b-…`, Buff prepare | `Shout_ArmorOfAgathys`, `Shout_WindWalk`                                                               | Personal ward                                                                                          | `03496c4a-49e0-4132-b585-3e5ecd1ad8e5,,;,,;dada6495-752c-4f30-a503-f05b8c811e2b,,;8ce53f9b-b559-49cd-9607-1991545060d7,,;a9682ef9-5d9e-4ac0-8144-2c7fe6eb868c,,;,,;32fb4d91-7fde-4b05-9144-ea87b9a4284a,,;,,;,,` (Armor of Agathys)                   |

Spirit Guardians itself fills all three slot-2 variants with the cone gesture and leaves slots 7/8 empty. `Target_ShieldOfFaith` uses the Aoe_Rise gesture with Buff prepare plus self-target slots 7/8 (`2f5d8e0b-…` = `SPL_Somatic_Self_Swipe_01`). Intent/type fields: `VerbalIntent` `Damage` for damaging auras (Spirit Guardians uses `Damage` even with the Buff prepare family). **None** of these candidates set `SpellAnimationIntentType` or `SpellAnimationType`. In the data those are only used on 441 `Aggressive` / 34 `Peaceful` / 10 `Action` entries and a handful of special types (`Assisting`, `Throwing`, `Telekinesis`, …), so leave them unset.

How the gestures look is **High** only for Arms of Hadar (hands raised, then a burst outward) and Spirit Guardians (a forward two-hand push, the same clip as Cone of Cold). The others are named by clip only.

### Minimal presets

```text
// Pulse: damaging self-centred burst
data "SpellType" "Shout"
data "AreaRadius" "3"
data "SpellRoll" "not SavingThrow(Ability.Constitution, SourceSpellDC())"
data "TargetConditions" "not Self() and not Dead() and not Tagged('INVISIBLE_HELPER')"
data "SpellAnimation" "<Aoe_Rise Damage string above>"
data "VerbalIntent" "Damage"
data "PrepareEffect" "<Generic_<E>_PrepareEffect>"
data "CastEffect" "<hand-only MEI, section 7>"

// Persistent aura: the Shout is only the applier and the preview
data "SpellType" "Shout"
data "AreaRadius" "3"
data "TargetConditions" "Self()"
data "SpellProperties" "ApplyStatus(SPELLCRAFTER_AURA_<E>,100,10)"
data "SpellAnimation" "<Cone Buff string above>"
data "VerbalIntent" "Damage"
data "CastEffect" "<hand-only MEI>"
// SPELLCRAFTER_AURA_<E>: BOOST, AuraRadius 3, AuraStatuses TARGET:IF(Enemy() and not Dead()):ApplyStatus(SPELLCRAFTER_AURA_<E>_TARGET,100,-1),
//   AuraFlags ShouldCheckLOS, no StatusEffect (or a size-matched ring)
// SPELLCRAFTER_AURA_<E>_TARGET: OnApplyRoll/OnTickRoll save, *Success/*Fail functors with a guard status, TickingWithSource
```

---

## 9. Square / Cube (Thunderwave)

### How base spells define squares

`Shape` is only used on `Zone` spells: 26 `Cone`, 14 `Square` across Shared/Gustav/GustavX `Spell_*.txt`. No other SpellType uses it.

| Spell (file)                                                            | `Range` (length) | `Base` (width) | `FrontOffset` | Notes                                                                                                              |
| ----------------------------------------------------------------------- | ---------------- | -------------- | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Zone_Thunderwave` (`Shared/.../Spell_Zone.txt`)                        | 5                | 5              | none          | **The only square-proportioned player spell.** `SurfaceGrowStep "50"`, `SurfaceGrowInterval "1"` (others use 5/10). Con save, `Force(8, OriginToTarget)` |
| `Zone_GustOfWind` (Shared)                                              | 12               | 3              | 1             |                                                                                                                    |
| `Zone_LightningBolt` (SharedDev)                                        | 30               | 2              | -2            | Line                                                                                                               |
| `Zone_Sunbeam` (SharedDev)                                              | 18               | 2              | none          | Line                                                                                                               |
| `Zone_BreathWeapon_Acid` (SharedDev)                                    | 5                | 2              | none          |                                                                                                                    |
| `Zone_ArcaneShot_PiercingArrow` (GustavX)                               | 10               | 2              | -2            |                                                                                                                    |
| `Zone_TWN_MasonsGuild_GratingPush` (GustavDev)                          | 1                | 5              | none          | Wide, shallow script zone                                                                                          |
| `Zone_LOW_FatherCarrion_SpiritParade` (Honour), `Zone_COL_RestoreDrain_MindBlast` (GustavDev, 9×4), `Zone_LOW_Cazador_BatSwarm` (Honour, 6×5) | | | | NPC variants |

So Thunderwave is a 5 m (`Range`) × 5 m (`Base`) rectangle starting at the caster and extending forward (**High**: well-known BG3 behaviour). The effect of `FrontOffset` (positive on Gust of Wind, `-2` on Lightning Bolt, Burning Hands and Piercing Arrow) is **Unverified**. It presumably shifts the shape's origin along the facing direction. Sentinel grow settings control how fast the zone spreads, which affects how quickly hits land on far targets (**Medium**).

### Where the square visual lives

`Zone_Thunderwave` `CastEffect 9c6f07ae-dd92-4e02-aa30-730644cd0d1d` = `Thunderwave_CastEffect`:

- `…Damage_Thunder_ZoneSquare_R_HandFX_01` @Dummy_R_HandFX (hand)
- **`…Damage_Thunder_ZoneSquare_CastFX_Textkey_01` @Dummy_CastFX (r≈5.2)** (the wave)
- **`…Damage_Thunder_ZoneSquare_Root_Textkey_01` @Dummy_Root (r≈26)** (the large ground/shockwave part)

`TargetEffect 154802bd-…` = `Generic_Thunder_Zone_TargetEffect` (per-target impact + sound, text-keyed). `PrepareEffect 2af907e1-…` = `Generic_Thunder_PrepareEffect` (hand loop; keep it). `Generic_Thunder_AoE_CastEffect` `7be34b37-…` bundles the **same** `ZoneSquare` CastFX + Root entries, so it isn't a clean replacement either.

**Hand-only replacement:** `Shatter_CastEffect` `ee3c85ae-0078-4223-9345-c2594535d1f2` (single `…Thunder_TargetAoE_R_HandFX_01`). For non-thunder elements, use the section 7 hand table.

### Preset

```text
data "SpellType" "Zone"
data "SurfaceType" "Sentinel"
data "SurfaceLifetime" "0"
data "SurfaceGrowStep" "50"
data "SurfaceGrowInterval" "1"
data "SpellRoll" "not SavingThrow(Ability.<Save>, SourceSpellDC())"
data "TargetConditions" "not Dead() and not Tagged('INVISIBLE_HELPER')"
data "PreviewCursor" "Cast"
data "CastTextEvent" "Cast"
data "Shape" "Square"
data "Range" "5"
data "Base" "5"
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;5e7e63e1-0e69-46e7-ade7-fe3dadcc9184,,;e9ad50df-e7f1-43a0-b782-4c08f92b0f5a,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
data "VerbalIntent" "Damage"
data "PrepareEffect" "<Generic_<E>_PrepareEffect>"
data "CastEffect" "<hand-only MEI>"
```

The `SpellAnimation` above is Thunderwave's (`SPL_Somatic_Cone_01` with Damage prepare). It's the same as Cone of Cold, so Cone and Square can share one body preset.

### A cube centred on a chosen point

**Not possible natively.** `Shape` only exists on `Zone`, and Zones always originate at the caster. `Wall` spells (`SharedDev/.../Spell_Wall.txt`: `Wall_WallOfFire`, `Wall_BladeBarrier`, …; fields `MaxDistance`, `Lifetime`, `Template`) draw a line of wall segments between two clicked points, not an area. Base "square-ish" point AoEs such as Sleet Storm are actually circles: `Target_SleetStorm` (`Shared/.../Spell_Target.txt`) uses `AreaRadius "9"` + `GROUND:Summon(802b8b51-…,10,,,SleetStorm,SLEET_STORM)`.

| Option                                                                                 | Result                                                                                       | Status                         |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------ |
| `Target` + `AreaRadius` (circle)                                                       | A sphere at the point. Describe it as a sphere or "radius" in tooltips.                      | Works (**High**)               |
| `Zone` Square with a negative `FrontOffset` ≈ −`Range`/2                               | Might centre the square on the caster (self-centred cube)                                    | **Unverified**                 |
| A helper summoned at the point that casts a Square Zone (`UseSpell` from the helper)   | A square at a remote point, facing the helper's orientation                                   | **Unverified**; complex, and the facing is uncontrolled |

Recommendation: model "point cube" as a point sphere.

---

## 10. Neutral visual profile

### Key finding: visuals follow intent, not school

Across the 11,301 converted effect resources, the school names barely appear in spell effects. `Illusion` shows up in 21 names, mostly cinematics and Displacer Beast/Hag; `Enchantment` in 5 (Daylight); `Abjuration`, `Evocation`, `Conjuration`, `Transmutation` and `Divination` in 0. Intent families dominate: `Intent_Utility` 225, `Intent_Buff` 232, `Intent_Control` 135, `Intent_Debuff` 73, `Arcane_*` prepare 361. The illusion/enchantment spells the user listed pick their visuals by **`VerbalIntent`**:

| Spell (`Shared/.../Spell_Target.txt` / `Spell_Shout.txt` unless noted) | School      | `VerbalIntent` | Prepare / Cast / Target MEI family                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ----------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Target_Friends`, `Target_Sleep`, `Target_HideousLaughter`, `Target_HoldPerson`, `Target_DominatePerson` (SharedDev), `Target_CrownOfMadness`, `Target_CharmPerson`, `Target_Command_Container` | Enchantment | Control | `Generic_Control_PrepareEffect` `2fa6b127-…` (or a near copy) / `Generic_Control_TargetSingle_CastEffect` `d2ef6b50-…` (or a Charm/Crown/Command variant) / `Generic_Control_TargetSingle_TargetEffect` `e1b340b6-…` or a variant |
| `Target_MinorIllusion`, `Target_Invisibility`, `Shout_DisguiseSelf`, also `Target_MageHand`, `Target_MistyStep`, `Target_Light` | Illusion (and others) | Utility | `Generic_Utility_PrepareEffect` `7121a488-…` / `Generic_Utility_TargetSummon_CastEffect`, `Generic_Utility_TargetTouch_CastEffect` and similar                                                     |
| `Shout_MirrorImage`, `Shout_Blur`, `Target_Bless`, `Target_CalmEmotions`, `Target_MageArmor` | Illusion/Enchantment/Abjuration | Buff | `Generic_Buff_PrepareEffect` `33302a46-…`, Bless/Cleric/Wizard family casts                                                                                         |
| `Target_Bane`                                                          | Enchantment | Debuff         | `Bane_PrepareEffect`, `Generic_Debuff_TargetAoe_CastEffect`                                                                                                                                            |
| `Target_DissonantWhispers`, `Target_PhantasmalForce`                   | Ench./Illusion | Damage      | **Psychic** element effects. Not neutral.                                                                                                                                                              |
| `Projectile_MagicMissile`, `Projectile_EldritchBlast`                  | Evocation   | Damage         | **Force** element effects (`…Force_Red_…`, Warlock). Not neutral.                                                                                                                                      |

`SpellStyleGroup` (`ValueLists.txt`: `Intent`, `Class`, `Class_Intent`; 198 `Class`, 30 `Intent`, 1 `Class_Intent` in data) is blank on Friends, Sleep, Hold Person and Charm, and `Class` on Minor Illusion, Bless, Mage Armor and Eldritch Blast. It doesn't select effects: effects are explicit GUIDs. What it controls is **Unverified**, so leave it unset.

So the neutral profile is one **intent family**. The best fit is **Control**: it's hand/eye-only at cast, its prepare has no ground loop, and it's shared by the enchantment spells the user listed.

### Candidate MEIs (contents from the converted MEIs; "keys" = `StartTextKey` values)

| Role            | Control family (**recommended**)                                                                                                                                                                                                                  | Utility family (alternative)                                                                                                                       | Debuff family (alternative)                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `PrepareEffect` | `Generic_Control_PrepareEffect` **`2fa6b127-6f8a-4150-8be6-6f62b7a85911`**: `Arcane_Intent_Control_CastFX_01` + `…_Textkey_01` @Dummy_CastFX (in front of the hands), eye + both-hand overlays, `VFX_Sound_Spell_Prepare_GenericControl_01`. Keys: `VFX_Prepare_01`. **No ground.** | `Generic_Utility_PrepareEffect` `7121a488-…`: has **`Arcane_Intent_Utility_Root_01` @Dummy_Root loop (r≈5)**, a ground loop. Blank it or borrow the Control prepare. | `Generic_Debuff_PrepareEffect` `556fd141-…`: hands + eyes + **`Arcane_Intent_Debuff_Root_01` @Dummy_Root detached** (ground) |
| `CastEffect`    | `Generic_Control_TargetSingle_CastEffect` **`d2ef6b50-243f-478d-85c6-892086a1477e`**: `…Control_TargetSingle_R_HandFX_01` + `…_Textkey_01` (R hand), eye overlays, both-hand overlays. Keys: one `Cast`. **Hand/eye only.** | `Generic_Utility_TargetSingle_CastEffect` **`d96a454e-eb9b-4be9-bbb3-d21fab4ded25`**: R hand + overlays on both hands + eyes. Keys: one `Cast`. Hand/eye only. | `Generic_Debuff_TargetSingle_CastEffect` **`0340b957-f9eb-45bc-9c6f-d4def37f5249`**: R hand (one entry detached) + both hands + eyes. Keys: one `Cast`. |
| Hit, status-safe | `Generic_Control_TargetEffect` **`7217d9c4-6a37-461e-856c-a936aefa313e`**: `…Control_TargetSingle_Impact_Root_Textkey_01` @Dummy_Root detached (**ground mark at the target's feet**) + `…Impact_BodyFX_Textkey_01` detached + `VFX_Status_Feared_Apply_01` @BodyFX. **No keys.** | none found without text keys                                                                                                                       | none found without text keys                                                                                                         |
| Hit, spell `TargetEffect` only (text-keyed) | `Generic_Control_TargetSingle_TargetEffect` `e1b340b6-…`: root + body + head + eye impacts, 6 × `Cast` keys                                                                                                                     | `Invisibility_TargetEffect` `68b1219a-…` (one body FX, keyed)                                                                                       | `Generic_Debuff_TargetEffect` `de333436-…` (root + body + post-process, keyed)                                                       |
| Small neutral flash | `Default_CriticalHitFX` `54cee685-7ba1-4ab4-96b8-f5b2323027a3` (`VFX_Combat_Default_Damage_Critical_01` @BodyFX, no keys, no sound). Element-free, usable with any family.                                                                     | same                                                                                                                                               | same                                                                                                                                 |
| Sounds (prepare) | `Spell_Prepare_Control_Gen_L1to3_01` / `…_Loop` (25 / 23 uses: Friends, Sleep, Hold Person, Hideous Laughter, Dominate Person, Crown of Madness)                                                                                                | `Spell_Prepare_Utility_Gen_L1to3_01` / `…_Loop` (4 / 3 uses)                                                                                        | `Spell_Prepare_Debuff_Gen_L1to3_01` / `…_Loop` (17 / 15; Bane)                                                                       |
| Sounds (cast/target) | No generic cast/impact sound exists; every base spell names its own. Quietest Control pair: the cantrip `Spell_Cast_Control_Friends_L0` / `Spell_Impact_Control_Friends_L0`.                                                              | `Spell_Cast_Utility_MinorIllusion_L1to3` / `Spell_Impact_Utility_MinorIllusion_L1to3`                                                               | `Spell_Cast_Debuff_Bane_L1to3` / `Spell_Impact_Debuff_Bane_L1to3`                                                                    |

On sounds: `Generic_Control_PrepareEffect` already embeds a prepare sound (`VFX_Sound_Spell_Prepare_GenericControl_01`). Friends, Sleep and Hold Person **also** set `PrepareSound`/`PrepareLoopSound`, so the base game layers both.

`VocalComponentSound` is spell-specific (`Vocal_Component_CharmPerson`, `…_Paralyze`, `…_CastIllusion`, `…_Teleport`, …) and **unset** on Friends, Sleep, Dominate Person, Minor Illusion and Bane. Leaving it unset is the base-game norm for a generic spell. What plays in that case (probably a generic incantation) is **Unverified**.

`VerbalIntent`: keep `Damage` for damaging Spellcrafter spells. Effects are chosen by GUID, so `VerbalIntent` doesn't change visuals. It likely drives AI/vocal intent (**Medium**).

Looks: the Control-intent visuals are what play on Hold Person / Sleep / Friends casts. I'm not confident enough of their exact colour to state it, so their colour is **Unverified**. None of them contain element-named or school-named effects (data, **High**).

### Text-key / animation timing

- Prepare MEIs key on `VFX_Prepare_01`. The same key is used by `Generic_Fire_PrepareEffect`, `Generic_Lightning_PrepareEffect`, `Generic_Buff_PrepareEffect` and `Generic_Control_PrepareEffect`, so every `SPL_Arcane_<Family>_01_Prepare` clip (slot 0) appears to emit it. The Control prepare effect should therefore fire on the Damage-family prepare clip `3ff87abf-…` too (**Medium**).
- Cast MEIs key on `Cast`. Every base spell here uses `CastTextEvent "Cast"`, and every slot-2 cast gesture in sections 1–9 comes from spells with `CastTextEvent "Cast"`. Any of them pairs with `d2ef6b50-…` (**High**). Keyless MEIs (`ChromaticOrb_*_CastEffect`, `Shatter_CastEffect`) fire at cast start instead, slightly earlier than keyed ones (**Medium**).
- Spell `TargetEffect`s with `Cast` keys play on the `Cast` key. Status-safe MEIs (`7217d9c4-…`, `54cee685-…`) play when the status is applied, i.e. when `SpellSuccess` runs (**Medium**).

### Ready-to-copy shared block (Control, recommended)

```text
data "PrepareSound" "Spell_Prepare_Control_Gen_L1to3_01"
data "PrepareLoopSound" "Spell_Prepare_Control_Gen_L1to3_01_Loop"
data "CastSound" "Spell_Cast_Control_Friends_L0"
data "TargetSound" "Spell_Impact_Control_Friends_L0"
data "CastTextEvent" "Cast"
data "VerbalIntent" "Damage"
data "PrepareEffect" "2fa6b127-6f8a-4150-8be6-6f62b7a85911"
data "CastEffect" "d2ef6b50-243f-478d-85c6-892086a1477e"
data "TargetEffect" ""
```

Neutral hit status, applied with duration 0 next to `SPELLCRAFTER_SPELL_HIT`. The per-element `SPELLCRAFTER_HIT_VFX_<E>` flashes from section 6 layer on top of it:

```text
new entry "SPELLCRAFTER_HIT_VFX_NEUTRAL"
type "StatusData"
data "StatusType" "EFFECT"
data "DisplayName" ""
data "StatusPropertyFlags" "DisableOverhead;DisableCombatlog;DisablePortraitIndicator"
data "StatusEffect" "7217d9c4-6a37-461e-856c-a936aefa313e"
```

For a quieter hit without the ground mark or the "feared" apply flash, use `54cee685-7ba1-4ab4-96b8-f5b2323027a3` (`Default_CriticalHitFX`) instead. Since `7217d9c4-…` includes `VFX_Status_Feared_Apply_01`, check in game that it doesn't read as "frightened" (**Unverified**).

**Utility alternative (illusion-flavoured):** `PrepareEffect ""` (the Utility prepare has a ground loop), `CastEffect "d96a454e-eb9b-4be9-bbb3-d21fab4ded25"`, `PrepareSound "Spell_Prepare_Utility_Gen_L1to3_01"`, `PrepareLoopSound "Spell_Prepare_Utility_Gen_L1to3_01_Loop"`, `CastSound "Spell_Cast_Utility_MinorIllusion_L1to3"`, and the hit status with `54cee685-…`.

### Per-delivery pairing (`SpellAnimation` from earlier sections + the shared block)

| Delivery          | `SpellAnimation` (source)                                                                                             | Differences from the shared block                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Touch             | Shocking Grasp touch (previous doc §1), Damage prepare                                                                 | none                                                                                                                                  |
| Beam              | `SPL_Somatic_Beam_01` (Eldritch Blast/Ray of Frost string; current `Projectile_SpellcrafterBeam`)                      | Optional `BeamEffect`. A neutral one is `CharmPerson_BeamEffect` `ef76e96c-…` (`VFX_Beams_Control_CharmPerson_Beam_01` @HeadFX, Control family; look **Unverified**) |
| Remote            | `SPL_Somatic_Target_01` (Blight/Hellish Rebuke; current `Target_SpellcrafterRemote`) or `SPL_Somatic_Target_Snap_01` (Friends, Sleep, Charm, Dominate) | Snap is the gesture the Control family ships with, so it's the most "native" pairing                                                  |
| Cone / Square     | `SPL_Somatic_Cone_01` with Damage prepare (Cone of Cold / Thunderwave string, §9)                                     | none                                                                                                                                  |
| Line              | `SPL_Somatic_Beam_01` (Lightning Bolt)                                                                                 | none                                                                                                                                  |
| Sphere point      | `SPL_Somatic_Target_StrikeVertical_01` (Shatter)                                                                      | Optional neutral `PositionEffect`: `Generic_Control_PositionEffect` `2de1821f-…` (= `Sleep_PositionEffect` contents, r≈17, **fixed size**). Prefer none. |
| Sphere self / Aura pulse | `SPL_Somatic_Aoe_Rise_01` with Damage prepare (Arms of Hadar, §8)                                              | none                                                                                                                                  |
| Aura (persistent) | `SPL_Somatic_Cone_01` with Buff prepare (Spirit Guardians family, §8)                                                  | Aura status `StatusEffect ""`; per-target `SPELLCRAFTER_HIT_VFX_NEUTRAL`                                                              |

---

## Unverified / needs in-game check

1. A Zone with blank `CastEffect`/`TargetEffect` previews and resolves normally. Expected yes, but there are few parentless base examples.
2. Whether a spell's `TargetEffect` plays on a miss/successful save as well as on a hit.
3. A text-keyed MEI (`StartTextKey "Cast"`) used as a status `StatusEffect`: does it play?
4. A blank `Trajectories` on a non-item Projectile spell: no projectile, or a fallback to the default arrow (`6c2f2e14-…`)?
5. `Projectile_InvisibleHelper`: whether the default preview path appears (the template has no `PreviewPath*`), and the real travel delay at `InitialSpeed 30`.
6. Whether helper `Scale` (root template) or a `ScaleMultiplier` boost scales effects attached to the helper (`KeepScale True`).
7. A `GROUND:Summon` helper with duration 1 and a duration-0 visual status: does the effect finish before the helper despawns, and does the helper appear in the turn order or tooltips?
8. `SurfaceAsh` as a cosmetic shape painter: no gameplay effect? Does it wipe existing surfaces?
9. How the `AI_HELPER_AVOIDAREA_RADIUS*` rings look to the player (colour, visibility out of combat).
10. Whether Lightning Bolt's `BeamEffect` (`6a1dbffa-…`) stretches or crops at a `Range` other than 30, and how a Target-spell `BeamEffect` (Harm `44a01293-…`) looks at 18 m.
11. A ProjectileStrike `Distribution "Edge"` decoration layer for radius-matched rings, and how to trigger it alongside the main spell.
12. MEI `DamageType` filtering (`Passives_Bard_Instrument_CastEffect` `8df91641-…` picks per-element sub-effects by `DamageType` 4–13 and `VerbalIntent`). Could one shared MEI on the container drive element visuals from each sub-spell's `DamageType`? It probably doesn't apply in a status context.
13. Aura child status timing: when `OnTickRoll` fires with `TickingWithSource`, and whether the duration `-1` child is removed as soon as a target leaves the aura.
14. Element passives reacting to `SPELLCRAFTER_SPELL_HIT` when it's applied from an aura child status's functors (no spell cast in context).
15. `Zone` Square with negative `FrontOffset`: does it centre the square on the caster? In general, what does `FrontOffset`'s sign do?
16. Whether `ShouldCheckLOS` plus a 0-`StatusEffect` aura still shows any engine ring or indicator while the aura is active.
17. How the Control, Utility and Debuff intent families look in game (colour, brightness). I make no colour claim.
18. Whether `VFX_Status_Feared_Apply_01` inside `Generic_Control_TargetEffect` (`7217d9c4-…`) reads as "frightened" to players.
19. What plays when `VocalComponentSound` is unset on a spell with a verbal component.
20. Whether every `SPL_Arcane_*_Prepare` clip emits `VFX_Prepare_01`, so that the Control prepare MEI fires on Damage-family prepare animations.
21. What `SpellStyleGroup` (`Intent`/`Class`/`Class_Intent`) actually controls.

## Sources

Base-game data (`bin/bg3-modders-multitool/UnpackedData/`):

- `Shared/Public/Shared/Stats/Generated/Structure/Modifiers.txt` (SpellData/StatusData fields), `Base/ValueLists.txt` (`CursorMode`, `SpellFlagList`, `Surface Type`, `ProjectileDistribution`).
- `Shared/Public/Shared/Stats/Generated/Data/`: `Spell_Projectile.txt` (`Projectile_SpikeTrap_Trap`, `Projectile_WaterSplash`, `Projectile_ArrowOfFire_Burning`, `Projectile_GlyphOfWarding_Acid_Trap`, `Projectile_Fireball`, `Projectile_IceKnife`), `Spell_Target.txt` (`Target_ChillTouch`, `Target_Shatter`, Cloud of Daggers/Silence summons), `Spell_Zone.txt` (`Zone_BurningHands`, `Zone_Mephit_FireBreath`), `Spell_Shout.txt` (`Shout_ArmsOfHadar`), `Spell_Rush.txt` (`PreviewEffect`), `Status_EFFECT.txt` (`INTERRUPT_SMITE_DIVINE_VFX`, `_PASSIVES`, wildshape `*_REMOVE_VFX`), `Status_BOOST.txt` (`CLOUD_OF_DAGGERS_AURA`, `SILENCED_AURA`, `AI_HELPER_AVOIDAREA_RADIUS*`, `DIPPED_*`, `CREATURE_SPORE_SERVANT`, `ScaleMultiplier` users), `Interrupt.txt` (Divine Smite `ApplyStatus(INTERRUPT_SMITE_DIVINE_VFX,100,0)`).
- Sections 8–9: `Shared/.../Spell_Shout.txt` (`Shout_SpiritGuardians`, `Shout_SpiritGuardians_Radiant`, `Shout_Blur`, `Shout_ArmorOfAgathys`, all `IsSpell` Shouts scanned for gestures), `Shared/.../Status_BOOST.txt` (`SPIRIT_GUARDIANS_RADIANT_AURA`, `SPIRIT_GUARDIANS_RADIANT`, `SPIRIT_GUARDIANS_DAMAGE_RECEIVED`), `Shared/.../Spell_Target.txt` (`Target_ShieldOfFaith`, `Target_SleetStorm`), `Shared/.../Spell_Zone.txt` (`Zone_Thunderwave`, `Zone_GustOfWind`); `SharedDev/.../Spell_Shout.txt` (`Shout_DestructiveWave`, `Shout_CrusadersMantle`, `Shout_AuraOfVitality`, `Shout_FireShield`), `SharedDev/.../Status_BOOST.txt` (`AURA_OF_PROTECTION`), `SharedDev/.../Spell_Wall.txt`, `SharedDev/.../Spell_Zone.txt` (`Zone_Sunbeam`, `Zone_BreathWeapon_Acid`); `ValueLists.txt` (`AuraFlags`, `StatusPropertyFlags`, `SpellAnimationIntentType`, `SpellAnimationType`, `SpellType`); `Shared/Public/Shared/Animation/ShortNames.lsx` (clip names).
- `Shared/Public/SharedDev/Stats/Generated/Data/`: `Spell_Zone.txt` (`Zone_ConeOfCold`, `Zone_LightningBolt`), `Spell_Projectile.txt` (`Projectile_Wraith_Douse_Technical`, `Projectile_ALCH_Solution_Grenade_Web`), `Status_BOOST.txt` (`MAGIC_CIRCLE_*_AURA`).
- `Gustav/Public/Gustav/Stats/Generated/Data/Status_BOOST.txt` (`MAG_EXPLOSIVE_JUMP_TARGET_DUMMY_TECHNICAL`); `Gustav/Public/GustavDev/Stats/Generated/Data/Spell_Projectile.txt`, `Spell_ProjectileStrike.txt`; `Gustav/Public/Honour/Stats/Generated/Data/Status_BOOST.txt` (`EndEffect` users).
- `GustavX/Public/GustavX/Stats/Generated/Data/Status_EFFECT.txt` (`BEE_ATTACK_VFX`, `DIVINESTRIKE_MELEE_VFX`, `TOUCHOFDEATH_VFX`), `Interrupt.txt` (Gathered Swarm `ApplyStatus(OBSERVER_TARGET,BEE_ATTACK_VFX,100,0)`).
- Root templates: `Gustav/Public/Gustav/RootTemplates/_merged.lsf.lsx` (`Projectile_InvisibleHelper`), `Shared/Public/Shared/RootTemplates/_merged.lsf.lsx` (projectile templates, `Helper_Invisible_Summon`, `Helper_Spell_Silence`, `BASE_HELP_Item`, `SurfaceAsh` and other surfaces, item `Scale` values), `Shared/Public/SharedDev/RootTemplates/_merged.lsf.lsx`.
- Section 10: `Shared/.../Spell_Target.txt` (`Target_MinorIllusion`, `Target_Friends`, `Target_CharmPerson`, `Target_Sleep`, `Target_HideousLaughter`, `Target_Command_Container`, `Target_HoldPerson`, `Target_CalmEmotions`, `Target_CrownOfMadness`, `Target_PhantasmalForce`, `Target_Invisibility`, `Target_DissonantWhispers`, `Target_Bane`, `Target_Bless`, `Target_MageHand`, `Target_MageArmor`, `Target_MistyStep`, `Target_Light`), `Shared/.../Spell_Shout.txt` (`Shout_DisguiseSelf`, `Shout_MirrorImage`, `Shout_Blur`, `Shout_FeatherFall`), `Shared/.../Spell_Projectile.txt` (`Projectile_MagicMissile`, `Projectile_EldritchBlast`); `SharedDev/.../Spell_Target.txt` (`Target_DominatePerson`), `SharedDev/.../Spell_Shout.txt` (`Shout_Shield_Wizard`); `ValueLists.txt` (`SpellStyleGroup`, `VerbalIntent`); MEIs `2fa6b127-…`, `d2ef6b50-…`, `7217d9c4-…`, `e1b340b6-…`, `7121a488-…`, `d96a454e-…`, `556fd141-…`, `0340b957-…`, `de333436-…`, `68b1219a-…`, `54cee685-…`, `ef76e96c-…`, `2de1821f-…`, `33302a46-…`.
- `Shared/Public/Shared/Tags/f9650813-18ae-4da7-9a9e-615d9814bcfb.lsf` (`INVISIBLE_HELPER`).
- `Shared/Public/Shared/VFX/VFX.lsx` (engine gameplay VFX: `VFX_AoE`, `VFX_Projectile_Default_Preview_Path`, `VFX_Trajectory_Blocked`); `Shared/Public/Shared/ProjectileDefaults/ProjectileDefaults.lsx`.
- `{Shared/Public/Shared,Shared/Public/SharedDev,Gustav/Public/Gustav,Gustav/Public/GustavDev,GustavX/Public/GustavX}/MultiEffectInfos/*.lsf`, converted with LSLib `Divine.exe` (3,839 MEIs), plus `Shared/Public/Shared/MultiEffectInfos/41de42e1-….lsx` (`Fireball_HitEffect`).
- Effect banks `*/Content/Assets/Effects/**/_merged.lsf`, converted with `Divine.exe` (11,301 effect resources: ID → `EffectName`, duration, looping).

Repository:

- `DoombubblesTweaks/Public/DoombubblesTweaks/Stats/Generated/Data/NewClasses/SpellcrafterSpells.txt`, `Spellcrafter.yaml`, `Spellcrafter.txt`, `Templates/Spellcrafter.tpl`: current deliveries and `SPELLCRAFTER_SPELL_HIT`.
- `DoombubblesTweaks/Public/DoombubblesTweaks/MultiEffectInfos/f39a062b-4ef5-44b1-805c-5338ecf6491a.lsf.lsx`, `Assets/Effects/Effects/_merged.lsf.lsx`, `Assets/Effects/Effects_Banks/VFX_Spells_Cast_Cleric_Shout_DestructiveWave_Thunder_TextKey_01.lsfx`: custom effect precedent (commit `6393d61`).
- `DoombubblesTweaks/Public/DoombubblesTweaks/Stats/Generated/Data/SpellChanges/Misc.txt`: `Shout_DestructiveWave_Thunder`.
