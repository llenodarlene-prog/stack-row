# Stack Row Repository Rules

## Non-negotiable editorial rules

- Never invent statistics, prices, features, dates, authors, quotes, rankings, or first-party findings.
- Verify changeable facts against current primary sources immediately before publication.
- Keep incidents, breaches, exposed records, complaints, attacks, and losses distinct.
- Historical Ahrefs data may be retained for context, but Ubersuggest is the required live SEO research tool.
- Use 2 to 3 contextual internal links and at least 3 useful contextual external links where evidence supports them.
- Follow hub-and-spoke (silo) linking. Each top-level folder is a silo with one pillar article (role Hub or Bridge in `data/content-plan.json`). A broad folder may be split into named sub-silos with the `silo` field in the plan, keeping URLs unchanged; `/developer-data/` is split into `developer` (pillar: CI/CD tools) and `data` (pillar: data observability tools), owner decision 2027-01-02. Every spoke links to its pillar in the body, the pillar links to every published spoke in the body (pillars may exceed 3 internal links for this), and every published post receives at least 2 contextual body links from other posts. Navigation, cards, and coverage tables do not count. `npm run check` enforces this.
- Do not publish a draft without a verified research record, fact-check sign-off, and QA sign-off.
- Apply the AI kill list. Do not use em dashes.

## Final QA and fact-check layer

Run every check in `docs/EDITORIAL-QA-SOP.md` (direct answers, title promise, evidence, added value, no invented information, link test, keyword counts, PASS/REVISE/HOLD). This file's rules are the Stack Row-specific instructions that override that SOP's defaults.

Every blog the content owner hands over gets one more independent pass from the AI assistant before scheduling, even when the owner has already researched, fact-checked, and QA'd it. The owner's sign-off does not replace this layer.

1. Fact-check: verify every statistic, price, date, quote, ranking, and named source against a current primary source. Correct, reword, or remove anything that cannot be verified, and never substitute an unverified figure.
2. QA: check the keyword in the title, intro, and one H2; no intro text under Key Takeaways or FAQs; AI kill list; no em dashes; internal links per the silo rule; working external links; image and alt text; and a captioned screenshot of every tool or app the piece lists or highlights (SOP section 11a, enforced through `featured_tools`).
3. Report: list every change and every removed claim to the owner before scheduling. The owner gives final approval; the assistant never records approval on the owner's behalf.

## Repository rules

- Work on a feature branch.
- Never push directly to `staging` or `main`.
- Run `npm run verify` before opening a pull request.
- Run `npm run release:check` before a production release.
- Keep drafts out of production pages, listings, sitemap, feed, and structured data.
- Do not commit secrets or raw private Drive exports.

## Launch policy

Production requires completed core pages, approval records, and at least one fully verified published blog. The remaining 19 launch-set items may remain editorial backlog.

## Search and sponsorship review for 2027 and beyond

Use this checklist for new pages, refreshes and template changes. Keep existing tracker, brand, evidence, link, testing and release requirements in force. Apply relevant checks to the changed material. Record unresolved conflicts for the owner.

### Site-specific review

For software guides, verify supported versions, permissions, migration limits, usage units and the date each plan was checked. Show inputs for cost comparisons. Distinguish documentation, vendor demos and hands-on tests. For CI/CD tools, reconcile paid positions across the diagram, table and numbered sections. Check whether documentation links were separately selected by the editor.

### Editorial and search checks

1. Identify the reader's decision, market, intended URL and next action. Check existing coverage before adding a URL. Answer the main question early, include the decisive conditions, and address genuine follow-ups in context. Reserve separate guides for distinct tasks.
2. Use Search Console when available. Filter Search results by question phrases, select a query and inspect Pages. Include fragments and local variants. Search queries do not reveal exact AI prompts. Use positions 11–20 as a research shortlist only. Add descriptive links from relevant pages within existing site rules.
3. Provide an original example, reproducible calculation, documented observation or attributed expert explanation. Keep key evidence readable outside images. Record sources, limitations and verification dates. Avoid generic city substitutions, repetitive location blocks and scaled pages with no added value.
4. Check volatile facts before release. Review pricing and promotions monthly, changing rules when announced, and evergreen examples quarterly as starting intervals. Preserve publication dates. Change visible revision dates, dateModified and sitemap lastmod only for meaningful changes. Date individual additions separately when the rest was not rechecked.
5. Keep useful FAQs accessible. Google retired FAQ rich results. Preserve required schema parity with visible text and existing tests. Avoid unnecessary markup or promises of search features or AI citations.

### Paid placement checks

- Confirm scope, position, term, destination and media against authorized records. Keep contracts, fees, private correspondence and renewal reminders outside source control.
- Disclose payment clearly before the first paid recommendation. Mark paid entries in the comparison table, shortlists and individual listing. A media caption alone is insufficient under this editorial standard. Explain when payment determined position. Remove conflicting independence claims and keep editorial assessments evidence-based.
- Set `rel="sponsored"` on compensated links, including paid images and buttons. Preserve other appropriate tokens. Google also accepts `nofollow` for paid links. Assess independently selected references separately. Decline paid ranking-credit promises, unrelated third-party pages designed to exploit site reputation, and hidden placements.
- Inspect rendered links and destinations. Reconcile order and counts in titles, metadata, navigation, diagrams, comparison rows, headings and structured data. Test anchors, media, disclosure visibility and next actions on desktop and mobile. Verify again after authorized deployment. Record actual go-live and agreed review or expiry dates privately.

### Technical review and measurement

- Check response status, rendered text, canonical, robots directives and headers, preview controls, internal links and sitemap eligibility by environment. Preserve staging exclusions. Distinguish search access, AI answer use and model training. Check Google Search controls, Google-Extended, OAI-SearchBot and GPTBot separately. For legacy Microsoft noarchive or nocache preferences, check the February–March 2027 transition guidance. Obtain owner approval before changing access.
- Verify announcements and actual rollout dates. Correct urgent errors promptly. For core update analysis, wait at least a full week after completion and compare with a pre-rollout week. For edits, use matched 28-day periods excluding release day where data permits. Flag seasonality, concurrent releases and unavailable data.
- Track clicks, impressions, total clicks divided by total impressions and qualified actions. Google AI results overlap Web totals. Report them separately. Use Insights query groups where available. Distinguish AI mentions, linked citations, accurate support, referrals and conversions. Log sampled prompts and denominators.
- Report checks performed, evidence, unresolved issues and next review date. Never report untested behavior as verified.

References: [Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [paid links](https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links), [core updates](https://developers.google.com/search/docs/ranking/core-updates), [AI search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [AI reporting](https://support.google.com/webmasters/answer/16984139), [Microsoft controls](https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/), [OpenAI crawlers](https://developers.openai.com/api/docs/bots).

## Search publishing procedure

For content, template, sponsorship and search reviews, follow the [site-specific SEO, AEO and GEO procedure](docs/SEARCH-PUBLISHING-SOP.md). Keep existing site approvals and tests in force.
