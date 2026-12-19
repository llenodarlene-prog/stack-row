# Editorial Workflow

1. Select an approved route from `data/content-plan.json`.
2. Complete live Ubersuggest research and map five ranking competitors.
3. Verify primary sources and record dates, definitions, samples, and limitations.
4. Move the matching research record from `scaffolded` to `verified`.
5. Draft with the approved keyword, natural internal links, and contextual external citations.
6. Run factual QA, content QA, SEO checks, and the AI-language check.
7. Record sign-offs using the UTC date.
8. Change `draft: true` to `draft: false` only after every gate passes.
9. Open a feature pull request into `staging`, review the noindex deployment, then promote `staging` to `main`.

Historical Ahrefs metrics may be retained as historical context. They do not replace live Ubersuggest research.

## Sponsored Placements in Listicles (owner rule, 2026-12-19)

Adding a sponsored tool to a numbered list adds an entry; it never replaces one. If the guide lists 12 tools, it lists 13 after the placement, and the next placement makes it 14. Always count the live article before editing, never an old search snapshot.

When a placement is added:

1. Insert the tool at the agreed position, keep every existing tool, and renumber everything after it.
2. Update the count everywhere: `title`, `seo_title`, `description` (which also feeds Open Graph and the social preview), the H1, the "The N … Compared" heading, and any count in the introduction, FAQs, or graphics. The flow diagram and table of contents are generated from the comparison table and the headings.
3. Add the tool's row to the comparison table, with "· Sponsored" after its name so both the table and the diagram show the label.
4. Keep the disclosure above the comparison: which listing is sponsored, that its placement was paid for, and that the other tools and assessments were not changed.
5. Show a visible **Sponsored** label in the entry. Write the client's commercial link as `[text](https://…){sponsored}`, which renders `rel="sponsored"`. Independent documentation references stay plain links.
6. Verify every product claim, price, and limitation against the vendor's own documentation, record the sources in `content/research/<id>.json`, and note the check date in the article. Label any calculations as our own. Never claim full compatibility unless the documentation says so.
7. Add a real screenshot with a caption, register it in `data/assets.json`, set `modified` to the real edit date, and keep `published` unchanged.
8. Run `npm run verify`, then check the live page after deploy: HTTP 200, title, H1, description, count references, the `rel="sponsored"` link, and BlogPosting `dateModified`.
