#!/bin/sh
# Run before saving a change to css/ or js/: gives each file a new address in index.html,
# so that phones never mix a new page with an old saved style or script.
cd "$(dirname "$0")" || exit 1
for f in css/style.css js/*.js; do
  v=$(sha1sum "$f" | cut -c1-8)
  sed -i "s#\"$f\(?v=[0-9a-f]*\)\{0,1\}\"#\"$f?v=$v\"#" index.html
done
