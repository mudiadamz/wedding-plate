'use strict';
// The board is one small private file in Vercel Blob, and so are the handles (api/play.js). Written only over the version that was read, so two rounds at once lose nothing.
function createBlobStore(environment = process.env.VERCEL_ENV || 'development', file = 'leaderboard') {
  const path = `${environment}/${file}.json`; // a preview never touches the real board
  const blob = () => require('@vercel/blob'); // asked for late: the unit tests run without it
  return {
    // fresh: straight from the store, needed before a write; else a copy up to a minute old, which costs nothing of the free plan.
    async read({ fresh }) {
      const found = await blob().get(path, { access: 'private', useCache: !fresh });
      if (!found || !found.stream) return null;
      // Above about 1 KB the network answers with a weak ETag, W/"..."; ifMatch takes only the store's own, without the W/.
      return { board: JSON.parse(await new Response(found.stream).text()), version: found.blob.etag.replace(/^W\//, '') };
    },
    // False when somebody else wrote in between.
    async write(board, version) {
      try {
        await blob().put(path, JSON.stringify(board), { access: 'private', contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60,
          ...(version ? { ifMatch: version } : { allowOverwrite: false }) });
        return true;
      } catch (error) {
        if (error instanceof blob().BlobPreconditionFailedError || !version) return false;
        throw error;
      }
    },
  };
}
module.exports = { createBlobStore };
