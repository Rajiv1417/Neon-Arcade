#!/usr/bin/env bash
# Copies the web game into app/www and vendors CDN scripts so the APK works offline.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www/vendor
cp ../index.html ../arcade.html ../card-games.html www/
cp -r ../cards www/
curl -fsSL https://cdn.tailwindcss.com -o www/vendor/tailwind.js
curl -fsSL https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js -o www/vendor/peerjs.min.js
cp node_modules/@capacitor/core/dist/capacitor.js www/vendor/capacitor.js
echo "window.APP_BUILD = ${VERSION_CODE:-0};" > www/vendor/version.js
sed -i 's#https://cdn.tailwindcss.com#vendor/tailwind.js#g; s#https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js#vendor/peerjs.min.js#g' www/index.html www/arcade.html
sed -i 's#<script src="cards/core.js"></script>#<script src="vendor/version.js"></script>\n<script src="vendor/capacitor.js"></script>\n<script src="cards/core.js"></script>#' www/index.html
grep -q vendor/capacitor.js www/index.html
grep -q vendor/tailwind.js www/arcade.html
echo "web assets ready (build ${VERSION_CODE:-0})"
