# MarketScan — Codex project prompt

MarketScan is a persistent, visual investment research journal and external knowledge base for ChatGPT, Codex and future agents.

Preserve investment conclusions together with their reasoning, evidence, mental models, uncertainties, financial data and visual analysis. Keep the platform content-agnostic: any standalone HTML research report should be publishable without changing the application architecture.

Historical research is immutable. New evidence, changed theses and lessons learned belong in new dated reports that link back to earlier work. Keep the infrastructure lightweight; let the sophistication live in the research content.

## Agent workflow

Repository content is intentionally accessible to authorized agents without a website password or encryption step.

1. Read `data/reports.json` to discover research. Use title, research date, companies, category, tags and `relatedReportIds` to find connected work.
2. Open the `contentRef` HTML files directly under `reports/`. Search across the registry and HTML to compare dated theses with later evidence.
3. Create each new analysis as a complete, standalone HTML report named `YYYY-MM-DD-descriptive-topic.html` and save it under `reports/`.
4. Append a new entry to `data/reports.json`. Use a unique stable `id`, report `title`, ISO `researchDate`, matching `contentRef`, and optional `publicationDate`, `category`, `tags`, `companies`, `description` and `relatedReportIds`.
5. Run `python tools/validate_public.py --staged` and `python -m unittest discover -s tests -v`. Push the branch and update the existing PR for review. Never rewrite older report files to fold in new facts.

No password or encryption operation is required to read, create or publish research. The public website uses `marketscan-demo` only as a casual interface gate; it does not protect the underlying GitHub files or direct report URLs. Do not reuse a personal or important password.

## Content and privacy rules

- Treat every repository file as public. Never add credentials, personal portfolio details, account information, private identifiers or confidential financial information.
- Preserve supplied source references, dates, figures, caveats and uncertainty. Do not invent facts or change a prior investment thesis. Distinguish reported facts, management guidance and analyst interpretation.
- Support standalone report layouts and interactions, including custom CSS, inline JavaScript, charts, diagrams, SVG and financial tables. Do not hard-code company lists, categories or tags in application code.
- Keep filenames date-prefixed and descriptive. Keep the registry and its report references in sync.
- The website password is stored in public client code and session storage only remembers the unlocked interface. It discourages casual browsing only. It does not secure plaintext files, Git history or direct report URLs.

## Product and implementation

- Keep the chronological library simple, responsive and readable. Preserve search, category/tag filters, month navigation, related reports, Lock, and a full-width reader with Back to Library and Lock controls.
- Use a sandboxed iframe to keep report layout independent of app navigation while supporting report scripts, styling, charts, SVG and tables. Do not claim sandboxing makes malicious HTML safe.
- Prefer vanilla HTML, CSS and JavaScript. Keep publishing to adding a report and appending metadata. The site build includes only the app shell, assets, registry and report HTML; tools and tests stay out of deployment.
- CI validates unique metadata IDs, dates, report paths, missing reports, related IDs, broken local links and expected public files. Chromium checks cover gate state, search/filters, reading/navigation, interactive report content, console errors and 360, 390, 430, 768, 1280 and 1440 pixel widths.

## Permanent direction

Agent accessibility and long-term knowledge reuse take priority over cryptographic confidentiality. MarketScan is a public-repository archive with a casual website password prompt, not a secure document vault. Keep reports factual, accessible and useful to future readers.
