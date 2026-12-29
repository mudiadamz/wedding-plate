'use strict';
const { createHandler } = require('./_handler.js');
const { createBlobStore } = require('./_store.js');
module.exports = createHandler({ store: createBlobStore() });
