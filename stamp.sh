#!/usr/bin/env bash
# Run before committing web changes: stamps css/js links in index.html with a content hash so browsers never mix old and new files.
cd "$(dirname "$0")"
v=$(cat cards/*.js cards/*.css cards/games/*.js cards/snd/*.mp3 | sha1sum | cut -c1-8)
sed -i -E "s#(cards/[a-z0-9/]+\.(js|css))(\?v=[0-9a-f]+)?\"#\1?v=$v\"#g" index.html
echo "stamped $v"
