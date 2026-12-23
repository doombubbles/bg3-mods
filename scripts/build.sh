set -e

MODNAME=${1:-$(basename "$(pwd)")}
MODE=${2:-}
case "$MODNAME" in
  .|..|*/*|*\\*) echo "Expected a mod folder name, got $MODNAME" >&2; exit 2 ;;
esac
case "$MODE" in
  ""|--toolkit) ;;
  *) echo "Usage: build.sh [mod] [--toolkit]" >&2; exit 2 ;;
esac
BUILD="./build/$MODNAME"
RESULT="./output/$MODNAME.pak"
BG3_DATA=${BG3_DATA:-"C:/Program Files (x86)/Steam/steamapps/common/Baldurs Gate 3/Data"}

# Process Templates
rm -rf "$BUILD"
bin/ProcessTemplates.exe -s "$MODNAME" -d "$BUILD" -r build/values.yaml --source-maps "./build/.sourcemaps/$MODNAME"

mkdir -p "./output"
if [ "$MODE" = "--toolkit" ]; then
  ./bin/PrepareToolkit.exe ./bin/bg3-modders-multitool/bg3-modders-multitool.dll "$BUILD" "./output/$MODNAME"
else
  # Build Mod
  if [ -f "$RESULT" ]; then
    rm "$RESULT"
  fi
  ./bin/bg3-modders-multitool/bg3-modders-multitool.exe -s "$BUILD" -d "$RESULT" -c "1"

  if [ ! -f "$RESULT" ]; then
    echo "BUILD FAILED!"
    exit 1
  fi

  # Unpack to Output
  rm -rf "./output/$MODNAME"
  ./bin/bg3-modders-multitool/bg3-modders-multitool.exe -s "$RESULT" -d "./output"

  if [ -d "./output/$MODNAME/Localization/English" ]; then
    mv "$(find "./output/$MODNAME/Localization/English" -iname *.loca.xml)" "./output/$MODNAME/Localization/English/$MODNAME.loca.xml"
  fi

  # Convert output
  find "./output/$MODNAME" -type f -name "*.lsf.lsx" | while read -r file; do
    lsf_lsx_file=$(realpath "$file")
    lsf_file="${lsf_lsx_file%.lsf.lsx}.lsf"
    lsx_file="${lsf_lsx_file%.lsf.lsx}.lsx"

    if [ ! -f "$lsx_file" ]; then
      ./bin/lslib/Tools/Divine -g bg3 -a convert-resource -s "$lsf_lsx_file" -d "$lsf_file"
    fi

    rm "$lsf_lsx_file"
  done
fi

# Copy to Toolkit

rm -rf "$BG3_DATA/Generated/$MODNAME"
rm -rf "$BG3_DATA/Generated/Public/$MODNAME"
if [ -d "./output/$MODNAME/Generated/Public/$MODNAME" ]; then
  mkdir -p "$BG3_DATA/Generated/Public/$MODNAME"
  cp -rl "./output/$MODNAME/Generated/Public/$MODNAME/." "$BG3_DATA/Generated/Public/$MODNAME"
elif [ -d "./output/$MODNAME/Generated" ]; then
  mkdir -p "$BG3_DATA/Generated/$MODNAME"
  cp -rl "./output/$MODNAME/Generated/." "$BG3_DATA/Generated/$MODNAME"
fi

rm -rf "$BG3_DATA/Mods/$MODNAME"
mkdir -p "$BG3_DATA/Mods/$MODNAME"
cp -rl "./output/$MODNAME/Mods/$MODNAME/." "$BG3_DATA/Mods/$MODNAME"
if [ -d "./output/$MODNAME/Localization" ]; then
  cp -rl "./output/$MODNAME/Localization" "$BG3_DATA/Mods/$MODNAME"
fi
if [ -d "./output/$MODNAME/Scripts" ]; then
  cp -rl "./output/$MODNAME/Scripts" "$BG3_DATA/Mods/$MODNAME"
fi
if [ -d "./output/$MODNAME/Public/Game" ]; then
  cp -rl "./output/$MODNAME/Public/Game/." "$BG3_DATA/Mods/$MODNAME"
fi
if [ -d "./output/$MODNAME/Globals" ]; then
  cp -rl "./output/$MODNAME/Globals" "$BG3_DATA/Mods/$MODNAME"
fi
# cp -r "$BG3_DATA/Mods/$MODNAME/GUI/Assets" "$BG3_DATA/Mods/$MODNAME/GUI/AssetsLowRes"

rm -rf "$BG3_DATA/Public/$MODNAME"
mkdir -p "$BG3_DATA/Public/"
cp -rl "./output/$MODNAME/Public/$MODNAME" "$BG3_DATA/Public"

rm -rf "$BG3_DATA/Projects/$MODNAME"
mkdir -p "$BG3_DATA/Projects/"
cp -rl "./output/$MODNAME/Projects/$MODNAME" "$BG3_DATA/Projects"

if [ "$MODE" = "--toolkit" ]; then
  mkdir -p ./output/.toolkit-installs
  touch "./output/.toolkit-installs/$MODNAME"
fi

echo "Finished Build!"
