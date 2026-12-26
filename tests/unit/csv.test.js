import assert from 'node:assert/strict';
import { it } from 'node:test';
import { toCsv } from '../../src/services/csv.js';

it('a spreadsheet cannot run anything from an export', () => {
  const sets = [{ done: true, w: 40, r: '=1+1' }];
  const session = {
    date: '2026-01-01',
    status: 'done',
    name: '=HYPERLINK("x")',
    unit: 'kg',
    ex: [{ id: 'x', sets }],
  };
  const row = toCsv({ a: session }).split('\n')[1];
  assert.equal(row, `"2026-01-01","'=HYPERLINK(""x"")","",1,40,"kg","'=1+1",`);
});
