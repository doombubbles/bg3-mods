{{- define "SpellPassiveToggle" }}
{{- $base := index . 0 | trimSuffix "_Toggle" }}
{{- $spell := index . 1 }}
{{- $status := upper $base }}
{{- $shortRest := and (gt (len .) 2) (index . 2) }}
data "ExtraDescription" "h23fb2f2dg84f8g47f0g98abgb36dc144455e"
data "EnabledConditions" "not HasStatus('{{$status}}_USED')"
data "EnabledContext" "OnCastResolved;OnStatusApplied;OnStatusRemoved"
data "ToggleOnFunctors" "ApplyStatus({{$status}}_TOGGLE, 100, -1)"
data "ToggleOffFunctors" "RemoveStatus({{$status}}_TOGGLE)"

new entry "{{$base}}_Technical"
type "PassiveData"
data "Properties" "IsHidden"
data "Boosts" "IF(not HasStatus('{{$status}}_TOGGLE', context.Source)):UnlockSpell({{$spell}})"
data "BoostContext" "OnCreate;OnStatusApplied;OnStatusRemoved"
{{- if $shortRest }}
data "StatsFunctorContext" "OnCast;OnShortRest"
data "Conditions" "(context.HasContextFlag(StatsFunctorContext.OnCast) and SpellId('{{$spell}}')) or context.HasContextFlag(StatsFunctorContext.OnShortRest)"
data "StatsFunctors" "IF(context.HasContextFlag(StatsFunctorContext.OnCast)):ApplyStatus(SELF,{{$status}}_USED,100,-1);IF(context.HasContextFlag(StatsFunctorContext.OnShortRest)):RemoveStatus(SELF,{{$status}}_USED)"
{{- else }}
data "StatsFunctorContext" "OnCast"
data "Conditions" "SpellId('{{$spell}}')"
data "StatsFunctors" "ApplyStatus(SELF,{{$status}}_USED,100,-1)"
{{- end }}

new entry "{{$status}}_USED"
type "StatusData"
data "StatusType" "BOOST"
data "StackId" "{{$status}}_USED"
data "StatusPropertyFlags" "DisablePortraitIndicator;DisableCombatlog;DisableOverhead"

new entry "{{$status}}_TOGGLE"
type "StatusData"
data "StatusType" "BOOST"
data "StackId" "{{$status}}_TOGGLE"
data "StatusPropertyFlags" "DisablePortraitIndicator;DisableCombatlog;DisableOverhead;IgnoreResting"
{{- end }}

