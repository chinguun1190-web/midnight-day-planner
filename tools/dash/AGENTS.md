# Sonako
- Keep sonako.{js,css,cjs} synchronized with mm-sonako HTML blocks. Account state uses sonako_states and existing ai_threads; finance records change only when the user asks the AI to add one: the model writes `@@RECORD` lines, `src/lib/ai-records.ts` validates them server-side, and `ai-records.cjs` (inline `mm-ai-records-js`, keep in sync) saves through the compiled app's own `__mmSaveRecord` so its validation always runs.

# Savings
- Savings menu lives in `savings.{cjs,css}` (inline `mm-savings-js`/`mm-savings-css`, keep in sync); goals and moves in localStorage `mm-savings`, not as compiled records, so no new record type is needed. The compiled cash total subtracts `window.__mmSavingsHeld()` and re-renders through `window.__mmRefresh` — keep both hooks (guarded by `src/test/savings.test.ts`).
- Add-on menu buttons carry `data-mm-nav`; each add-on closes its own view when another `data-mm-nav` button is clicked.

- Menu AI actions stay in `ai-actions.cjs` with `@@RECORD` validation; embedded planner/trading bridges use conflict-aware saves, deletions require confirmation, and `clock.cjs` formats Ulaanbaatar time without changing device time. Keep inline copies synchronized.
