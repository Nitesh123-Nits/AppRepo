// Copies the model runtime (pinned in package-lock.json) into js/vendor/, which is not in git.
//   npm ci --ignore-scripts --prefix apps/nazar/tools && node apps/nazar/tools/vendor.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
const from = new URL('./node_modules/@huggingface/transformers/', import.meta.url), to = new URL('../js/vendor/', import.meta.url);
mkdirSync(to, { recursive: true });
copyFileSync(new URL('dist/transformers.min.js', from), new URL('transformers.min.js', to));
copyFileSync(new URL('LICENSE', from), new URL('transformers.LICENSE', to));
