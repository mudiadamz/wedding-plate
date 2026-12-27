# tools

## vendor/three.min.js

The game draws its round with three.js r180, as one classic script that sets the global `THREE` (no modules, so that the
page also opens from a file). It is made from `three-entry.js`, which names the parts the game uses; a part the game
starts to use goes in there, then the file is made again:

```
mkdir three-build && cd three-build
npm init -y && npm install three@0.180.0 esbuild@0.25
cp ../tools/three-entry.js entry.js
npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE \
  --banner:js="/* three.js r180 (the parts in tools/three-entry.js), MIT License: vendor/three.LICENSE */" \
  --outfile=../vendor/three.min.js
```

The names the game uses: `grep -ohE "\bT\.[A-Za-z0-9_]+" src/food3d.js src/set3d.js src/world3d.js | sort -u`, and
`THREE.mergeGeometries`, `THREE.mergeVertices`. three.js's license is `vendor/three.LICENSE`.
