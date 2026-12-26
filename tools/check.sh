cat src/0*.js src/1*.js src/2*.js > /tmp/all.js; node --check /tmp/all.js 2>&1 | head -6 | cut -c1-300
