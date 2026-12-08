// Functors emulating the OnHeal item passives, for heals that don't fire OnHeal (e.g. RegainHitPoints from a passive).
// Appends to a StatsFunctors value: "RegainHitPoints(1d6){{ include "HealSynergies" }}"
// Pass "SELF" when the heal targets the wielder rather than context.Target; the "heal someone else" synergies are then skipped.
{{- define "HealSynergies" -}}
{{- $t := "" -}}
{{- $healed := "context.Target" -}}
{{- if eq (toString .) "SELF" }}{{ $t = "SELF," }}{{ $healed = "context.Source" }}{{ end -}}
;IF(HasPassive('UNI_MassHealRing_Passive', context.Source)):ApplyStatus({{$t}}BLESS,100,2)
{{- ";" }}IF(HasPassive('MAG_Healer_TempHPOnHeal_Passive', context.Source)):ApplyStatus({{$t}}MAG_TEMPORARY_HP_3,100,-1)
{{- ";" }}IF(HasPassive('UND_Myco_Alchemist_HealerGloves_Passive', context.Source)):RemoveStatus({{$t}}SG_Poisoned)
{{- ";" }}IF(HasPassive('MAG_Healer_DisengageOnHeal_Passive', context.Source)):ApplyStatus(SELF,DISENGAGE,100,1)
{{- ";" }}IF(HasPassive('MAG_Healer_HealSelfPoisonWeapon_Passive', {{$healed}})):ApplyStatus({{$t}}MAG_WEAPON_COATED_WITH_POISON,100,2)
{{- ";" }}IF(HasPassive('MAG_Revivify_Gloves_Passive', context.Source)):ApplyStatus({{$t}}BLADE_WARD,100,2)
{{- if not $t -}}
;IF(HasPassive('UND_SocietyOfBrilliance_PullingRing_Passive', context.Source) and not Self()):RegainHitPoints(2)
{{- ";" }}IF(HasPassive('BlessedHealer', context.Source) and not Self()):RegainHitPoints(SELF,2+SpellPowerLevel)
{{- ";" }}IF(HasPassive('DEN_HellridersPride_Passive', context.Source) and not HasPassive('MAG_Revivify_Gloves_Passive', context.Source) and not Self()):ApplyStatus(BLADE_WARD,100,2)
{{- ";" }}IF(HasPassive('MAG_Healer_HealSelf_Passive', context.Source) and not Self() and not HasStatus('MAG_HEAL_SELF_ONCE_TECHNICAL', context.Source)):RegainHitPoints(SELF,1d6)
{{- ";" }}IF(HasPassive('MAG_Healer_HealSelf_Passive', context.Source) and not Self()):ApplyStatus(SELF,MAG_HEAL_SELF_ONCE_TECHNICAL,100,0)
{{- end -}}
{{- end }}
