import assert from 'node:assert/strict';
import { it } from 'node:test';
import { html } from '../../src/ui/html.js';

it('escapes text, including inside lists and attributes', () => {
  const name = '<img src=x onerror="alert(1)">';
  const page = String(html`<p title="${name}">${[name]}</p>`);
  assert.ok(!page.includes('<img'));
  assert.ok(!page.includes('onerror="'));
});

it('keeps nested templates and prints nothing for empty values', () => {
  assert.equal(String(html`<p>${html`<b>${0}</b>`}${false}${null}${undefined}</p>`), '<p><b>0</b></p>');
});
