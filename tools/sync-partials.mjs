// Stamps the shared header and footer into each page, between marker comments:
//   <!-- partial:header --> ... <!-- /partial:header -->
//   <!-- partial:footer --> ... <!-- /partial:footer -->
// Marks the current page's nav links with aria-current="page".
//
//   node tools/sync-partials.mjs              every *.html page in the site root
//   node tools/sync-partials.mjs about.html   just the pages named

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const partial = (name) => readFileSync(join(root, 'tools/partials', `${name}.html`), 'utf8').trimEnd();
const partials = { header: partial('header'), footer: partial('footer') };

const pages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(root).filter((file) => file.endsWith('.html'));

let failed = false;
for (const page of pages) {
  const path = join(root, page);
  const before = readFileSync(path, 'utf8');
  let after = before;
  for (const [name, html] of Object.entries(partials)) {
    const pattern = new RegExp(`(<!-- partial:${name} -->)[\\s\\S]*?(<!-- /partial:${name} -->)`);
    if (!pattern.test(after)) {
      console.error(`${page}: missing <!-- partial:${name} --> markers`);
      failed = true;
      continue;
    }
    const stamped = name === 'header'
      ? html.replaceAll(`<li><a href="${page}">`, `<li><a href="${page}" aria-current="page">`)
      : html;
    after = after.replace(pattern, (_, open, close) => `${open}\n${stamped}\n${close}`);
  }
  if (after !== before) writeFileSync(path, after);
  console.log(`${page}: ${after === before ? 'unchanged' : 'updated'}`);
}
process.exitCode = failed ? 1 : 0;
