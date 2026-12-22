#!/usr/bin/env bash
# Copies the web game into app/www and adds the native bridge + build number.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www/vendor
cp ../index.html ../card-games.html www/
cp -r ../cards www/
cp node_modules/@capacitor/core/dist/capacitor.js www/vendor/capacitor.js
echo "window.APP_BUILD = ${VERSION_CODE:-0};" > www/vendor/version.js
sed -i 's#<script src="cards/core.js"></script>#<script src="vendor/version.js"></script>\n<script src="vendor/capacitor.js"></script>\n<script src="cards/core.js"></script>#' www/index.html
grep -q vendor/capacitor.js www/index.html
echo "web assets ready (build ${VERSION_CODE:-0})"
