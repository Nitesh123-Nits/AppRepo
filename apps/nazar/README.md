# Nazar

Search by picture ("nazar" is Hindi for sight). Show it a place, plant, artwork or everyday product and it finds the closest matches. Android + web, no server, no account.

- **On the device.** A CLIP model runs in a Web Worker. The picture is turned into a 512-number vector and compared locally; it is never uploaded.
- **Search one part.** Drag the box around an object to search only that.
- **Words too.** Name search is instant; "Search by description" matches meaning against the pictures.
- **Not for people.** Pictures of people are stopped before matching, and the catalogue contains none. It is a zero-shot check, so it can miss a face, but there is nobody in the index to find.

## How a search works
```
picture ─ crop ─ CLIP image encoder ─ person gate ─ scan every row ─ score = image·image + w × image·text ─ top matches
                                                                                                     │
                       open a match ─ live Wikimedia Commons search by its name ─ re-ranked by similarity to your picture
```
| Decision | Why | When to change it |
|---|---|---|
| Exact scan of int8 vectors, no HNSW | A few thousand rows take milliseconds, with full recall and no index to maintain | Around 100k+ rows; then move the index to a server (pgvector or similar) |
| Picture and text vectors for each entry | One reference photo misses other angles; the name's text vector recovers some of them | With several photos per entry the text weight can drop |
| CLIP ViT-B/32, 8-bit | MIT licence, 89 MB, runs on phones without a GPU | A larger or fine-tuned model for better plant species accuracy; rebuild the index with it |
| Index built in CI, shipped as static files | No backend to run or pay for | If entries must change daily |

## Run locally
```bash
npm ci --ignore-scripts --prefix apps/nazar/tools && node apps/nazar/tools/vendor.mjs   # model runtime, not in git
npx serve apps/nazar
```

## Files
`js/core.js` pure search maths (shared by app, builder and tests) · `js/worker.js` model and index · `js/app.js` screens · `index/` generated, don't edit · `tools/` builder.

## Rebuild or extend the index
1. Products: add a line to `tools/products.txt`. Famous places: `tools/places.txt`. More places and artworks: change the Wikidata classes or fame limits in `tools/collect.mjs`. Plants come from the most observed species on iNaturalist.
   Then rename `entries-v3` in `tools/build-index.mjs`, so the saved list isn't reused.
2. Run the **Nazar index** workflow. It publishes to the `nazar-index` branch and prints accuracy on pictures the index has never seen.
3. `git fetch origin nazar-index && git checkout origin/nazar-index -- apps/nazar/index`, bump `CACHE` in `sw.js`, commit.

The app and the index must use the same model and precision (`MODEL`, `DTYPE` in `js/core.js`).

## Tests
`node --test apps/nazar/tests/*.test.js` for the maths and the shipped index. `tests/e2e.mjs` runs the real model in a browser (CI: `nazar-tests.yml`).

ACCURACY

## Sources
Wikimedia Commons, Wikidata, Wikipedia, iNaturalist (author and licence on every entry). Transformers.js (Apache 2.0). CLIP by OpenAI (MIT). Font: Familjen Grotesk (OFL, `fonts/OFL.txt`).
