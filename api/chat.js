'use strict';
const { createChat } = require('./_chat.js');
const { getCache } = require('@vercel/functions');
const cache = () => getCache({ namespace: 'piring-chat-1' }); // asked for in each request: it belongs to one
module.exports = createChat({
  cache: { get: key => cache().get(key), set: (key, value, options) => cache().set(key, value, options) },
  secret: () => `chat ${process.env.BLOB_READ_WRITE_TOKEN}`,
  isOpen: require('../chat.json').isOpen === true, // the owner's switch: false there, pushed, and the chat is gone from every phone
});
