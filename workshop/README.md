# Workshop code

The finished code from the [tutorial](https://mangalorefoss-typesense.netlify.app/tutorial/), with the bonus semantic search turned on. The files match the tutorial steps, so if you fall behind you can copy any file from here and carry on.

| File | Tutorial step |
| --- | --- |
| `schema.json`, `typesense.mjs`, `create-collection.mjs` | 2 |
| `import.mjs` | 3 |
| `search.mjs` | 4 |
| `create-key.mjs` | 5 |
| `movies-search/` | 6 to 11, and 14 |
| `schema-semantic.json` | 12 |

## Run it

You need Docker and Node 22. Every command works the same on macOS, Linux and Windows.

1. Start Typesense:

   ```sh
   docker run -d --name typesense -p 8108:8108 -v typesense-data:/data typesense/typesense:30.2 --data-dir /data --api-key=xyz --enable-cors
   ```

2. Create the collection, import the movies and make a search-only key. The first command downloads the embedding model (about 130 MB), and the import downloads the movies (26 MB):

   ```sh
   cd workshop
   node create-collection.mjs schema-semantic.json
   node import.mjs movies-embedded.jsonl
   node create-key.mjs
   ```

3. Paste the key into `movies-search/src/main.js` in place of `YOUR_SEARCH_ONLY_KEY`, then start the app:

   ```sh
   cd movies-search
   npm install
   npm run dev
   ```

Open the address Vite prints and search `movie where salman khan is a wrestler`.

Want keyword search only, as in Part 1 and 2 of the tutorial? Run `node create-collection.mjs` and `node import.mjs` instead, and use the `additionalSearchParameters` from [`tutorial/code/main-3.js`](../tutorial/code/main-3.js).
