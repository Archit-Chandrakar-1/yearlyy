# yearlyy evaluation report

> **Partly out of date.** After this audit, the journey from project setup to insights was built, including
> consent, column exclusion and reuse of unchanged analyses. The scores and gaps below describe the code
> before that work and have not been re-assessed.

Audit date: 19 December 2026. Audited: commit `0ccb6f2` plus the uncommitted fixes listed in section 6.

Scores are the auditor's own judgement against the stated weights, not an official result. "Verified" means an executed test, a measurement or direct code inspection. This report does not claim legal compliance with the DPDP Act. It assesses readiness only, and a qualified lawyer should review it.

## 1. Executive summary

**yearlyy is not yet a working product.** It has a good structure, a tested privacy and AI-safety core, and fast, accessible page shells. A user cannot yet upload a file, see an insight, ask a question or get an action plan. No page calls the API, and the upload, analysis, chat, action-plan and share routes return `501 NOT_IMPLEMENTED`.

The audit fixed the Critical and High safeguards that could be fixed without building those features: owner tokens are now issued and checked against the database, projects can be deleted, and AI tasks have a minimised, redacted and evidence-checked data path. That path is tested with a mocked model, but no route uses it yet.

The largest gain available is connecting the upload-to-insights journey. It accounts for most of the missing points.

## 2 to 4. Score

| Parameter | Score | Status | Main reason |
| --- | --- | --- | --- |
| Problem statement alignment | 6 / 25 | **FAIL** | The core journey does not run |
| Code quality | 20 / 25 | PARTIAL | Clean and strict, but has unused placeholders and dependencies |
| Security, privacy and DPDP readiness | 11 / 20 | PARTIAL | Strong isolation; no consent, export, correction or rate limiting |
| Efficiency and latency | 9 / 15 | PARTIAL | Pages are fast; database and AI latency are unmeasured |
| Testing and maintainability | 6 / 8 | PARTIAL | Meaningful safety tests; normalisation does not exist to test |
| Accessibility | 5 / 7 | PARTIAL | Shell is strong; there are no forms or errors to assess |
| **Total** | **57 / 100** | | |

## 5. Evidence

### Problem statement alignment: FAIL

| User need | Page | Component | API route | Status |
| --- | --- | --- | --- | --- |
| Create a project | `app/project/new/page.tsx` (placeholder) | None | `POST /api/projects` (implemented) | PARTIAL: no form |
| Upload and validate | `upload/page.tsx` | `upload-dropzone.tsx` (placeholder) | `/api/uploads`, `/api/uploads/preview` (validate, then 501) | FAIL |
| Normalise | None | None | `lib/parsers/*` (all throw "not implemented") | FAIL |
| Generate insights | `analysing/page.tsx`, `insights/page.tsx` | `insight-card.tsx` (placeholder) | `/api/analysis` (501) | FAIL |
| See evidence | `insights/page.tsx` | `evidence-drawer.tsx` (placeholder) | `/api/analysis/[projectId]` (501) | FAIL |
| Ask questions | `chat/page.tsx` | `chat-interface.tsx` (placeholder) | `/api/chat` (501) | FAIL |
| Action plan | `action-plan/page.tsx` | None | `/api/action-plan` (501) | FAIL |
| Private or shared review | `review/page.tsx`, `app/review/[shareId]/page.tsx` | `review-story.tsx`, `share-controls.tsx` (placeholders) | `/api/share/[shareId]` (501) | FAIL |

Project pages above are under `app/project/[projectId]/`.

| Check | Status | Evidence |
| --- | --- | --- |
| Every feature supports the core flow | PASS | Nothing unrelated in `components/layout/project-navigation.ts` or `app/api` |
| Insights include source references | PARTIAL | Enforced in `lib/ai/grounded.ts` and the `insight_evidence` table; nothing is displayed |
| AI admits insufficient evidence | PARTIAL | Tested in `tests/grounding.test.ts`; not reachable by users |
| Action plan is based on evidence | PARTIAL | `buildActionPlanContext` accepts only insights with evidence; not reachable by users |
| Empty, loading, error and success states | FAIL | Only the generic `app/loading.tsx` and `app/error.tsx` exist; hooks always return `idle` |
| Core prioritised over decoration | FAIL | The landing animation, logo and navigation are finished while the core flow is not |

### Code quality: PARTIAL

| Check | Status | Evidence |
| --- | --- | --- |
| Logical folders and separated concerns | PASS | `app/api`, `lib/ai`, `lib/parsers`, `lib/supabase`, `components`, `hooks` |
| Central types and schemas | PASS | `lib/types.ts`, `lib/validators/*`, `lib/ai/schemas.ts` |
| Thin route handlers | PASS | Every file in `app/api` validates, checks ownership, then delegates or returns 501 |
| Server-only code kept off the client | PASS | `import "server-only"` in server modules. Client imports of three such modules failed the build when tested earlier. No secret names found in `.next/static` |
| No hardcoded secrets | PASS | Searched `app`, `components`, `lib` and `hooks`; only `process.env` reads |
| TypeScript strictness | PASS | `"strict": true` in `tsconfig.json`; no errors |
| Consistent errors | PASS | `withApiErrors` in `lib/api-response.ts` wraps every route |
| No dead code or unused dependencies | PARTIAL | See below |

Unused today, all scaffolding for planned features:

- `components/ui/input.tsx`, `modal.tsx`, `progress.tsx`
- `hooks/use-project.ts`, `use-upload.ts`, `use-analysis.ts`
- `lib/supabase/client.ts`, `lib/supabase/server.ts`
- `lib/ai/context-source.ts` and `lib/ai/grounded.ts` (used only by tests)
- The `recharts` and `papaparse` dependencies

### Accessibility: PARTIAL

| Check | Status | Evidence |
| --- | --- | --- |
| Automated audit | PARTIAL | Lighthouse 13.9.1: dashboard 100, upload 100, home 98. Home has no `<main>` landmark (`app/page.tsx`) |
| Keyboard and focus | PASS | Tab order, focus outline, drawer opening, Escape and focus return tested in a browser; `:focus-visible` in `app/globals.css` |
| Names for icon buttons | PASS | `aria-label` in `project-sidebar.tsx` and `mobile-navigation.tsx` |
| Colour contrast | PASS | Calculated: navigation 8.75:1, dark on green 10.79:1, hint text 6.87:1, green label 5.20:1 |
| Reduced motion | PASS | Tested in Chrome: the card loop drops from 5s infinite to one 0.01ms run, and the drawer transition from 0.3s to 0.01ms |
| Responsive navigation | PASS | Tested at 375px wide; no horizontal overflow |
| Input labels | PARTIAL | The only input, the year selector, is labelled |
| Errors linked to fields | FAIL | No forms exist |
| Loading states for screen readers | PARTIAL | `role="status"` in `app/loading.tsx`; no feature loading states exist |

No screen reader was used. Automated tools find only some accessibility problems.

## 6. Critical and High issues fixed

| Severity | Problem | Fix |
| --- | --- | --- |
| Critical | Owner tokens were checked only for their format, never against a project, and none were ever issued | `assertProjectOwner` in `lib/ownership.ts` compares hashes in constant time; `POST /api/projects` issues the token; all private routes call the check |
| Critical | No control over what data the AI receives | Added `context-policy.ts`, `question-scope.ts`, `redact.ts`, `context-builder.ts` and `context-source.ts` in `lib/ai` |
| Critical | Evidence IDs were not validated | `lib/ai/evidence-validator.ts` checks both the ID and the quote |
| High | No prompt-injection protection | `lib/ai/prompts.ts` separates trusted rules from escaped data |
| High | Unexpected errors were logged in full, which can include user data from database messages | `logUnexpectedError` in `lib/api-response.ts` logs only name, code and stack frames |
| High | No way to delete a project | `DELETE /api/projects/[projectId]` |
| High | No lint or tests | Added `eslint.config.mjs`, `vitest.config.mts` and `tests/` |

The audit also added timing logs (`lib/timing.ts`), as requested. They contain only the operation, duration, success, record count and context size.

## 7. Remaining issues

### Critical: needs your approval, because it is feature work

1. Connect the core journey: setup form, parsers, upload, analysis, insights, chat and action plan.

### High: must ship with, or before, uploads

2. **Consent and notice.** Add a notice and an unchecked consent box before upload, and store version, purpose and timestamp. This needs a new table.
3. **AI provider terms.** Google says free-tier content is [used to improve its products](https://aistudio.google.com/docs/pricing). That conflicts with the purpose limitation set for this project. Use the paid tier for real user data.
4. **Rate limiting.** None exists. Vercel's Hobby plan includes [one rate-limiting rule per project](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting). Apply it to `/api`.

### Medium

5. Let users preview and exclude fields before AI processing.
6. Add viewing, correction and export of project data.
7. Reuse stored insights when data has not changed, and block duplicate analysis requests.
8. The owner token is in `localStorage`, so a script injection could read it. Add a Content Security Policy.
9. No automatic deletion of old projects.
10. Redaction does not detect names, postal addresses or unusual formats.
11. Question scoping understands English words only. Broad questions such as "What were my biggest wins?" return "insufficient evidence"; they could be answered from stored insights.

### Low

12. Add a `<main>` landmark to the landing page.
13. Remove scaffolding that is still unused at submission.
14. A file named exactly `csv`, with no dot, passes the extension check.
15. ESLint 9 is marked as no longer supported. It was chosen to match Next.js 15.

## 8. DPDP-readiness matrix

| Requirement | Current implementation | Evidence | Status | Remaining gap | Recommended action |
| --- | --- | --- | --- | --- | --- |
| Purpose limitation | No analytics, advertising or secondary use in the code | `app/api`, `package.json` | PARTIAL | Free-tier Gemini terms allow provider reuse | Use the paid tier; state purposes in the notice |
| Notice | README only | `README.md` | FAIL | Users see no notice | Show a notice before upload |
| Consent | None | No consent code or table | FAIL | No consent or withdrawal record | Unchecked box; store version, purpose and time |
| Minimised collection | Only title, year, focus and optional goals at setup | `lib/validators/project.ts` | PASS | None for setup | Keep |
| Minimised AI sharing | Allowed fields, size limits and redaction; `metadata` never selected | `lib/ai/context-policy.ts`, `context-source.ts` | PARTIAL | Not connected; names not redacted | Make routes use only `lib/ai/grounded.ts` |
| No raw file retention | Schema has no raw-file column; upload stores nothing yet | `supabase/migrations/001_initial_schema.sql` | PARTIAL | Upload not built | Keep when building upload |
| User field exclusion | None | `app/api/uploads/preview/route.ts` (501) | FAIL | Not built | Add to the preview step |
| Access, correction and export | None | `GET /api/projects/[projectId]` (501) | FAIL | Not built | Add JSON export and record editing |
| Erasure | API deletes the project and cascades to all seven related tables | `lib/projects.ts`, migration | PARTIAL | No button; backups not covered | Add a button; document backup expiry |
| Access control | Hashed 256-bit owner token | `lib/ownership.ts` | PASS | A lost token cannot be recovered | Add Supabase Auth later |
| Database protection | RLS on for all tables, no policies, public roles revoked | Migration | PASS | Not run on live Supabase | Re-test after applying it |
| Upload and payload validation | Zod on every payload; extension and size checked on the server | `lib/validators/*` | PARTIAL | Content not verified until parsers exist | Reject files that fail parsing |
| Safe logs and errors | Messages and IDs masked | `lib/api-response.ts` | PASS | Vercel's own request logs include URLs with project IDs | Review log access and retention |
| Rate limiting | None | None | FAIL | Open to abuse | Vercel rule on `/api` |
| Breach response | Checklist below | This report | PARTIAL | No owner or contact assigned | Assign before launch |
| Children's data | None | None | FAIL | No age handling | Legal review |
| Processor contracts and transfers | List below | This report | FAIL | No agreements or regions recorded | Legal review |

The DPDP Rules were [notified in November 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf) with an [18-month phased rollout](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months). Most duties are therefore expected to apply from around May 2027. Confirm exact dates and log-retention duties with a lawyer.

### Data-retention policy (draft)

| Data | Kept for |
| --- | --- |
| Raw uploaded files | Never stored; held in memory during the request only |
| Records, insights, chat, plans and reviews | Until the user deletes the project |
| Inactive projects | Proposed: delete after 12 months. **Not implemented** |
| Owner token | In the user's browser; only its hash is stored |
| Timing and error logs | Vercel's plan limit; they contain no uploaded content |
| Data sent to Gemini | Set by Google's terms for the tier in use |

### Data-deletion checklist

- [x] `DELETE /api/projects/[projectId]` requires the owner token
- [x] Cascades to sources, records, insights, evidence, chat, plans and the shared review (tested)
- [x] Public review stops existing with the project
- [ ] Delete button with a confirmation step
- [ ] Remove the owner token from the browser after deletion
- [ ] Document when Supabase backups expire
- [ ] Document what Google retains

### Breach-response checklist

1. Record when and how the breach was found, and name one person in charge.
2. Contain it: rotate the Supabase service-role and Gemini keys, and take the app offline if needed.
3. Preserve Vercel and Supabase logs before they expire.
4. Work out which projects and data types are affected.
5. Get legal advice at once. Commentary on the Rules describes notice to affected people and the Data Protection Board without delay, with a detailed report within 72 hours.
6. Tell affected users plainly. **Gap:** with no accounts, yearlyy has no contact details for them, so an in-app notice is needed.
7. Fix the cause, add a test for it, and write up what happened.

### External data processors

| Processor | Data handled | To confirm |
| --- | --- | --- |
| Supabase | All project data and the token hash | Region, backups, data processing agreement |
| Vercel | Requests in transit, including uploads, and logs | Region, log retention, agreement |
| Google (Gemini API) | Selected, redacted records and questions | Paid tier, retention, region, agreement |

## 9. AI data-access flow

```text
question or analysis request
  -> assertProjectOwner            wrong token or project: 404, nothing is read
  -> scopeQuestion                 dates, source kinds and keywords
  -> loadRecords                   filtered by project_id; metadata never selected
  -> selectRelevant                unrelated records dropped
  -> sufficiency check             too little: ask for more data, no model call
  -> toItem                        allowed fields, redaction, 500 characters per field
  -> size limit                    record and character caps; short refs replace database IDs
  -> Gemini                        rules in the system instruction, data escaped separately
  -> Zod schema                    malformed output rejected
  -> validateEvidence              unknown refs and invented quotes rejected
  -> answer, or "Insufficient evidence"
```

| Requirement | Status | Evidence |
| --- | --- | --- |
| Receives a specific question or objective | PASS | `prepareAnalysisContext`, `prepareChatContext` |
| Identifies categories and date range | PASS | `lib/ai/question-scope.ts`, tested |
| Only that project's records | PASS | `lib/ai/context-source.ts`, tested |
| Only relevant records | PASS | `selectRelevant`, tested |
| Unneeded fields removed | PASS | `RECORD_POLICIES`, tested. Amounts go to chat only for money questions |
| Identifiers redacted | PARTIAL | `lib/ai/redact.ts`, tested. Covers emails, phones, links, UPI, PAN, Aadhaar and card numbers; not names or addresses |
| Configurable size limit | PASS | `maxRecords` and `maxCharacters`, tested |
| Source IDs attached | PASS | `idByRef` |
| Structured output validated | PASS | `lib/ai/gemini.ts`, tested with a mocked model |
| Invalid evidence rejected | PASS | `lib/ai/evidence-validator.ts`, tested |
| Insufficient evidence stated | PASS | `lib/ai/grounded.ts`, tested |
| Prompt-injection protection | PARTIAL | Separation and escaping tested. Resistance of the real model is untested, and no prompt defence is complete |
| Confidence label | PARTIAL | `confidence` from 0 to 1 is required; not displayed |
| Used by live routes | **FAIL** | Analysis, chat and action-plan routes still return 501 |

**Full-year analysis:** this task needs the whole year, so it samples evenly across it, up to 300 records or 60,000 characters. The prompt tells the model how many records were left out.

## 10. Latency

Measured on the developer's Mac against a local production build. These are **not** Vercel figures and exclude internet, cold-start, database and AI time.

| Operation | Method | Result | Target | Status |
| --- | --- | --- | --- | --- |
| Dashboard load | Lighthouse mobile, simulated slow 4G and 4x slower CPU, 3 runs | LCP 0.9 s in each run, 132 KiB | Under 2.5 s | PASS for the empty shell |
| Home page load | Same | LCP 0.9 s in each run, 125 KiB | Under 2.5 s | PASS |
| Rejected request, no token | 100 sequential requests | p95 1.8 ms | p95 under 1 s | PARTIAL: no database call |
| Invalid chat body | 100 requests | p95 1.7 ms | p95 under 1 s | PARTIAL: no database call |
| Wrong file type, 1 MB | 100 requests | p95 4.3 ms | Under 1 s | PASS locally |
| File too large, about 4.3 MB | 100 requests | p95 8.7 ms, max 53.3 ms | Under 1 s | PASS locally |
| Analysis context from 5,000 synthetic records | 100 runs, in memory | p95 7.4 ms; 2.34 million characters cut to 59,733 | None set | Informational |
| Chat context from 5,000 synthetic records | 100 runs, in memory | p95 1.3 ms; cut to 11,857 characters | None set | Informational |
| Routes that use the database | Not measured: no Supabase project | Unknown | p95 under 1 s | FAIL: unverified |
| Gemini calls | Not measured: no key | Unknown | Progress shown at once | FAIL: no progress state |

| Check | Finding |
| --- | --- |
| JavaScript | 103 to 106 kB first load per page. `recharts` is not in the bundle yet and will add to the chart pages |
| Fonts and images | System fonts and inline SVG; nothing to optimise |
| Indexes | Every foreign key and the project-and-date lookup are indexed in the migration |
| Optimisation applied | Smaller AI context; redaction input bounded so one huge field cannot stall a request (tested) |
| Remaining limits | No reuse of unchanged analysis; up to five sequential page reads for projects with over 1,000 records |

## 11. Tests and checks

| Command | Before the audit | After the fixes |
| --- | --- | --- |
| `npm run typecheck` | Passed | Passed |
| `npm run lint` | Script did not exist | Passed, 0 errors and 0 warnings |
| `npm test` | Script did not exist | Passed: 37 tests in 4 files |
| `npm run build` | Not rerun before the fixes | Passed (run in a temporary copy of the same source) |
| `npm audit` | 0 vulnerabilities | 0 vulnerabilities |

| Required test | Result |
| --- | --- |
| Another project's records are unreachable | Passed, for the AI loader and 9 private route handlers |
| Irrelevant records excluded | Passed |
| Sensitive fields removed and identifiers redacted | Passed |
| Invalid evidence IDs rejected | Passed |
| Insufficient data gives an honest limitation | Passed |
| Malicious file instructions treated as data | Passed for prompt construction; real model not tested |
| Upload validation and API error handling | Passed |
| Data normalisation | **Not tested: the feature does not exist** |

**Do the tests catch real breaks?** Nine safeguards were removed one at a time in a temporary copy, including the project filter, owner check, redaction, evidence check and escaping. The tests failed every time. Two of these had to be repeated because the first attempt had not actually disabled the safeguard.

**Database:** the migration ran in PGlite, an embedded Postgres. Deleting a project emptied all eight tables, evidence from another project was rejected, and the public role could not read projects. These checks were run by hand and are not in `npm test`.

**Not tested:** live Supabase, live Gemini, Vercel, and `createProject` against any database. The route tests use an in-memory stand-in for Supabase.

## 12. Three strongest points for the judges

1. **Evidence is enforced in code, not just requested in a prompt.** An insight survives only if its source exists and its quote appears in that source. The database also blocks citing another project's data.
2. **The AI sees as little as possible.** In the synthetic test, a chat question sent 35 of 5,000 records, with database IDs removed. When nothing matches, the model is not called.
3. **Private by default, without login.** Only a token hash is stored, a wrong token looks the same as a missing project, and the tests fail when the checks are removed.

## 13. Three honest limitations

1. The core journey is not connected. Users cannot yet upload data or see an insight.
2. Nothing has been tested with live Supabase, Gemini or Vercel, so real latency and AI quality are unknown.
3. There is no consent flow, data export or rate limiting, so it must not accept real personal data yet.

## 14. 60-second explanation

This is accurate for today's build. Update it once the journey works.

> Your year is scattered across calendars, journals, expenses and project notes. yearlyy is being built to turn that into a clear story: what happened, why it happened and what to do next.
>
> AI summaries of personal data have two problems: they invent things, and they see too much. We built the solution to those first. Before the AI is called, yearlyy checks who owns the project, picks only relevant records, strips fields it doesn't need and redacts identifiers like phone and Aadhaar numbers. Afterwards, code checks every citation. If the quote isn't in your data, the insight is thrown away. If there isn't enough evidence, yearlyy says so.
>
> There's no login yet, but every project is protected by a private token, and we store only its hash. Deleting a project deletes everything in it.
>
> Today the safety core is built and tested, and the interface is in place. The next step is connecting them, so you can go from upload to insight.
