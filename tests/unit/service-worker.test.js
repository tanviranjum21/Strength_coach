import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const code = await readFile(new URL('../../src/service-worker.js', import.meta.url), 'utf8');

/** Runs the worker with the parts of a browser it needs. */
function start(windows) {
  const listeners = {};
  const opened = [];
  const self = {
    location: 'https://example.com/service-worker.js',
    addEventListener: (type, listener) => (listeners[type] = listener),
    clients: { matchAll: async () => windows, openWindow: async (url) => opened.push(url) },
  };
  vm.runInNewContext(code, { self, URL, BUILD: { version: '1', files: ['index.html'] } });
  const tap = async (url) => {
    let work;
    const notification = { close() {}, data: { url } };
    listeners.notificationclick({ notification, waitUntil: (promise) => (work = promise) });
    await work;
  };
  return { tap, opened };
}

describe('a tapped notification', () => {
  it('opens the app where the question is', async () => {
    const { tap, opened } = start([]);
    await tap('./#today');
    assert.deepEqual(opened, ['./#today']);
  });

  it('tells an open app what was asked, and only then', async () => {
    const calls = [];
    const page = { postMessage: ({ open }) => calls.push(open), focus: () => calls.push('focus') };
    const { tap, opened } = start([page]);
    await tap('./#today');
    await tap('./');
    assert.deepEqual(calls, ['today', 'focus', 'focus']);
    assert.deepEqual(opened, []);
  });
});
