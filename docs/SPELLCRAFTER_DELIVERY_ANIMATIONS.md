# Spellcrafter Delivery Mechanisms: Reusable Base-Game Animations and VFX

This doc lists base-game spells whose animation and VFX setups can serve as the base for Spellcrafter's six delivery mechanisms (Touch, Beam, Cone, Line, Sphere, Remote). Every GUID and effect name was copied from the unpacked data under `bin/bg3-modders-multitool/UnpackedData`. Inheritance was resolved across `Shared`, `SharedDev`, `Gustav`, `GustavDev`, `Honour`, `GustavX` and `HonourX`; later packages win. Claims about what a spell **looks like** in game carry a confidence tag: **High** means well-known BG3 behaviour, **Medium** means a reasonable inference from the data.

## How the visual fields fit together

| Layer               | Fields                                                                                                                                                          | Element-specific?                                                                                                                                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Body animation      | `SpellAnimation` (9 slots)                                                                                                                                      | No. Every slot resolves to a generic `SPL_Arcane_*` / `SPL_Somatic_*` clip (see below).                                                                                                                                                                             |
| Hand/caster VFX     | `PrepareEffect`, `CastEffect`                                                                                                                                   | Yes. Spells of the same element reuse the same `PrepareEffect`, e.g. `77241e8c-…` for Shocking Grasp, Witch Bolt, Lightning Bolt and Call Lightning.                                                                                                                |
| Target / area VFX   | `TargetEffect` (on each target hit), `PositionEffect` (at the target point), `HitEffect`, `BeamEffect`                                                          | Yes                                                                                                                                                                                                                                                                 |
| Projectile VFX      | `Trajectories` = projectile **root template** UUID(s). The template holds `TrailFX` (travelling bolt), `BeamFX` (instant ray), `ImpactFX` and `GroundImpactFX`. | Yes                                                                                                                                                                                                                                                                 |
| Sound               | `PrepareSound`, `PrepareLoopSound`, `CastSound`, `TargetSound`, `VocalComponentSound`                                                                           | Yes, mostly                                                                                                                                                                                                                                                         |
| Applied status (StatusData) | `ApplyEffect` (one-shot on application), `StatusEffect` (persistent while active), `StatusEffectOnTurn`, `BeamEffect` | Yes. Plays only when the spell applies that status (see section 6). |
| Target hit reaction | `HitAnimationType`                                                                                                                                              | Per element: `MagicalDamage_Electric` (Shocking Grasp, Lightning Bolt), `MagicalDamage_Internal` (Vampiric Touch, Bone Chill, Ray of Sickness), `MagicalDamage_External` (Fire Bolt, Fireball, Guiding Bolt), `MagicalDamage_Psychic` (Dissonant Whispers, Shatter) |

`PrepareEffect`/`CastEffect`/`TargetEffect`/`PositionEffect` GUIDs are MultiEffectInfo resources. They exist only as binary `.lsf` in `Shared/Public/Shared/MultiEffectInfos/<guid>.lsf`, so they can't be resolved to readable VFX names without converting them. Projectile trajectories can be resolved, because they live in `RootTemplates/_merged.lsf.lsx`.

### SpellAnimation slot layout

The animation names come from `Shared/Public/Shared/Animation/ShortNames.lsx`. Slots are separated by `;`. Each slot holds up to three comma-separated variants (normal, low, high), and Shocking Grasp fills all three.

| Slot | Meaning (from clip names)      | Damage-spell value                                                    |
| ---- | ------------------------------ | --------------------------------------------------------------------- |
| 0    | Prepare                        | `3ff87abf-1ea1-4c32-aadf-c822d74c7dc0` `SPL_Arcane_Damage_01_Prepare` |
| 1    | (Antic; creature skills only)  | empty                                                                 |
| 2    | Cast (the distinctive gesture) | varies                                                                |
| 3    | Recover                        | varies (pairs with slot 2)                                            |
| 4    | Prepare loop                   | `d8925ce4-d6d9-400c-92f5-ad772ef7f178` `SPL_Arcane_Damage_01_Loop`    |
| 5    | (Dash; creature skills only)   | empty                                                                 |
| 6    | Cancel                         | `eadedcce-d01b-4fbb-a1ae-d218f13aa5d6` `SPL_Arcane_Damage_01_Cancel`  |
| 7    | Cast when targeting self       | Shocking Grasp: `SPL_Somatic_Self_Touch_01_Cast`                      |
| 8    | Recover when targeting self    | Shocking Grasp: `SPL_Somatic_Self_Touch_01_Recover`                   |

Slots 0/4/6 come in Damage, Control, Debuff, Buff and Healing families, e.g. Colour Spray uses `554a18f7-…` (`SPL_Arcane_Control_01_Prepare`). Use the Damage family for damage spells. Slots 2 and 3 are the only part that varies by delivery, and all of the reusable gestures are element-neutral:

| Gesture (slot 2 / slot 3)                 | GUIDs (cast; recover)                                                          | Base-game users                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `SPL_Somatic_Touch_Aggressive_01`         | `c17a3562-3758-4c4a-96e8-790cebed1df4`; `a8012b19-b279-45ec-89b0-86a1b73ad584` | Shocking Grasp, Vampiric Touch                                                                                             |
| `SPL_Somatic_Touch_Stab_01`               | `477bdade-9c91-4373-9fad-113c6c3b0bbf`; `06c28cf4-0e9b-4dad-8ed4-84780e7df33c` | Inflict Wounds                                                                                                             |
| `SPL_Somatic_Projectile_01` (hurl)        | `38cdb41c-2eec-4e03-bb31-83cff0346c35`; `85414f5f-b448-4dda-9370-1b6c4b38b561` | Fire Bolt, all Chromatic Orbs, Guiding Bolt, Magic Missile, Melf's Acid Arrow, Acid Splash, Fireball, Produce Flame: Hurl  |
| `SPL_Somatic_Beam_01` (ray)               | `cd5e5d4a-38e1-4d4d-b346-3fbc1e4c3c90`; `141f48d9-9615-496a-8737-9240f0dba60d` | Eldritch Blast, Ray of Frost, Scorching Ray, Ray of Sickness, Witch Bolt, Chain Lightning, Lightning Bolt, Harm, Contagion |
| `SPL_Somatic_Target_02`                   | `2f893fad-98eb-47cf-a524-dd4efd42bc2a`; `ca3147a8-2cf6-45a8-ac9a-1ce0fc11305f` | Bone Chill (`Target_ChillTouch`)                                                                                           |
| `SPL_Somatic_Cone_01`                     | `5e7e63e1-0e69-46e7-ade7-fe3dadcc9184`; `e9ad50df-e7f1-43a0-b782-4c08f92b0f5a` | Cone of Cold, Thunderwave, Colour Spray                                                                                    |
| `SPL_Somatic_Beam_2HandCone_01`           | `d30d2b40-c45a-45bd-94d7-9b2baaf0f77b`; `a601b33c-5320-455d-b4d4-74d6dc35b757` | Burning Hands, Sunbeam, Gust of Wind, Poison Spray                                                                         |
| `SPL_Somatic_Target_StrikeVertical_01`    | `39daf365-ec06-49a8-81f3-9032640699d7`; `5c400e93-0266-499c-a2e1-75d53358460f` | Shatter, Ice Storm, Circle of Death, Flame Strike, Call Lightning, Sacred Flame                                            |
| `SPL_Somatic_Projectile_ThrowVertical_01` | `b9bf0c36-7d07-472d-b5cc-82b0b4911e99`; `f1fe3ffe-9aec-445b-9473-0d7900b85550` | Ice Knife                                                                                                                  |
| `SPL_Somatic_Aoe_Rise_01`                 | `7abe77ed-9c77-4eac-872c-5b8caed070b6`; `cb171bda-f065-4520-b470-e447f678ba1f` | Arms of Hadar, Glyph of Warding                                                                                            |
| `SPL_Somatic_Aoe_01`                      | `09ae2f11-f5b4-42f5-ae16-687a5b57d500`; `10caea0e-c949-4d91-8ab7-3b50019dd054` | Destructive Wave, Toll the Dead, Bane, Bless (Buff/Control/Debuff prepare slots)                                           |
| `SPL_Somatic_Target_01` | `ab7b6aac-b3c9-4918-8f17-f777a94dcb5e`; `57211a11-ed0b-46d7-9369-81df25a85df6` | Blight, Hellish Rebuke, Hex, Hold Monster, Phantasmal Killer |
| `SPL_Somatic_Target_Snap_01` | `af94aac1-d8eb-4ccb-9520-694ade11b61c`; `f5db4001-b136-4c48-9aa4-026c4a7dd3b7` | Dissonant Whispers |
| `SPL_Somatic_Target_Point_02` | `3e441d3f-11f9-432d-877c-c0ba4d92c74a`; `8b7ae969-2a04-4720-9685-3bde54c18ffe` | Hold Person, Blindness, Command, Banishment |

None of the candidates set `DualWieldingSpellAnimation`, `WeaponTypes` or `SpellAnimationIntentType`; only creature and weapon skills use those. Every candidate uses `CastTextEvent "Cast"`, so mixing a body animation from one spell with VFX from another doesn't risk a timing mismatch on that field. `SpellStyleGroup "Class"` appears only on Eldritch Blast, Guiding Bolt and Arms of Hadar, and plays no part in the animation or VFX.

### Reusing visuals: `using` vs copying fields

- **`using "<BaseSpell>"`** inherits **every** field, including `SpellProperties`, `SpellSuccess`/`SpellFail`, `SpellFlags` (concentration), `ConcentrationSpellID`, `SpellContainerID`/`ContainerSpells`, `AmountOfTargets`, `UseCosts`, `MemoryCost`, `Cooldown` and the tooltip fields. Override or blank whatever you don't want. In this repo, `Projectile_ArcaneBlast` in `WoWSubclasses/.../Wizard/Arcane.txt` uses `Projectile_EldritchBlast` (for its ray body animation), blanks `SpellRoll`, sets `AmountOfTargets "1"`, and swaps in the Disintegrate VFX taken from `Projectile_EPI_Disintegrate_GaleGod`: `Trajectories "f533d9a8-…"`, `PrepareEffect "51b577f9-…"`, `CastEffect "4ada3f14-…"`. That is the pattern to follow: the body animation from one spell, the VFX from another.
- **Copying fields** (setting `SpellAnimation`, the effects, the sounds and the shape fields directly on a parentless entry) is safer for a reusable delivery base, because no gameplay comes along with it. Recommended: one parentless base entry per delivery that holds only the shared body animation and shape. Each element variant then `using`s that base and sets its own `PrepareEffect`/`CastEffect`/`TargetEffect`/`Trajectories`/sounds/`HitAnimationType`.
- Keep `SpellType` equal to the parent's `SpellType`. For example, `WoWDeathKnight/.../Spells.txt` `Zone_ConeOfCold_DK` declares `"Target"` while `using "Zone_ConeOfCold"` (a Zone), which looks unintended.

### Main caveats

1. Some VFX are drawn for a fixed size. The Fireball trajectory's `ImpactFX` is `VFX_Projectiles_Fireball_4m_Impact_01`, which matches its `ExplodeRadius 4`. Changing a radius won't rescale a fixed-size effect (see Unverified).
2. Status-driven visuals don't come along with the spell's fields. Witch Bolt's tether (`WITCH_BOLT`), Vampiric Touch's follow-up (`VAMPIRIC_TOUCH` + `ConcentrationSpellID`), Arms of Hadar's `ARMS_OF_HADAR`, Call Lightning's storm (`CALL_LIGHTNING_TECHNICAL`) and Sunbeam's recast (`SUNBEAM_OWNER`) all come from `SpellProperties`/`SpellSuccess`.
3. Surfaces are functors, not VFX. Ice Knife (`CreateSurface(2,2,WaterFrozen)`), Ice Storm, Fire Chromatic Orb (`CreateSurface(2,2,Fire)`), Burning Hands and Fireball (`SurfaceChange(Ignite)`) all add them. If you inherit, blank or replace `SpellProperties`.
4. Multi-target spells: Scorching Ray and Magic Missile use `AmountOfTargets 3`, and Eldritch Blast uses `AmountOfTargets LevelMapValue(EldritchBlast)`. Their per-projectile VFX are fine to reuse; just reset `AmountOfTargets`.
5. Containers: Chromatic Orb sub-spells carry `SpellContainerID Projectile_ChromaticOrb`; Destructive Wave, Contagion and Glyph of Warding are containers. Blank `SpellContainerID`/`ContainerSpells` when inheriting.

---

## 1. Touch (melee spell attack)

**Recommended neutral base:** the body animation of `Target_ShockingGrasp` (Shared, `Spell_Target.txt`). `SpellType "Target"`, `TargetRadius "1.5"`, `SpellFlags` includes `IsMelee`. It is the only touch animation that fills the low/high variants and the self-target slots (7, 8).

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;c17a3562-3758-4c4a-96e8-790cebed1df4,a1227ad0-1db2-4941-836b-0a8d85b87a0b,aef20313-abe9-4abb-8ecf-65c22d25ea80;a8012b19-b279-45ec-89b0-86a1b73ad584,92b2bf7e-5fd5-4016-acb9-dae833b7c2e2,a6874259-8dd1-46fa-99f8-6a19ebb19087;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;efbf3ee5-7340-4b29-8ab5-113b004a8e7b,,;95c387b6-3756-4bb5-accf-75a117eefb5f,,"
```

Alternative gesture: Inflict Wounds' stab (`Target_InflictWounds`):

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;477bdade-9c91-4373-9fad-113c6c3b0bbf,67ceaa8c-c0e3-409c-8cd7-1f7e089bfad2,c8efc85f-7718-4bcd-b35a-8739b436f1dc;06c28cf4-0e9b-4dad-8ed4-84780e7df33c,f36c1287-2de6-443c-aca5-a44966348e88,e9004fde-1183-45eb-8459-c33e2cd29078;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
```

| Element                                            | Base entry             | Display name   | Looks like                                   | Conf.  | Notes                                                                                                                |
| -------------------------------------------------- | ---------------------- | -------------- | -------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------- |
| Lightning                                          | `Target_ShockingGrasp` | Shocking Grasp | Crackling electric hand strike on the target | High   | Simple; no statuses. `HitAnimationType MagicalDamage_Electric`.                                                      |
| Necrotic                                           | `Target_InflictWounds` | Inflict Wounds | Dark necrotic energy driven into the target  | High   | Simple; no statuses. Stab gesture.                                                                                   |
| Necrotic                                           | `Target_VampiricTouch` | Vampiric Touch | Necrotic drain touch                         | High   | Concentration + `VAMPIRIC_TOUCH` + `ConcentrationSpellID Target_VampiricTouch_Free`; take the VFX only.              |
| Poison (disease)                                   | `Target_Contagion`     | Contagion      | n/a                                          | Medium | Body anim is `SPL_Somatic_Beam_01`, not a touch. Container of 6 sub-spells. Debuff VFX family.                       |
| Fire, Cold, Thunder, Acid, Radiant, Force, Psychic | none                   | n/a            | n/a                                          | n/a    | No base-game touch spell. Use the Shocking Grasp body animation plus another element's hand/target VFX (see Mixing). |

VFX fields:

| Entry                  | PrepareEffect                          | CastEffect                             | TargetEffect                           | Prepare / PrepareLoop sound                                                                        | Cast / Target sound                                                                                   |
| ---------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Target_ShockingGrasp` | `77241e8c-ae8d-4402-92d8-a871ce64d86f` | `10fc784a-4312-47a8-a6b8-6b529c646ac4` | `a3e2368b-f486-4cfc-b04a-b02e23383280` | `Spell_Prepare_Damage_Lightning_Gen_L1to3` / `…_Loop`                                              | `Spell_Cast_Damage_Lightning_ShockingGrasp_L0` / `Spell_Impact_Damage_Lightning_ShockingGrasp_L0`     |
| `Target_InflictWounds` | `ec80b3cd-29fd-40d2-a41a-b703db1b6f8e` | `7bce304f-a409-495e-a092-012b727b0914` | `1d00a392-5444-4533-b125-d4cafc7e496a` | `Spell_Prepare_Damage_Necrotic_Gen_L1to3` / `…_Loop`                                               | `Spell_Cast_Damage_Necrotic_InflictWounds_L1to3` / `Spell_Impact_Damage_Necrotic_InflictWounds_L1to3` |
| `Target_VampiricTouch` | `c4b28ad0-5d3b-4f66-9f33-0d7c82217257` | `4cab2089-4c14-44f6-9fe0-5421ec911552` | `f455729a-1c6d-4a9b-8a60-6a05ea057bb4` | `Spell_Prepare_Damage_Necrotic_ArmsOfHadar_L1to3` / `Spell_Loop_Damage_Necrotic_ArmsOfHadar_L1to3` | `Spell_Cast_Damage_Necrotic_VampiricTouch_L4to5` / `Spell_Impact_Damage_Necrotic_VampiricTouch_L4to5` |
| `Target_Contagion`     | `556fd141-698d-4c08-9322-ad155821260a` | `38776222-db33-4b53-9e23-ca3b47ab58cb` | `de333436-aa42-45cc-a3da-14277ca1df60` | `Spell_Prepare_Debuff_Contagion_L4to5` / `Spell_Loop_Debuff_Contagion_L4to5`                       | `Spell_Cast_Debuff_Contagion_L4to5` / `Spell_Impact_Debuff_Contagion_L4to5`                           |

**Mixing for missing elements:** Target-type spells place their impact VFX in `TargetEffect`, so the touch base can take another element's single-target `TargetEffect`. Base-game evidence that effects are generic per element: `Target_CallLightning` reuses Shocking Grasp's exact `CastEffect` and `TargetEffect`. Candidate donors: Radiant `Target_SacredFlame` (`TargetEffect 78c8a29a-cd3d-40a2-ba01-41d0ec4ccd74`, `PrepareEffect be75ea00-f753-4d9e-ab04-4993691d099c`), Psychic `Target_DissonantWhispers` (`TargetEffect a0aee53a-d702-4901-9bb3-7cf08e214346`, `PrepareEffect 752219e2-351d-46ea-9448-3a714b3d3acc`), Necrotic `Target_Blight` (`TargetEffect 475c57b5-0822-4d84-b546-822a70333387`). Ranged-spell `TargetEffect`s may be tuned for a target standing far away. Check them in game.

**Gotchas:** the touch effects are melee-range effects; don't reuse them for ranged spells. Vampiric Touch's `PrepareSound` is borrowed from Arms of Hadar.

---

## 2. Beam (ranged spell attack)

There are two body animations and two kinds of projectile templates:

- **Bolt / orb:** `SPL_Somatic_Projectile_01` (hurl) with a trajectory that has `TrailFX` (a travelling projectile).
- **Ray:** `SPL_Somatic_Beam_01` with a trajectory that has `BeamFX` (an instant ray).

Both use `SpellType "Projectile"`, `ProjectileCount "1"` and `TargetRadius "18"`, with no `TargetEffect`, because the impact is the trajectory's `ImpactFX`.

**Recommended neutral base (bolt):** `Projectile_ChromaticOrb_Acid` (Shared, `Spell_Projectile.txt`). The other five orbs inherit its `SpellAnimation` and override only `PrepareEffect`, `CastEffect`, `Trajectories` and `CastSound`. Those four fields are exactly the per-element swap set.

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;38cdb41c-2eec-4e03-bb31-83cff0346c35,,;85414f5f-b448-4dda-9370-1b6c4b38b561,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
```

**Recommended neutral base (ray):** `Projectile_EldritchBlast` / `Projectile_RayOfFrost`. Both use the same `SpellAnimation`:

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;cd5e5d4a-38e1-4d4d-b346-3fbc1e4c3c90,,;141f48d9-9615-496a-8737-9240f0dba60d,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
```

### Bolt / orb candidates (hurl animation)

| Element   | Base entry                          | Display name             | Looks like           | Conf. | Notes                                                               |
| --------- | ----------------------------------- | ------------------------ | -------------------- | ----- | ------------------------------------------------------------------- |
| Fire      | `Projectile_FireBolt`               | Fire Bolt                | Hurled mote of fire  | High  | Cleanest fire bolt.                                                 |
| Fire      | `Projectile_ChromaticOrb_Fire`      | Chromatic Orb: Fire      | Hurled fire orb      | High  | Creates a fire surface (`CreateSurface(2,2,Fire)`).                 |
| Cold      | `Projectile_ChromaticOrb_Cold`      | Chromatic Orb: Cold      | Hurled ice orb       | High  |                                                                     |
| Lightning | `Projectile_ChromaticOrb_Lightning` | Chromatic Orb: Lightning | Hurled lightning orb | High  |                                                                     |
| Thunder   | `Projectile_ChromaticOrb_Thunder`   | Chromatic Orb: Thunder   | Hurled thunder orb   | High  | The only base thunder projectile for players.                       |
| Acid      | `Projectile_ChromaticOrb_Acid`      | Chromatic Orb: Acid      | Hurled acid orb      | High  |                                                                     |
| Acid      | `Projectile_AcidArrow`              | Melf's Acid Arrow        | Green acid arrow     | High  |                                                                     |
| Poison    | `Projectile_ChromaticOrb_Poison`    | Chromatic Orb: Poison    | Hurled poison orb    | High  |                                                                     |
| Radiant   | `Projectile_GuidingBolt`            | Guiding Bolt             | Bright radiant bolt  | High  | `SpellStyleGroup Class`.                                            |
| Force     | `Projectile_MagicMissile`           | Magic Missile            | Glowing magic darts  | High  | Two trajectories, `AmountOfTargets 3`; reset for single-target use. |

| Entry                               | PrepareEffect                          | CastEffect                             | Trajectories → TrailFX / ImpactFX                                                                                                           | CastSound                                                 |
| ----------------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `Projectile_FireBolt`               | `c88e9cfa-df92-477a-ae75-cbfb932350b4` | `e235ca47-1bf5-4587-9475-cf191b6005f9` | `792ba497-a6ea-46bc-81cb-deb78e4dd9d3` → `VFX_Projectiles_Damage_Fire_FireBolt_Projectile_01` / `…_Impact_01`                               | `Spell_Cast_Damage_Fire_FireBolt_L1to3`                   |
| `Projectile_ChromaticOrb_Fire`      | `25fc6c31-fc26-497a-af6d-ef816a82be3c` | `3911e604-b850-43da-baa6-816ca49aa823` | `02038395-3092-4580-a119-0e5fd1a650ee` → `VFX_Projectiles_Damage_Fire_ChromaticOrb_*`                                                       | `Spell_Cast_Damage_Fire_ChromaticOrbFire_L1to3`           |
| `Projectile_ChromaticOrb_Cold`      | `cc7c02e9-b4f2-4c4d-bb4a-7526d7bef885` | `31fdeb9c-f917-4fc5-a0ac-93993a17cab4` | `32fab210-8c88-4fe2-a33c-ade6a9c880b7` → `VFX_Projectiles_Damage_Cold_ChromaticOrb_*`                                                       | `Spell_Cast_Damage_Ice_ChromaticOrbIce_L1to3`             |
| `Projectile_ChromaticOrb_Lightning` | `a0aead53-5047-4b0f-a31f-ecc89e5599c0` | `fa7b3b8f-3187-45c2-9895-f1ce4c432679` | `7a2eea92-5a51-408d-ac76-c45098c87d93` → `VFX_Projectiles_Damage_Lightning_ChromaticOrb_*`                                                  | `Spell_Cast_Damage_Lightning_ChromaticOrbLightning_L1to3` |
| `Projectile_ChromaticOrb_Thunder`   | `db5705a1-824d-42a3-8d09-2352b9cd4af9` | `2b284468-04a1-4730-a5c0-8ce54afbd937` | `c7cd4b0a-2b2e-47ae-a4e8-849ad5d448f8` → `VFX_Projectiles_Damage_Thunder_ChromaticOrb_*`                                                    | `Spell_Cast_Damage_Thunder_ChromaticOrbThunder_L1to3`     |
| `Projectile_ChromaticOrb_Acid`      | `17173dd6-e330-4769-b6bd-d757689e7f9a` | `eb96a8c6-37b4-4a13-a622-034a1dcbee60` | `f77c14be-cc25-40d6-a7dd-99b2e0a2df1c` → `VFX_Projectiles_Damage_Acid_ChromaticOrb_*`                                                       | `Spell_Cast_Damage_Acid_ChromaticOrbAcid_L1to3`           |
| `Projectile_AcidArrow`              | `41193b01-e0c2-4945-ba40-7c3464b71bc0` | `53ceb907-6389-4e52-a459-7536665f7e2b` | `45e6cc9f-7ec9-4e1b-aa2f-95568173ed40` → `VFX_Projectiles_Damage_Acid_AcidArrow_Projectile_01` / `VFX_Projectiles_MelfsAcidArrow_Impact_01` | `Spell_Cast_Damage_Acid_MelfsAcidArrow_L1to3`             |
| `Projectile_ChromaticOrb_Poison`    | `92a96bf8-28c7-4565-8ceb-7cd02978b1ee` | `ecd2a765-5888-42bc-bc88-7bb2303e82b7` | `8c7bb016-4706-45b0-bcf4-5b59011ced12` → `VFX_Projectiles_Damage_Poison_ChromaticOrb_*`                                                     | `Spell_Cast_Damage_Poison_ChromaticOrbPoison_L1to3`       |
| `Projectile_GuidingBolt`            | `51422dfb-bc78-42aa-8c63-67e17535d77e` | `79a465b8-6054-47f8-92e4-9c340f96dd77` | `c63c4527-1bdf-4635-ad59-7d7e2f666fa3` → `VFX_Projectiles_Damage_Radiant_GuidingBolt_*`                                                     | `Spell_Cast_Damage_Radiant_GuidingBolt_L1to3`             |
| `Projectile_MagicMissile`           | `f9785481-e126-4499-b00e-f36fa02cd196` | `655f8b6b-f392-4c5d-8d74-d2a9df5f8f9d` | `348013df-7958-4ca9-ac9f-80337e054bee,7bff57fa-fd21-4ab3-9384-83fb14237690` → `VFX_Projectiles_Force_MagicMissile_*` (first)                | `Spell_Cast_Damage_Force_MagicMissile_L1to3`              |

### Ray candidates (beam animation)

| Element                | Base entry                 | Display name    | Looks like                                  | Conf.  | Notes                                                                                                                                                                                                               |
| ---------------------- | -------------------------- | --------------- | ------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Force                  | `Projectile_EldritchBlast` | Eldritch Blast  | Crackling purple force beam                 | High   | `AmountOfTargets` scales with level; reset. `SpellStyleGroup Class`.                                                                                                                                                |
| Cold                   | `Projectile_RayOfFrost`    | Ray of Frost    | Pale blue freezing ray                      | High   | No `PrepareSound`.                                                                                                                                                                                                  |
| Fire                   | `Projectile_ScorchingRay`  | Scorching Ray   | Fiery ray                                   | High   | `AmountOfTargets 3`; reset.                                                                                                                                                                                         |
| Poison                 | `Projectile_RayOfSickness` | Ray of Sickness | Sickly green ray                            | High   |                                                                                                                                                                                                                     |
| Lightning              | `Projectile_WitchBolt`     | Witch Bolt      | Lightning beam that latches onto the target | High   | Concentration + `WITCH_BOLT` status + `ConcentrationSpellID Shout_WitchBolt_Activate`. Its trajectory is the generic `VFX_Projectile_Spell_ProjectileBeam_Lightning_01`, so reuse only the trajectory and hand VFX. |
| Force                  | `Projectile_Disintegrate`  | Disintegrate    | Green disintegration ray                    | High   | Different gesture (`SPL_Somatic_Target_Point_01`, slots 2/3 `1063ac71-be5e-435e-875d-78718d123a1f` / `d0b99285-a55a-44e6-9e46-b30daac9569c`).                                                                       |
| Necrotic               | `Target_ChillTouch`        | Bone Chill      | n/a                                         | Medium | `SpellType Target` (not Projectile), `SPL_Somatic_Target_02`, impact via `TargetEffect`. No ray, so it doesn't fit a Projectile base.                                                                               |
| Psychic, Radiant (ray) | none                       | n/a             | n/a                                         | n/a    | No ray in the base game. Radiant: use the Guiding Bolt bolt. Psychic: see Unverified.                                                                                                                               |

| Entry                      | PrepareEffect                          | CastEffect                             | Trajectories → BeamFX / ImpactFX                                                                                                | CastSound                                      |
| -------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `Projectile_EldritchBlast` | `cb1c210a-6674-4184-a61c-fcc172b3667e` | `8c57a806-472f-4d78-8226-0bba510103bd` | `3eaf2c46-46a9-4b52-8e05-fae7dc4e548b` → `VFX_Spells_Cast_Warlock_ProjectileBeam_EldritchBlast_Beam_01` / `…_Impact_01`         | `Spell_Cast_Damage_Force_EldritchBlast_L1to3`  |
| `Projectile_RayOfFrost`    | `ee97e6e4-90a1-4181-b7fa-f6fe8b2af2d0` | `f3d3763c-1cbb-4d7a-94da-d9f703b7d67a` | `47ac1e9a-3b62-4010-bde9-0dc602edd114` → `VFX_Beams_Cold_RayOfFrost_Beam_01` / `…_Impact_01`                                    | `Spell_Cast_Damage_Ice_RayOfFrost_L0`          |
| `Projectile_ScorchingRay`  | `c88e9cfa-df92-477a-ae75-cbfb932350b4` | `4481fb37-77c2-4b70-8675-01638932c01b` | `76dc68a0-5bc5-4ffc-be02-547f690af36b` → `VFX_Spells_Cast_Damage_Fire_ProjectileMultiple_Scorching_Ray_Beam_01` / `…_Impact_01` | `Spell_Cast_Damage_Fire_ScorchingRay_L0`       |
| `Projectile_RayOfSickness` | `61249cfa-bb68-4fd4-9517-b527fe7dbdce` | `27d54d30-6c5a-485e-bef8-b7be656ec00c` | `781dbc16-4d57-4296-95f5-d07410c8a51b` → `VFX_Beams_Poison_RayOfSickness_Beam_01` / `…_Impact_01`                               | `Spell_Cast_Damage_Poison_RayOfSickness_L1to3` |
| `Projectile_WitchBolt`     | `77241e8c-ae8d-4402-92d8-a871ce64d86f` | `6f4ad0bd-c5ce-4350-9865-c0ef858fd444` | `f3e80d36-e158-4e4a-b79b-07e5d794ae32` → `VFX_Spells_Cast_Damage_Lightning_ProjectileBeam_Beam_01` / `…_Impact_01`              | `Spell_Cast_Damage_Lightning_WitchBolt_L1to3`  |
| `Projectile_Disintegrate`  | `5a90f50d-c9ae-47f3-8dd3-3054ee4a410a` | `ced71f50-d27c-47c2-b816-5a3ed78607fe` | `499eff0a-d2d5-4ab0-aeff-96c08283ca99` → `VFX_Beam_Target_Disintegrate_01` / `…_Impact_01`                                      | `Spell_Cast_Damage_Disintegrate`               |

**Mixing:** a trajectory works with either body animation. Ray `BeamFX` templates look intended for the Beam gesture, and `TrailFX` templates for the hurl gesture. Keep `PrepareEffect`/`CastEffect` from the same spell as the trajectory, so the hand glow matches the projectile.

**Gotchas:** `Projectile_ProduceFlame_Hurl` has three trajectories and depends on the Produce Flame status. `Projectile_ChainLightning` (chain `Projectile_ChainLightning_Explosion`) and `Projectile_IceKnife` (AoE burst) carry extra mechanics.

---

## 3. Cone (saving throw)

Shape fields: `SpellType "Zone"`, `Shape "Cone"`, `Range` (length in m), `Angle`, an optional `FrontOffset`, and `SurfaceType "Sentinel"` (on every candidate). On Zones, `TargetEffect` plays on each affected target. Evidence: `Zone_BreathWeapon_Cold` (range 5) reuses Cone of Cold's `TargetEffect 7d30207d-…` (range 9). The cone itself presumably lives in `CastEffect`.

**Recommended neutral base:** `SPL_Somatic_Cone_01` taken from `Zone_ConeOfCold` (SharedDev, `Spell_Zone.txt`). Thunderwave uses the same gesture.

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;5e7e63e1-0e69-46e7-ade7-fe3dadcc9184,,;e9ad50df-e7f1-43a0-b782-4c08f92b0f5a,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
data "Shape" "Cone"
data "Range" "9"
data "Angle" "60"
```

Alternative gesture: Burning Hands' two-hand spray, `SPL_Somatic_Beam_2HandCone_01` (slots 2/3 `d30d2b40-c45a-45bd-94d7-9b2baaf0f77b` / `a601b33c-5320-455d-b4d4-74d6dc35b757`).

| Element                          | Base entry                                                                                 | Display name                                  | Looks like                                      | Conf.  | Notes                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------- | ----------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fire                             | `Zone_BurningHands`                                                                        | Burning Hands                                 | Sheet of flame fanning from both hands          | High   | `Range 5`, `Angle 60`, `FrontOffset -2`. Ignites the ground.                                                                                                                                 |
| Cold                             | `Zone_ConeOfCold`                                                                          | Cone of Cold                                  | Freezing blast in a cone                        | High   | `Range 9`, `Angle 60`, no `FrontOffset`. Freezes/douses surfaces.                                                                                                                            |
| Thunder                          | `Zone_Thunderwave`                                                                         | Thunderwave                                   | Thunder wave pushing out in front of the caster | High   | **Not a cone and not self-centred:** `Shape "Square"`, `Base 5`, `Range 5` (a 5×5 m area in front). Has `Force(8, OriginToTarget)`. Reuse its VFX for a short wide cone, or keep the square. |
| Non-elemental                    | `Zone_ColorSpray`                                                                          | Colour Spray                                  | Prismatic burst of colours                      | High   | Control prepare slots (`554a18f7…` / `22dfbbf4…` / `5bfbe9f9…`), no `SpellRoll`; applies `COLOR_SPRAY`. Possible Force/Psychic stand-in.                                                     |
| Fire / Cold / Poison / Radiant   | `Zone_BreathWeapon_Fire_Cone` / `_Cold` / `_Poison`, `Zone_StarryForm_Dragon_BreathWeapon` | Fire / Frost / Poison Breath, Dazzling Breath | Dragonborn-style breath                         | Medium | Body animation is `SPL_BreathWeapon_01` (not a hand cast), so the VFX probably originates at the mouth. VFX only, after an in-game check.                                                    |
| Psychic                          | `Zone_MindBlast_MindFlayer`                                                                | Mind Blast                                    | n/a                                             | Medium | Creature `CMBT_Skill_MindBlast_01` animation (not usable on humanoids). VFX only: `CastEffect 036c62a1-36dc-41d8-bc58-14f6ddf8bfb6`, `TargetEffect a9cafd50-d3a0-4c55-9cc6-2c088c17df5f`.    |
| Lightning, Acid, Necrotic, Force | none                                                                                       | n/a                                           | n/a                                             | n/a    | No hand-cast cone. Acid/Lightning breaths are line-shaped (see Line).                                                                                                                        |

| Entry                                           | PrepareEffect                          | CastEffect                             | TargetEffect                           | Sounds                                                                                                                             |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Zone_BurningHands`                             | `fab371de-227d-4fde-aad6-868ae34c36da` | `5438d3f5-6041-432d-9708-be99fac223ae` | `a4786ee9-eb7c-4d0d-aaa9-9a637d9eaeaf` | Prepare `TMP_Silence`; `Spell_Cast_Damage_Fire_BurningHands_L1to3` / `Spell_Impact_Damage_Fire_BurningHands_L1to3`                 |
| `Zone_ConeOfCold`                               | `f4aab3ad-a4ad-48e1-9052-3808e2b65981` | `043b39c7-a30a-4b81-bc37-404e2ccc8c66` | `7d30207d-4c3f-4f01-8e50-aaff803e1992` | `Spell_Cast_Damage_Ice_ConeOfCold_L4to5` / `Spell_Impact_Damage_Ice_ConeOfCold_L4to5`                                              |
| `Zone_Thunderwave`                              | `2af907e1-127c-4c83-a117-af18f211c59d` | `9c6f07ae-dd92-4e02-aa30-730644cd0d1d` | `154802bd-3dae-4bdc-9889-4addfdc0ca57` | `Spell_Prepare_Damage_Thunder_Gen_L1to3` / `Spell_Loop_Damage_Thunder_Gen_L1to3`; `Spell_Cast_Damage_Thunder_Thunderwave_L1to3_01` |
| `Zone_ColorSpray`                               | `2fa6b127-6f8a-4150-8be6-6f62b7a85911` | `bdb57e34-f30a-4369-b337-77f93933cf71` | `48d608a9-af9e-40e3-a978-e460c8dd3a95` | `Spell_Prepare_Control_Gen_L1to3_01` / `…_Loop`; `Spell_Cast_Debuff_ColorSpray_L1to3`                                              |
| `Zone_BreathWeapon_Fire_Cone`                   | `a6389f1d-b548-41f0-b236-62172c1dab04` | `855a50f5-6ef5-4a32-a8e1-a83273176c9a` | `53412dd1-8066-4860-a2ae-b27e77bfdab5` | `Spell_*_Damage_BreathWeapon_Fire`                                                                                                 |
| `Zone_BreathWeapon_Cold`                        | `d291fd4a-3ab4-4ea5-b321-5afb704da2e8` | `74e18f13-510e-4f09-a8da-a21e47a5d06d` | `7d30207d-4c3f-4f01-8e50-aaff803e1992` | `Spell_*_Damage_BreathWeapon_Cold`                                                                                                 |
| `Zone_BreathWeapon_Poison`                      | `3a7adcc2-5545-4359-8faa-d07152fcfdfb` | `334876ed-be5d-43d4-85db-c143c393e5ac` | `41c997d7-a298-482c-befb-bdedc4c78d3e` | `Spell_*_Damage_BreathWeapon_Poison`                                                                                               |
| `Zone_StarryForm_Dragon_BreathWeapon` (GustavX) | `bddd5f51-494f-4a20-9d2e-d0e30d62a923` | `ed62b5a8-2589-46a7-8778-52efcebcbe34` | `eee55347-697f-41fb-9f3a-52ffc419c51c` | inherited from Acid Breath                                                                                                         |

**Gotchas:** the cone `CastEffect` is probably authored for its spell's range (5 m for Burning Hands, 9 m for Cone of Cold). Pair a range with a donor of the same range. Burning Hands and Colour Spray use `FrontOffset -2`; Cone of Cold doesn't set it.

---

## 4. Line (saving throw)

Shape fields: `SpellType "Zone"`, `Shape "Square"`, `Base` (width) and `Range` (length).

**Recommended neutral base:** `Zone_LightningBolt` (SharedDev, `Spell_Zone.txt`). It uses the ray gesture `SPL_Somatic_Beam_01` (same `SpellAnimation` as Eldritch Blast, above) with `Base "2"`, `Range "30"`, `FrontOffset "-2"`. The line visual is a `BeamEffect` plus a per-target `HitEffect`.

| Element                                         | Base entry                                             | Display name                   | Looks like                            | Conf.  | Notes                                                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------ | ------------------------------ | ------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lightning                                       | `Zone_LightningBolt`                                   | Lightning Bolt                 | Straight lightning bolt from the hand | High   | Clean: no statuses or surfaces.                                                                                                                                       |
| Radiant                                         | `Zone_Sunbeam`                                         | Sunbeam                        | Beam of sunlight from the caster      | High   | `SPL_Somatic_Beam_2HandCone_01` gesture, `Base 2`, `Range 18`. Concentration + `SUNBEAM_OWNER` (recast via `Zone_Sunbeam_Recreate`) + `SUNBEAM` blind; take VFX only. |
| Acid / Lightning / Fire                         | `Zone_BreathWeapon_Acid` / `_Lightning` / `_Fire_Line` | Acid / Lightning / Fire Breath | Dragonborn breath line                | Medium | Breath body anim; `Base 2`, `Range 5`. VFX only, after an in-game check.                                                                                              |
| Air (thunder-ish)                               | `Zone_GustOfWind`                                      | Gust of Wind                   | n/a                                   | Medium | Control prepare slots, `Base 3`, `Range 12`, `FrontOffset 1`. Utility spell with no damage type.                                                                      |
| Cold, Thunder, Poison, Necrotic, Psychic, Force | none                                                   | n/a                            | n/a                                   | n/a    | No hand-cast line. See Unverified for borrowing a `BeamEffect`.                                                                                                       |

| Entry                         | PrepareEffect                          | CastEffect                             | Beam / Hit / Target effect                                                                             | Sounds                                                                                                                                                      |
| ----------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Zone_LightningBolt`          | `77241e8c-ae8d-4402-92d8-a871ce64d86f` | `a6aab94c-e0b5-4cbe-81cb-53ff6b1a662a` | `BeamEffect 6a1dbffa-77da-4362-bcad-a035db12aeec`, `HitEffect f2ca2970-0882-412b-9c84-033ac7160ed7`    | `Spell_Prepare_Damage_LightningBolt_L5`, `Spell_Loop_Damage_LightningBolt_L5`, `Spell_Cast_Damage_LightningBolt_L5`, `Spell_Impact_Damage_LightningBolt_L5` |
| `Zone_Sunbeam`                | `bb817069-1b71-4b63-959c-b85e03a492eb` | `2ef28b19-d0cc-4260-8dc5-b1905c116add` | `BeamEffect 94cab8bc-58f3-450d-8138-c1852ce28ee7`, `TargetEffect ddc1430f-4a0d-42c3-9ac8-ec4c3deaed35` | `Spell_{Prepare,Loop,Cast,Impact}_Damage_Radiant_Sunbeam_L6to8`; `SpellSoundMagnitude Big`                                                                  |
| `Zone_BreathWeapon_Acid`      | `813f3837-a027-49f6-8ab8-06917d2f80d3` | `dbb69154-0834-4ae7-b438-b831ba7cab45` | `TargetEffect fa3eaf23-5a9a-47a0-bc24-eb03d85d4d7a`                                                    | `Spell_*_Damage_BreathWeapon_Acid`                                                                                                                          |
| `Zone_BreathWeapon_Lightning` | `f3b75f38-8529-4da8-a3be-935d75ba3525` | `72ee0212-de05-4231-8036-602859ac5f2b` | `TargetEffect 15947330-096e-488e-bec2-1086195d0498`                                                    | `Spell_*_Damage_BreathWeapon_Lightning`                                                                                                                     |
| `Zone_BreathWeapon_Fire_Line` | `a6389f1d-b548-41f0-b236-62172c1dab04` | `bfe351bd-a007-4302-bb7a-9d2e98ecb3b6` | `TargetEffect 53412dd1-8066-4860-a2ae-b27e77bfdab5`                                                    | `Spell_*_Damage_BreathWeapon_Fire`                                                                                                                          |
| `Zone_GustOfWind`             | `2af907e1-127c-4c83-a117-af18f211c59d` | `f0fc3adc-db50-4a8d-bd30-904902cbefbd` | `TargetEffect 766d4d52-d6a1-4efd-b37b-bd1496718e49`                                                    | `Spell_Cast_Control_GustOfWind_L1to3`, `VocalComponentSound Vocal_Component_Wind`                                                                           |

**Gotchas:** this is the thinnest delivery. Only lightning and radiant have a hand-cast line. Lightning Bolt is level 3 and Sunbeam level 6, so their sounds and VFX are high-tier.

---

## 5a. Sphere: targeted point

There are two styles:

- **Thrown:** `SpellType "Projectile"` with `AreaRadius` + `ExplodeRadius`. The projectile flies, then bursts through its trajectory `ImpactFX` and/or `HitEffect`.
- **Appears at the point:** `SpellType "Target"` with `AreaRadius` and a `PositionEffect` played at the target point.

**Recommended neutral base (appears at point):** `Target_Shatter` (Shared, `Spell_Target.txt`). `SPL_Somatic_Target_StrikeVertical_01`, `AreaRadius "3"`, `TargetRadius "18"`, plus `PositionEffect`. Six base spells share this gesture, which makes it the most reused AoE body animation.

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;39daf365-ec06-49a8-81f3-9032640699d7,,;5c400e93-0266-499c-a2e1-75d53358460f,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
```

**Recommended neutral base (thrown):** `Projectile_Fireball` / `Projectile_AcidSplash`. Both use the hurl `SpellAnimation` shown in section 2.

| Element                | Base entry                       | Display name              | Looks like                                     | Conf.  | Notes                                                                                                                                                       |
| ---------------------- | -------------------------------- | ------------------------- | ---------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fire                   | `Projectile_Fireball`            | Fireball                  | Bead of fire streaks to the point and explodes | High   | `AreaRadius/ExplodeRadius 4`; impact VFX is named `…Fireball_4m_Impact_01`. Ignites surfaces.                                                               |
| Thunder                | `Target_Shatter`                 | Shatter                   | Thunderous burst at the target point           | High   | `AreaRadius 3`. No surfaces or statuses.                                                                                                                    |
| Acid                   | `Projectile_AcidSplash`          | Acid Splash               | Acid bubble thrown that bursts                 | High   | `AreaRadius/ExplodeRadius 2`. Cantrip-tier.                                                                                                                 |
| Cold                   | `Projectile_IceKnife`            | Ice Knife                 | Thrown ice shard that shatters                 | High   | `SPL_Somatic_Projectile_ThrowVertical_01`; `ExplodeRadius 2`; piercing hit + AoE cold; creates an ice surface.                                              |
| Cold                   | `Target_IceStorm`                | Ice Storm                 | Hail pounding the area                         | High   | `AreaRadius 6`; bludgeoning + cold; ice surface.                                                                                                            |
| Radiant (+fire)        | `Target_FlameStrike`             | Flame Strike              | Column of divine fire from above               | High   | `AreaRadius 3`; deals both Fire and Radiant.                                                                                                                |
| Lightning              | `Target_CallLightning`           | Call Lightning            | Bolt from a storm cloud                        | High   | Concentration + `CALL_LIGHTNING_TECHNICAL` (cloud and recasts) + electrify; take `PositionEffect` only. `CastEffect`/`TargetEffect` equal Shocking Grasp's. |
| Necrotic               | `Target_CircleOfDeath`           | Circle of Death           | n/a                                            | Medium | `AreaRadius 9`. No extra machinery. Level 6 visuals.                                                                                                        |
| Cold (large)           | `Projectile_FreezingSphere_Hurl` | Otiluke's Freezing Sphere | n/a                                            | Medium | `SPL_Somatic_Projectile_ThrowHorizontal_01`, `ExplodeRadius 6`; `Temporary` flag, container child of `Target_FreezingSphere`.                               |
| Poison, Psychic, Force | none                             | n/a                       | n/a                                            | n/a    | No instant point burst. Cloudkill and Stinking Cloud are lingering clouds, and Glyph of Warding places a trap.                                              |

| Entry                            | PrepareEffect                          | CastEffect                             | Hit / Target / Position                                                                                    | Trajectories → ImpactFX                                                                                                | Sounds                                                                                                                                             |
| -------------------------------- | -------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Projectile_Fireball`            | `fdbf8e88-c3a5-4151-a81d-429985de422c` | `69aaec35-fb5f-489e-a4cc-47310f4377e9` | `HitEffect 41de42e1-56d0-4336-8b44-99fc38281525`                                                           | `f5855e43-2e8f-4971-b8c2-7faa36e3381b` → `VFX_Projectiles_Fireball_4m_Impact_01` (trail `VFX_Projectiles_Fireball_01`) | `Spell_Cast_Damage_Fireball_L5`                                                                                                                    |
| `Target_Shatter`                 | `2af907e1-127c-4c83-a117-af18f211c59d` | `ee3c85ae-0078-4223-9345-c2594535d1f2` | `PositionEffect 326e77b8-3951-4507-b42a-838533b274e2`                                                      | n/a                                                                                                                    | `Spell_Prepare_Damage_Thunder_Gen_L1to3` / `Spell_Loop_…`; `Spell_Cast_Damage_Thunder_Shatter_L1to3` / `Spell_Impact_Damage_Thunder_Shatter_L1to3` |
| `Projectile_AcidSplash`          | `41193b01-e0c2-4945-ba40-7c3464b71bc0` | `3d48b43d-1f17-4947-aa43-c142288d3f29` | n/a                                                                                                        | `2e9faa4c-79d7-4dc2-ba5f-5c7c4c203496` → `VFX_Projectiles_Damage_Acid_AcidSplash_Impact_01`                            | `Spell_Prepare_Damage_Acid_Gen_L1to3`; `Spell_Cast_Damage_Acid_AcidSplash_L1to3`                                                                   |
| `Projectile_IceKnife`            | `ee97e6e4-90a1-4181-b7fa-f6fe8b2af2d0` | `5c953997-0342-4865-bec2-414dccbd4588` | n/a                                                                                                        | `9a2a98bc-91aa-44fe-8c20-bc63264547a2` → `VFX_Projectile_IceKnife_Impact_01`                                           | `Spell_Cast_Damage_IceKnife_L1to3`                                                                                                                 |
| `Target_IceStorm`                | `f4aab3ad-a4ad-48e1-9052-3808e2b65981` | `5600d296-764d-43f8-b781-2bfcd6cf7312` | `HitEffect 20891751-3bd8-40f4-93f4-fc0650fe0183`, `PositionEffect 19a834a8-a378-4d0f-90e0-b8b9de1dc36c`    | n/a                                                                                                                    | `Spell_Cast_Damage_IceStorm_L4to5`                                                                                                                 |
| `Target_FlameStrike`             | `f2cc8572-ef49-414a-bc5d-0002e9f9fae3` | `bcdbef29-f309-4d72-b12b-aa264e676786` | `TargetEffect 02511b69-2ccd-4fa6-a251-b4ee3437bcf0`, `PositionEffect 5e97b8fc-680a-4155-b105-948be46f0f26` | n/a                                                                                                                    | `Spell_{Prepare,Loop,Cast,Impact}_Damage_FlameStrike_L4to5`                                                                                        |
| `Target_CallLightning`           | `77241e8c-ae8d-4402-92d8-a871ce64d86f` | `10fc784a-4312-47a8-a6b8-6b529c646ac4` | `TargetEffect a3e2368b-f486-4cfc-b04a-b02e23383280`, `PositionEffect de5e4e60-e2b7-44f4-aca8-c11390b4cc48` | n/a                                                                                                                    | `Spell_Cast_Damage_Lightning_CallLightning_L1to3` / `Spell_Impact_…`                                                                               |
| `Target_CircleOfDeath`           | `ec80b3cd-29fd-40d2-a41a-b703db1b6f8e` | `d97c5b65-eccd-4b54-a665-64539e7924bf` | `TargetEffect 204e8d29-f363-4781-b117-ab3944ce5139`, `PositionEffect 051cdc72-08e5-4684-82ba-1d23fb8e219b` | n/a                                                                                                                    | `Spell_Cast_Damage_Necrotic_CircleofDeath_L6to8` / `Spell_Impact_…`                                                                                |
| `Projectile_FreezingSphere_Hurl` | `f4aab3ad-a4ad-48e1-9052-3808e2b65981` | `842f3fd6-e2a8-4cf9-86c3-03217df99c07` | n/a                                                                                                        | `cd84e650-f83e-494c-be3d-57fb4f216ff1` → `VFX_Projectiles_FreezingSphere_Impact_01`                                    | `Spell_Cast_Damage_Ice_FreezingSphereLaunch_L6to8`                                                                                                 |

**Mixing:** the Shatter body animation pairs naturally with the `PositionEffect` of Ice Storm, Flame Strike, Call Lightning and Circle of Death, because all of them share the gesture. For the thrown style, Fireball, Acid Splash and every Chromatic Orb share the hurl gesture. A Chromatic Orb trajectory could therefore carry a burst, but orb impacts are sized for a single target.

**Gotchas:** impact and position VFX are probably fixed-size (Fireball's is literally named "4m"). Keep the radius close to the donor's, and choose the donor by radius as well as element.

---

## 5b. Sphere: centred on self

`SpellType "Shout"` with `AreaRadius` and no `TargetRadius`. `TargetEffect` plays on each creature hit.

**Recommended neutral base:** `Shout_ArmsOfHadar` (Shared, `Spell_Shout.txt`). `SPL_Somatic_Aoe_Rise_01` with Damage prepare slots, `AreaRadius "3"`. It's the only player damage Shout with the standard Arcane_Damage prepare family. In this repo, `WoWDeathKnight/.../Spells.txt` `Shout_ArmsOfHadar_DK` already reuses it through `using`.

```text
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;7abe77ed-9c77-4eac-872c-5b8caed070b6,,;cb171bda-f065-4520-b470-e447f678ba1f,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
```

| Element                                             | Base entry                                    | Display name                         | Looks like                                | Conf.  | Notes                                                                                                                                                                                |
| --------------------------------------------------- | --------------------------------------------- | ------------------------------------ | ----------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Necrotic                                            | `Shout_ArmsOfHadar`                           | Arms of Hadar                        | Dark tentacles erupting around the caster | High   | Also applies `ARMS_OF_HADAR` (no reactions); `TargetConditions` excludes self.                                                                                                       |
| Necrotic / Radiant                                  | `Shout_DestructiveWave_Necrotic` / `_Radiant` | Destructive Wave: Necrotic / Radiant | n/a                                       | Medium | `SPL_Somatic_Aoe_01` with **Buff** prepare slots (`03496c4a…`/`a9682ef9…`/`32fb4d91…`); `AreaRadius 9`; deals Thunder + element and knocks prone; container `Shout_DestructiveWave`. |
| Radiant                                             | `Shout_RadianceOfTheDawn`                     | Radiance of the Dawn                 | n/a                                       | Medium | Cleric Channel Divinity body anim (`SPL_Cleric_RadianceOfTheDawn_01`); `AreaRadius 9`; adds Daylight surface. VFX only.                                                              |
| Thunder                                             | none                                          | n/a                                  | n/a                                       | n/a    | Thunderwave is a forward square, not self-centred (section 3). Thunderclap isn't in the base game.                                                                                   |
| Fire, Cold, Lightning, Acid, Poison, Psychic, Force | none                                          | n/a                                  | n/a                                       | n/a    | No base-game player self-burst.                                                                                                                                                      |

| Entry                            | PrepareEffect                          | CastEffect                             | TargetEffect                           | Sounds                                                                                                                                 |
| -------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Shout_ArmsOfHadar`              | `80a4c9a2-af28-4ba2-bcab-082c9d2ee0e4` | `104d98d3-1402-4fce-bab8-14df357d660e` | `63def50f-b1fa-4394-81f6-539880d4e8a9` | `Spell_Cast_Damage_Necrotic_ArmsOfHadar_L1to3` / `Spell_Impact_Damage_Necrotic_ArmsOfHadar_L1to3`                                      |
| `Shout_DestructiveWave_Necrotic` | `7e42016a-29f9-4922-908b-dbf010dff168` | `eff14e27-89fd-4e98-a479-dceb59d82aae` | `b3d81cea-94b9-4c91-89ec-385a481943d3` | `Spell_Prepare_ClericSummon_Gen` / `Spell_Loop_ClericSummon_Gen`; `Spell_Cast_Cleric_DestructiveWaveNecrotic_L4to5` / `Spell_Impact_…` |
| `Shout_DestructiveWave_Radiant`  | `7e42016a-29f9-4922-908b-dbf010dff168` | `9f632984-2fe6-463c-9cbf-4a927ee5dc5e` | `27d84519-fba4-4840-90b2-be116ee4f32f` | `Spell_Cast_Cleric_DestructiveWaveRadiant_L4to5` / `Spell_Impact_…`                                                                    |
| `Shout_RadianceOfTheDawn`        | `33d4ba61-8c76-4138-ac49-c33d279fb9c9` | `11b177e1-ccd8-495d-ad9a-5547a138f540` | `78ab57f2-edce-4697-8be4-7bf7c2e76f92` | `Action_Cast_RadianceOfTheDawn` / `Action_Impact_RadianceOfTheDawn`                                                                    |

**Gotchas:** this is the weakest delivery. Only necrotic has a clean, low-level, hand-cast option. For other elements, the practical route is the Arms of Hadar body animation plus each element's hand `PrepareEffect`/`CastEffect` and per-target `TargetEffect`, with no area-wide burst. Alternatively, build a self-centred `Target` spell around a point-AoE `PositionEffect`. Both are unverified.

---

## 6. Remote (effect appears on the target)

`SpellType "Target"`, `TargetRadius "18"` (some use 9), with no `Trajectories` and no `BeamEffect`. The caster gestures (`PrepareEffect`/`CastEffect` on the hands), then `TargetEffect` plays on each target. Some spells add a `PositionEffect` at the picked point. That makes `TargetEffect` (plus `TargetSound`) the element-specific field on the target. These spells don't use `HitEffect`; among the candidates it appears only on Zone/Projectile/AoE spells such as Lightning Bolt, Fireball and Ice Storm.

**Recommended neutral base:** the `SPL_Somatic_Target_01` gesture from `Target_Blight` (SharedDev, `Spell_Target.txt`). It has Damage prepare slots, and the same string appears on `Target_HellishRebuke` (Shared). Hex, Hold Monster and Phantasmal Killer use the same slot 2/3 gesture with Debuff/Control prepare slots, so it's the most generic "point at a target" cast.

```text
data "SpellType" "Target"
data "SpellAnimation" "3ff87abf-1ea1-4c32-aadf-c822d74c7dc0,,;,,;ab7b6aac-b3c9-4918-8f17-f777a94dcb5e,,;57211a11-ed0b-46d7-9369-81df25a85df6,,;d8925ce4-d6d9-400c-92f5-ad772ef7f178,,;,,;eadedcce-d01b-4fbb-a1ae-d218f13aa5d6,,;,,;,,"
data "TargetRadius" "18"
```

Alternative gestures, all with Damage prepare slots: Dissonant Whispers' snap (`SPL_Somatic_Target_Snap_01`), Sacred Flame's downward strike (`SPL_Somatic_Target_StrikeVertical_01`, same string as Shatter in section 5a), and Bone Chill's `SPL_Somatic_Target_02`.

| Element | Base entry | Display name | Looks like | Conf. | Notes |
| --- | --- | --- | --- | --- | --- |
| Radiant | `Target_SacredFlame` | Sacred Flame | Radiant flame descending on the target | High | Dex save cantrip; no statuses. Strike-vertical gesture. |
| Necrotic | `Target_TollTheDead` | Toll the Dead | n/a | Medium | GustavX. Wis save; `SPL_Somatic_Aoe_01` with **Control** prepare slots; has a `PositionEffect` as well as a `TargetEffect`; Death-domain cleric sounds. |
| Necrotic | `Target_Blight` | Blight | Necrotic withering on the target | Medium | Con save, level 4, `TargetRadius 9`. Clean: no statuses. |
| Necrotic (attack) | `Target_ChillTouch` | Bone Chill | Spectral skeletal hand on the target | Medium | **Ranged spell attack** with no projectile. Applies `CHILL_TOUCH` (no `StatusEffect`), so the visual is the spell's `TargetEffect`. |
| Psychic | `Target_DissonantWhispers` | Dissonant Whispers | n/a | Medium | Wis save; applies `FRIGHTENED` (no `StatusEffect`). Clean psychic `TargetEffect`. |
| Psychic | `Target_ViciousMockery` | Vicious Mockery | Bard hurls an insult at the target | High | Not usable as a base: Bard-specific body anim (`SPL_Bard_Vicious_Mockery_01`), `Sheathing Sheathed`, has a `BeamEffect`, and applies `VICIOUSMOCKERY` with `StatusEffect 73b389af-5604-41de-92f2-bf7cb7b09304`. Take the `TargetEffect` only. |
| Fire | `Target_HellishRebuke` | Hellish Rebuke | Flames engulf the attacker | High | Reaction (no `UseCosts`; triggered through an interrupt); no `PrepareEffect`. Clean Dex-save fire `TargetEffect`. |
| Fire | `Target_HeatMetal` | Heat Metal | n/a | Medium | Avoid as a base: two-hand cone gesture, a custom `SpellRoll`, metal-item logic and the `HEAT_METAL` status. |
| Lightning | `Target_CallLightning` (VFX donor) | Call Lightning | n/a | Medium | No remote lightning Target spell. Its `TargetEffect a3e2368b-…` is shared with Shocking Grasp, so it works as a ranged on-target lightning hit (see Unverified). |
| Cold, Thunder, Acid, Poison, Force | none | n/a | n/a | n/a | No base-game remote spell. Frostbite exists only as item spell `Target_MAG_Frost_Frostbite` (GustavDev), with no effect fields and a status-only payload. Mind Sliver and Infestation aren't in the game data. Ice Knife and Poison Spray are Projectiles (sections 2 and 5a). |
| Non-elemental (control) | `Target_HoldPerson`, `Target_HoldMonster`, `Target_Command_Container`, `Target_Banishment`, `Target_Blindness`, `Target_Hex`, `Target_BestowCurse` | Hold Person, Hold Monster, Command, Banishment, Blindness, Hex, Bestow Curse | n/a | n/a | Status-driven conditions; their lasting visuals come from status `StatusEffect`s (see Gotchas). Command and Bestow Curse are containers; Command also has a `BeamEffect`, and Bestow Curse is a touch (`TargetRadius 1.5`, `IsMelee`). |

VFX fields:

| Entry | PrepareEffect | CastEffect | TargetEffect (+ PositionEffect) | Prepare sound | Cast / Target sound | HitAnimationType |
| --- | --- | --- | --- | --- | --- | --- |
| `Target_SacredFlame` | `be75ea00-f753-4d9e-ab04-4993691d099c` | `2f784038-2bea-49ba-b7c1-7b128b16b167` | `78c8a29a-cd3d-40a2-ba01-41d0ec4ccd74` | none | `Spell_Cast_Damage_Radiant_SacredFlame_L1to3` / `Spell_Impact_Damage_Radiant_SacredFlame_L1to3` | `MagicalDamage_External` |
| `Target_TollTheDead` | `0aae35fb-4e0f-4ecd-b8c9-8929e89a257b` | `a1b229db-954a-466b-bfeb-0536dc17d673` | `2862e2ca-f448-4366-b814-3f92686b4709` (+ `aa9ec639-90aa-4461-9b4e-9e11c732082a`) | `Spell_Prepare_Cleric_DeathDomain_Gen` | `Spell_Cast_Cleric_DeathDomain_Gen` / `Spell_Impact_Cleric_DeathDomain_TollOfTheDead` | none |
| `Target_Blight` | `ec80b3cd-29fd-40d2-a41a-b703db1b6f8e` | `0d00be21-dd30-4b42-b5a0-afc6271033bc` | `475c57b5-0822-4d84-b546-822a70333387` | `Spell_Prepare_Damage_Necrotic_Gen_L1to3` | `Spell_Cast_Damage_Necrotic_Blight_L1to3` / `Spell_Impact_Damage_Necrotic_Blight_L1to3` | none |
| `Target_ChillTouch` | `ec80b3cd-29fd-40d2-a41a-b703db1b6f8e` | `d97c5b65-eccd-4b54-a665-64539e7924bf` | `ef274710-5f43-4af5-ad69-fc87b41ccbb5` | `Spell_Prepare_Damage_Necrotic_Gen_L1to3` | `Spell_Cast_Damage_Necrotic_ChillTouch_L1to3` / `Spell_Impact_Damage_Necrotic_ChillTouch_L1to3` | `MagicalDamage_Internal` |
| `Target_DissonantWhispers` | `752219e2-351d-46ea-9448-3a714b3d3acc` | `bd2fc245-5645-452f-a2cd-d158b751bbe4` | `a0aee53a-d702-4901-9bb3-7cf08e214346` | none | `Spell_Cast_Damage_Psychic_DissonantWhispers_L1to3` / `Spell_Impact_Damage_Psychic_DissonantWhispers_L1to3` | `MagicalDamage_Psychic` |
| `Target_ViciousMockery` | `15f05cf9-02e4-45df-83ce-fd82b04a7fa1` | `77e698a6-412f-43db-be9e-68e9a6f3afa7` | `4fb18d5c-33c6-4ee9-b8ea-22f0923a32f7` | `Vocal_Component_PrepareViciousMockery` | `Spell_Cast_Damage_Psychic_ViciousMockery_L1to3` / `Spell_Impact_Damage_Psychic_ViciousMockery_L1to3` | `MagicalDamage_Psychic` |
| `Target_HellishRebuke` | (empty) | `488a0639-98c3-4c5f-83d2-3fe055f8e310` | `f97febdd-7f77-4ca0-9a05-13e8bd5772e0` | none | `Spell_Cast_Buff_HellishRebukeTrigger_L1to3` / none | none |
| `Target_PhantasmalKiller` | `2fa6b127-6f8a-4150-8be6-6f62b7a85911` | `d2ef6b50-243f-478d-85c6-892086a1477e` | `9c82304c-f4cc-4204-b0f0-424867d2c0b4` | `Spell_Prepare_Control_Gen_L1to3_01` | `Spell_Cast_Damage_Psychic_PhantasmalKiller_L1to3` / `Spell_Impact_Damage_Radiant_PhantasmalKiller_L1to3` | none |

Disintegrate and Harm aren't Remote. `Projectile_Disintegrate` (there is no `Target_Disintegrate`) is a ray, with a `BeamFX` trajectory (section 2). `Target_Harm` uses `SPL_Somatic_Beam_01` plus `BeamEffect 44a01293-67a7-44b5-837a-b1b3f2c19d23`, so it's a Target-type beam.

### Multi-target variants

Multi-target Target spells set `AmountOfTargets` and usually also the `IgnorePreviouslyPickedEntities` flag (so the same creature can't be picked twice). Upcasts raise the count in the `_N` entry:

| Entry | `AmountOfTargets` | `TargetRadius` | Flag | Notes |
| --- | --- | --- | --- | --- |
| `Target_Bane` / `Target_Bane_2` | `3` / `4` | `9` | `IgnorePreviouslyPickedEntities` | Debuff; `TargetEffect c6846cf3-6ea3-4551-b867-3554eaa6aeae` + `PositionEffect 7db045f9-83ac-4768-88c8-48563b685a9d`. Applies `BANE`. |
| `Target_Bless` / `Target_Bless_2` | `3` / `4` | `9` | `IgnorePreviouslyPickedEntities` | Buff; status applied through `SpellProperties` (no roll). |
| `Target_HoldPerson` / `Target_HoldPerson_3` | (unset = 1) / `2` | `18` | `IgnorePreviouslyPickedEntities` | |
| `Target_Slow` | `6` | `18` | `IgnorePreviouslyPickedEntities` | No `TargetEffect`, only `PositionEffect ad77e27f-f91d-4bf0-9756-b576ddc92fad` + `SLOW` status. |
| `Projectile_ScorchingRay` (contrast) | `3` | `18` | not set | Projectile; the same creature can be picked repeatedly. |

For a Spellcrafter multi-target variant, keep the remote base and override `AmountOfTargets`. Add `IgnorePreviouslyPickedEntities` for "up to N different creatures" and leave it off for Scorching-Ray-style "N hits, stackable". The `TargetEffect` plays once per picked target.

### Gotchas

- **Attack vs save:** Bone Chill is a `Target` spell with `Attack(AttackType.RangedSpellAttack)` and no projectile. A remote spell can use either roll; the remote visuals don't depend on the roll type. Sacred Flame, Blight, Dissonant Whispers and Hellish Rebuke all use `not SavingThrow(...)`.
- **Status-driven visuals don't carry over.** For control spells the lasting look on the target comes from the status, not the spell: `HOLD_PERSON` `StatusEffect 16afeddb-6a1e-4ad1-a0e1-3a467a5ad2ad`, `BANE` `a15aaf6c-5fcd-4602-a7b5-343c98d49591`, `BLESS` `61fe31f9-ae4b-4926-a033-e56ea67c7d92`, `SLOW` `1e34754f-17e3-4aeb-9db9-a34f682c1c45` (Honour override), `BANISHED` `ba55a11f-a411-4856-ad0f-731522c9f7f1`, `COMMAND_HALT` `66787c98-d470-45a0-b82d-263de495d938`. Some statuses also have a one-shot `ApplyEffect`: `BLINDNESS` (`39044361-a2df-4730-90ca-ce37ddcbc482`, plus `StatusEffect 5c53ef4c-bd94-4567-94c1-8b1a8cefa7e3`) and `PHANTASMAL_KILLER` (`ApplyEffect 05f69dd9-98e6-43b6-8143-b055e96a4f4d`, `StatusEffect 87196e39-6cb8-4c73-9087-216b3e9b7af3`, `StatusEffectOnTurn 653c946e-17a1-4978-b909-6cf48a8ead0e`). Witch Bolt's tether is `WITCH_BOLT`'s `BeamEffect 5bbedd95-2d56-4974-ab7a-ccfa0a9e36fd`, not a spell field. Copying only the spell's fields gives the cast and impact without the lingering status visuals. The damage picks (Sacred Flame, Blight, Dissonant Whispers, Hellish Rebuke, Bone Chill) have no status visuals: `FRIGHTENED`, `CHILL_TOUCH` and `HELLISH_REBUKE` set no `StatusEffect`.
- **Putting visuals on `SPELLCRAFTER_SPELL_HIT`:** `DoombubblesTweaks/.../NewClasses/SpellcrafterSpells.txt` applies it as `ApplyStatus(SPELLCRAFTER_SPELL_HIT,100,0)` (duration 0) and defines it as one element-agnostic `BOOST` with no effect fields. A persistent `StatusEffect` is unlikely to show on a 0-duration status, so `ApplyEffect` is the field to try. It can't vary by element unless you split the status per element (e.g. `SPELLCRAFTER_SPELL_HIT_FIRE`), and it would play in addition to the spell's own `TargetEffect` on every delivery that applies it. This is unverified; prefer the spell's `TargetEffect`, and use the status only for effects shared across all deliveries.
- **Containers and concentration:** Hex, Bestow Curse, Command and Contagion are containers. Hold Person/Monster, Hex, Bane, Bless, Slow, Banishment, Phantasmal Force/Killer and Heat Metal are concentration spells. Blank `ContainerSpells`/`SpellContainerID` and `IsConcentration` if inheriting.
- Toll the Dead and Bane/Bless also set a `PositionEffect`. Whether it plays at each target or at the cursor point is unverified, so a remote base copied from them may show an extra ground effect.

---

## Unverified / needs in-game check

- Whether `PositionEffect`, `ImpactFX`, `CastEffect` and `BeamEffect` scale with `AreaRadius`/`ExplodeRadius`/`Range`. The data only shows Fireball's impact named for 4 m and per-spell radii matching their effects.
- Whether a Zone line can use a `BeamEffect` taken from a Target spell: Harm's `44a01293-67a7-44b5-837a-b1b3f2c19d23` (necrotic) or Vicious Mockery's `2c70ac69-71bf-4fef-b82d-caea934e102e` (psychic). Also whether Lightning Bolt's beam stretches to a shorter `Range`.
- Necrotic ray: the trajectory `b698791a-4cd0-4469-b207-1022bca279e1` (`VFX_Beams_Necrotic_Apostle_FingerOfDeath_Beam_01`, used by NPC `Projectile_FingerOfDeath_Apostle` / `Projectile_CursedTome_Dethrone`) could fill the necrotic Beam slot. Its look is unknown.
- Psychic beam/touch: no base-game psychic projectile. Candidates are Dissonant Whispers' `TargetEffect` on a Target spell, or the Vicious Mockery `BeamEffect` above.
- Breath-weapon VFX (all elements) on a hand-cast body animation: the effect may be bound to the head/mouth.
- Mind Blast VFX on a humanoid caster.
- How Destructive Wave, Circle of Death and Radiance of the Dawn look (Medium rows above).
- Cross-element `TargetEffect` donors on the touch base (Sacred Flame, Dissonant Whispers, Blight): whether they read well at melee range.
- Remote: whether `ApplyEffect` on a 0-duration status (`SPELLCRAFTER_SPELL_HIT`) plays visibly, and whether a `StatusEffect` shows at all at duration 0.
- Remote: whether Call Lightning's / Shocking Grasp's `TargetEffect a3e2368b-f486-4cfc-b04a-b02e23383280` reads well as a ranged on-target lightning hit. Same question for cold, thunder, acid, poison and force, which have no remote donor at all.
- Remote: how Toll the Dead, Blight, Bone Chill and Dissonant Whispers look (Medium rows), and where `PositionEffect` plays on multi-target spells like Bane/Bless.
- Constructed body animation `SPL_Somatic_Aoe_01` with Damage prepare slots (`3ff87abf…`, `09ae2f11…`, `10caea0e…`, `d8925ce4…`, `eadedcce…`). Every GUID is real, but no base spell uses this exact combination.

## Sources

Base-game data (`bin/bg3-modders-multitool/UnpackedData/`):

- `Shared/Public/Shared/Stats/Generated/Data/Spell_Target.txt`: Shocking Grasp, Inflict Wounds, Vampiric Touch, Bone Chill, Cure Wounds, Shatter, Call Lightning, Sacred Flame, Dissonant Whispers, Vicious Mockery, Glyph of Warding.
- `Shared/Public/Shared/Stats/Generated/Data/Spell_Projectile.txt`: Fire Bolt, Ray of Frost, Eldritch Blast, Chromatic Orb (all), Guiding Bolt, Ray of Sickness, Melf's Acid Arrow, Scorching Ray, Witch Bolt, Ray of Enfeeblement, Produce Flame: Hurl, Magic Missile, Fireball, Acid Splash, Poison Spray.
- `Shared/Public/Shared/Stats/Generated/Data/Spell_Zone.txt`: Burning Hands, Colour Spray, Thunderwave, Gust of Wind, Fear, Mind Blast.
- `Shared/Public/Shared/Stats/Generated/Data/Spell_Shout.txt`: Arms of Hadar, Spirit Guardians, Radiance of the Dawn.
- `Shared/Public/SharedDev/Stats/Generated/Data/Spell_Target.txt`: Contagion, Harm, Blight, Ice Storm, Circle of Death, Flame Strike.
- `Shared/Public/SharedDev/Stats/Generated/Data/Spell_Projectile.txt`: Ice Knife, Disintegrate, Chain Lightning, Freezing Sphere, Finger of Death (Apostle), Cursed Tome Dethrone.
- `Shared/Public/SharedDev/Stats/Generated/Data/Spell_Zone.txt`: Cone of Cold, Lightning Bolt, Sunbeam, all `Zone_BreathWeapon_*`.
- `Shared/Public/SharedDev/Stats/Generated/Data/Spell_Shout.txt`: Destructive Wave.
- `GustavX/Public/GustavX/Stats/Generated/Data/Spell_Target.txt` (Toll the Dead, Flaming Sphere override), `Spell_Zone.txt` (Dazzling Breath, Piercing Arrow).
- `Gustav/Public/GustavDev/Stats/Generated/Data/Spell_Projectile.txt`: `Projectile_EPI_Disintegrate_GaleGod`.
- Also scanned for overrides: `Gustav/Public/{Gustav,Honour}` and `GustavX/Public/HonourX` `Spell_*.txt`. No candidate above is overridden there, except `Target_FlamingSphere` (GustavX) and `Projectile_Sunflash` (Honour), neither of which is recommended.
- Remote section: `Shared/Public/Shared/Stats/Generated/Data/Spell_Target.txt` (Hellish Rebuke, Heat Metal, Phantasmal Force, Hold Person, Hex, Bane, Bless, Command, Blindness, Bestow Curse), `Shared/Public/SharedDev/Stats/Generated/Data/Spell_Target.txt` (Hold Monster, Phantasmal Killer, Slow, Banishment), `Gustav/Public/GustavDev/Stats/Generated/Data/Spell_Target.txt` (`Target_MAG_Frost_Frostbite`).
- Status visuals: `Shared/Public/Shared/Stats/Generated/Data/Status_BOOST.txt` (BANE, BLESS, VICIOUSMOCKERY, CHILL_TOUCH, FRIGHTENED, BLINDNESS, BURNING, HELLISH_REBUKE, SLOW), `Status_INCAPACITATED.txt` (HOLD_PERSON, COMMAND_HALT), `Status_EFFECT.txt` (WITCH_BOLT); `Shared/Public/SharedDev/Stats/Generated/Data/Status_BOOST.txt` (PHANTASMAL_KILLER, HARM), `Status_INCAPACITATED.txt` (BANISHED); `Gustav/Public/Honour/Stats/Generated/Data/Status_BOOST.txt` (SLOW override).
- `Shared/Public/Shared/Animation/ShortNames.lsx`: SpellAnimation GUID → clip names.
- `Shared/Public/Shared/RootTemplates/_merged.lsf.lsx` and `Shared/Public/SharedDev/RootTemplates/_merged.lsf.lsx`: projectile trajectory templates (`TrailFX`/`BeamFX`/`ImpactFX`).
- `English/Localization/English/english.loca.xml`: display names.
- `Shared/Public/Shared/MultiEffectInfos/`: confirmed effect GUIDs are binary `.lsf` only.

Repository:

- `docs/BG3_BASE_GAME_DATA_SEARCH.md`, `docs/BG3_STATS_FIELD_ORDERING.md`
- `WoWSubclasses/Public/WoWSubclasses/Stats/Generated/Data/Wizard/Arcane.txt` (`Projectile_ArcaneBlast`, `Projectile_ArcaneSurge`)
- `WoWDeathKnight/Public/WoWDeathKnight/Stats/Generated/Data/Spells.txt` (`Shout_ArmsOfHadar_DK`, `Zone_ConeOfCold_DK`)
- `DoombubblesTweaks/Public/DoombubblesTweaks/Stats/Generated/Data/SpellChanges/ChromaticOrbs.txt` (per-element template pattern)
- `DoombubblesTweaks/Public/DoombubblesTweaks/Stats/Generated/Data/NewClasses/SpellcrafterSpells.txt` (`SPELLCRAFTER_SPELL_HIT`, `Projectile_SpellcrafterBeam`)
