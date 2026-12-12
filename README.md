# MarketScan

MarketScan is a lightweight, visual investment research journal and external knowledge base. Dated standalone HTML reports preserve the original reasoning, evidence, charts, tables and uncertainties so later research can revisit the history. The application stays generic: new analysis belongs in a new report and registry entry, not in application-specific templates.

## Privacy model

The website asks for a simple site passcode (`marketscan-demo`) and remembers the unlocked state for the current browser session. This is only a casual interface deterrent. The passcode is visible in the public application code, and the plaintext registry and report URLs can be opened directly from GitHub Pages or the repository without unlocking the website. Do not reuse a personal or important password.

Never publish credentials, personal portfolio details, account information, private identifiers or confidential financial information. Treat every file in this public repository as public.

## Browse the research

`data/reports.json` lists report titles, dates, companies, categories, tags and related report IDs. Each `contentRef` points directly to a standalone HTML file under `reports/`. Agents can read both the registry and reports directly; the website passcode is not needed for repository access.

To serve the site locally, run `python -m http.server 8080` at the repository root and open `http://localhost:8080`. The passcode is `marketscan-demo` and is intentionally disposable.

## Add and publish a report

1. Save the complete standalone HTML file under `reports/` with a date-prefixed descriptive name, for example `2026-12-12-example-company-thesis.html`.
2. Append an object to `data/reports.json` with a unique `id`, `title`, ISO `researchDate`, `contentRef`, and any optional `publicationDate`, `category`, `tags`, `companies`, `description` or `relatedReportIds`.
3. Run `python tools/validate_public.py --staged` and `python -m unittest discover -s tests -v`. CI runs the same checks plus a Chromium browser pass over unlock/lock, filters, navigation, interactive reports and six viewport widths.
4. Commit the new report and registry entry together, then push the branch and update the existing pull request.

Do not edit earlier reports to reflect later evidence. Add a new dated report and link it to earlier work with `relatedReportIds`. Existing report files should not need modification when research is added.

## Reading reports

The library sorts reports chronologically and supports search, category and tag filters, monthly navigation and related research. Reports open in a full-width reader with Back to Library and Lock controls. Their HTML, inline styles, JavaScript, charts, SVG and tables run inside a sandboxed iframe. Reports should be self-contained when practical; externally referenced scripts or assets require network access and should be reviewed like any other executable content.

## Validation and deployment

The validator checks registry fields, unique IDs, dated filenames, missing files, related IDs, broken local report links and the public file allowlist. The Pages workflow packages only the app, plaintext registry and report HTML, not publishing/development tools or tests.

See [AGENTS.md](AGENTS.md) for the agent workflow and content principles.
