#!/bin/zsh
# One-off migration helper: convert legacy product PNGs to web-friendly JPEGs.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/../greyocaoct/uploads/products"
DST="$ROOT/public/images/products"
mkdir -p "$DST"

node -e '
const fs=require("fs");
const d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
const names=new Set();
for(const p of d.products) for(const img of p.images) names.add(img.split("/").pop().replace(/\.jpg$/,".png"));
console.log([...names].join("\n"));
' "$ROOT/src/data/seed.json" > /tmp/greyoca-image-list.txt

count=0
while IFS= read -r name; do
  target="$DST/${name%.png}.jpg"
  if [[ -f "$SRC/$name" && ! -f "$target" ]]; then
    sips -s format jpeg -s formatOptions 72 -Z 900 "$SRC/$name" --out "$target" >/dev/null 2>&1 || true
  fi
  count=$((count + 1))
done < /tmp/greyoca-image-list.txt
echo "processed $count images"
du -sh "$DST"
