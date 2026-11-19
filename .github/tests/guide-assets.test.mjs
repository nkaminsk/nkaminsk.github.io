import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

const guide = new URL('../../keycloak-sso/', import.meta.url);
const html = await readFile(new URL('index.html', guide), 'utf8');

test('each published screenshot has a reader and each figure has its captured dimensions', async () => {
  const assets = await readdir(new URL('assets/', guide));
  const referenced = new Set([...html.matchAll(/(?:src|srcset|href)="assets\/([^"]+\.png)"/g)].map(match => match[1]));
  assert.deepEqual([...referenced].sort(), assets.filter(name => name.endsWith('.png')).sort());
  for (const [tag, file] of html.matchAll(/<(?:img|source) (?:[^>]* )?(?:src|srcset)="assets\/([^"]+\.png)"[^>]*>/g)) {
    const png = await readFile(new URL('assets/' + file, guide));
    assert.equal(png.readUInt32BE(16), Number(tag.match(/width="(\d+)"/)[1]), file);
    assert.equal(png.readUInt32BE(20), Number(tag.match(/height="(\d+)"/)[1]), file);
  }
});
