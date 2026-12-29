<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- The app is a single self-contained offline HTML file (`public/minii-mungu.html`) shown full-screen by `src/routes/index.tsx`; edit that file rather than porting to React — it carries its own localStorage data, backup/export and embedded planner/trading sub-apps.
- Design changes to that file are layered as override `<style>` blocks (`v8-dark-main` before `</body>`, `v8-dark` inside the embedded planner/trading HTML) instead of rewriting its compiled CSS — the original CSS is many stacked layers and overrides are safer.
- Sign-in is required and lives inside the HTML app's own login/register modals (its `#authGate`): they call `parent.__mmAuth` (real Lovable Cloud auth, exposed by `src/routes/index.tsx`), and the parent pushes session state via the iframe's `window.__mmSync` — one login screen, the app's own design.
- Design versions: `html.v2` class (set early in `<head>` from localStorage `mm-version`, default v2) activates the `mp-v2` override `<style>` block; v1 = no class. Keep new v2 styling scoped under `html.v2` so beta v1.0 stays intact.
- Dashboard builder + left-menu "Тохиргоо" sheet live in `tools/dash/dash.{css,js}` and are inlined into the HTML as `mm-dash-css`/`mm-dash-js` before `</body>` (keep both copies in sync). Layout is applied by a generated `<style id="mmDashCss">` keyed by selectors (stored in localStorage `mm-dash`) because the compiled app re-renders its DOM; widgets from other menus (debt, history) are revealed on `.v_overview` via those rules.
- Membership UI lives in `tools/dash/membership.{css,js}` and matching inline HTML blocks; the parent exposes authenticated server functions through `__mmMembership` so the HTML shell stays intact.
- Rebuild iframe bridge inputs as parent-realm objects before calling server functions because Seroval rejects cross-realm object prototypes.
- Roles live only in `user_roles`; admin membership RPCs verify auth.uid() against protected roles and atomically audit changes, while ordinary users can only read their own membership and edit their display name.
- Membership labels do not gate existing offline features or imply payment processing; feature entitlements and prices require explicit product rules.
- Monthly-salary mode lives in `tools/dash/salary.{cjs,css}` (inlined as `mm-salary-css`/`mm-salary-js`, keep in sync), stored in localStorage `mm-salary` separate from the compiled app data; `.cjs` for vitest.
- Receivables («Авлага») menu + debt interest terms live in `tools/dash/lend.{cjs,css}` (inlined as `mm-lend-css`/`mm-lend-js`); data in localStorage `mm-lend` (debt terms keyed by compiled debt id), receipt files in IndexedDB `mm-files` shown only inside a folder modal — keeps images out of the page design and localStorage quota.
- Daily-plan browser notifications live in `tools/dash/notif.js` (inlined as `mm-notif-js`, keep in sync); reads planner tasks from `my-personal-planner:*` localStorage, sent-state in `mm-notif` — no compiled-bundle edits.
- Installable app is manifest-only (`public/manifest.webmanifest`, icon PNGs, head tags in `__root.tsx`); no service worker so previews never cache stale HTML.
- Dashboard calendar settings live in `tools/dash/calset.{css,js}` (inlined as `mm-calset-css`/`mm-calset-js`, keep in sync); choices in localStorage `mm-calset`, markers overlaid on compiled `.panel.calendar` day buttons.
- Calendar receivable markers use the pure `calendarReceivables` helper exposed by the lend add-on; reuse its loan math and listen for `mm-lend-change` so payment updates stay consistent without reloads.
- Dashboard visual polish is the `mm-dash-polish` style block before `</body>` (spacing, radii, hover only); never set `order` there — the dashboard builder owns widget order.
- Desktop dashboard presets are versioned in the builder's stored layout and migrated once, retaining appearance preferences; mobile layouts remain independent so later user rearrangements survive reloads.
- V3 dark mode uses `mm-mode` independently of layout; `tools/dash/build-dark.py` generates token-based overrides and syncs the HTML plus embedded documents from the v3 sources, keeping both color modes consistent.
- Floating rounded sidebar frame lives in `tools/dash/rail.css` (inlined as `mm-rail-frame` before `</body>`, keep in sync); desktop only.
- Never add scripts that remove or reset user localStorage/IndexedDB data on load — users' records live only in the browser, so any such wipe deletes them on every update.

- Keep the v3 welcome screen override in `mm-login-v3`, using tracked asset pointers and scoped login tokens; its backdrop video is added by `mm-login-video-js` (plays once, holds the last frame, still image for reduced motion) so the compiled `gate()` and auth button handlers stay untouched. The light v3 gate card is translucent frosted glass over the backdrop; the dark gate card stays solid (`--d-card`, no backdrop blur) over a dimmed backdrop.
- AI chat: account DB threads, NVIDIA Nemotron via authed `/api/ai/chat`, limits in `src/lib/ai-limits.ts`. MT5: `tools/dash/mt5.*` + per-user MetaApi bridge.
- `src/lib/cloud-sync.ts` mirrors browser data to `user_snapshots`; newer wins; no tokens. It uploads only after the saved copy was read successfully — a failed read must never overwrite it.
- Calendar add-ons call the HTML shell's `__mmOpenEntry(type, date)` bridge so dated entries use the existing validated record flow.
- Keep the disabled Mimi/vPet prototypes outside TypeScript's root include until their missing schema and animation contracts are implemented; active chat uses existing AI threads.

- Real couple UI lives in `tools/dash/couple.js` and its inline HTML copy; keep them synchronized. `couple_action` authenticates callers and controls consent, invitations, and shared entries so browser state never grants partner access.
- Never restore `public/minii-mungu.html` wholesale from an older commit: saved records of a type the older file lacks (e.g. `payroll`) fail validation and the app shows empty totals. Change only the needed lines; `src/test/record-types.test.ts` guards this.
- Signup alerts use server Auth data and user-ID keys with notifyOwner, not browser bodies (prevents forgery).
