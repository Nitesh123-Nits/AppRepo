// Dumps recipes + ingredient art metadata as JSON for the illustration renderer.
for (const f of ["ingredients","recipes-breakfast","recipes-mains","recipes-small","recipes-special","recipes-regional","model"]) require(`../js/${f}.js`);
process.stdout.write(JSON.stringify({ recipes: globalThis.RECIPES.map(({ id, style, items }) => ({ id, style, items })), ing: globalThis.ING }));
