set -e

BG3_DATA=${BG3_DATA:-"C:/Program Files (x86)/Steam/steamapps/common/Baldurs Gate 3/Data"}

clear_mod() {
  rm -rf "$BG3_DATA/Generated/$1"
  rm -rf "$BG3_DATA/Generated/Public/$1"
  rm -rf "$BG3_DATA/Mods/$1"
  rm -rf "$BG3_DATA/Public/$1"
}

for pak_file in ./output/*.pak; do
  [ -f "$pak_file" ] || continue
  clear_mod "$(basename "$pak_file" .pak)"
done

for install in ./output/.toolkit-installs/*; do
  [ -f "$install" ] || continue
  clear_mod "$(basename "$install")"
  rm "$install"
done


echo "Cleared!"
