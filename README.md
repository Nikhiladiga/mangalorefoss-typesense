# When a Search Box Becomes a Search Engine

Talk and workshop from MangaloreFOSS 2.0. It builds a search page for 4,585 Hindi films, starting from a PostgreSQL `ILIKE` query and ending with Typesense: typo tolerance, facets and semantic search.

- **Slides:** https://mangalorefoss-typesense.netlify.app
- **Tutorial:** https://mangalorefoss-typesense.netlify.app/tutorial/

## What's here

| Folder | What it is |
| --- | --- |
| [`slides/`](slides) | The deck, made with [Slidev](https://sli.dev) |
| [`tutorial/`](tutorial) | Source of the step-by-step tutorial page |
| [`workshop/`](workshop) | The code the tutorial builds, finished. Use it to catch up or skip ahead |
| [`demo/`](demo) | The demo app from the talk, with keyword, semantic and Ask modes |
| [`data/`](data) | The movie dataset and the scripts that build it |

## Run it

The finished workshop app needs Docker and Node 22. See [`workshop/README.md`](workshop/README.md).

The slides, the tutorial page and the demo need [pnpm](https://pnpm.io). Install once from the root:

```sh
pnpm install
pnpm dev      # the slides, at http://localhost:3030
pnpm build    # slides and tutorial page, written to dist/
pnpm demo     # the demo app. Set up Typesense first, see demo/README.md
```

## License

Code: [MIT](LICENSE). Movie data: CC BY-SA 4.0, because the plots come from Wikipedia. See [`data/README.md`](data/README.md).
