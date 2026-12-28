#!/bin/sh
npx esbuild src/main.js --bundle --minify --outfile=docs/game.js && cp src/index.html src/icon.png src/manifest.json docs/
