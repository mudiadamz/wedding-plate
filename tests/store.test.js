'use strict';
// api/_store.js over a stand-in for @vercel/blob: no network and no key.
const test = require('node:test'), assert = require('node:assert/strict');
const Module = require('node:module');
const { createBlobStore } = require('../api/_store.js');

class BlobPreconditionFailedError extends Error {}

// The store holds the version `current`; a read tells it as `told`.
function storeWith(t, { current, told }) {
  const load = Module._load;
  const blob = { BlobPreconditionFailedError,
    get: async () => ({ stream: new Response('{"days":{}}').body, blob: { etag: told } }),
    put: async (path, text, options) => { if (options.ifMatch !== current) throw new BlobPreconditionFailedError(); } };
  t.mock.method(Module, '_load', function (request, ...rest) { return request === '@vercel/blob' ? blob : load.call(this, request, ...rest); });
  return createBlobStore('test');
}

test('a board read with a weak ETag can be written', async t => {
  const store = storeWith(t, { current: '"abc"', told: 'W/"abc"' });
  const { board, version } = await store.read({ fresh: true });
  assert.equal(await store.write(board, version), true);
});

test('a strong ETag stays as it is', async t => {
  const store = storeWith(t, { current: '"abc"', told: '"abc"' });
  const { board, version } = await store.read({ fresh: true });
  assert.equal(version, '"abc"');
  assert.equal(await store.write(board, version), true);
});

test('a board that somebody else wrote in between is not written over', async t => {
  for (const told of ['W/"old"', '"old"']) {
    const store = storeWith(t, { current: '"abc"', told });
    const { board, version } = await store.read({ fresh: true });
    assert.equal(await store.write(board, version), false);
    t.mock.restoreAll();
  }
});
