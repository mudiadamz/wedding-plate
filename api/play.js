'use strict';
const { createDuel } = require('./_duel.js');
const { createBlobStore } = require('./_store.js');
const { getCache } = require('@vercel/functions');
const cache = () => getCache({ namespace: 'piring-duel-1' }); // asked for in each request: it belongs to one
module.exports = createDuel({
  cache: { get: key => cache().get(key), set: (key, value, options) => cache().set(key, value, options) },
  handles: createBlobStore(undefined, 'handles'),
  secret: () => `duel ${process.env.BLOB_READ_WRITE_TOKEN}`, // already there on the server; without it nobody can make a pass
});
