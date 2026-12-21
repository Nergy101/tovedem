# Option D gallery access plan

## Status and scope

- Status: the repository implementation and the Test PocketBase authorization changes are applied. The repeatable Playwright API security suite passes (4/4), and the local browser happy-flow suite passes (8/8), including signup, login/logout, gallery/photos and the administration dialogs. Manual data review, the deployed Test-frontend review, the client-side ZIP flow and the committee decision are still open.
- Environment: Test only.
- PocketBase Test: `https://pocketbase.nergy.space`.
- Frontend Test: `https://tovedem.nergy.space`.
- Local frontend: `http://localhost:4200` (confirm the actual local URL before use).
- Production is out of scope. Only the Test PocketBase instance and repository files have been changed; no production deployment has been made.

## Progress

- [x] Option D and the relation-based access model agreed.
- [x] Final plan saved in `.plans/option-d-gallery-access.md`.
- [x] 1. Back up the Test data and audit the current schema and rules.
- [x] 2. Apply the PocketBase Test authorization changes.
- [x] 3. Make the required Angular changes (repository implementation complete).
- [ ] 4. Complete the client-side ZIP and frontend UI tests in Test.
- [ ] 5. Complete the manual data and Test review listed below.
- [x] Repository checks passed locally: lint, build, 156 browser tests and 46 hook tests.
- [x] Post-fix API access matrix: 23/23 checks passed.
- [x] Multi-role and empty-relation edge checks: 6/6 checks passed.
- [x] Protected-file checks after the empty-relation fix: 7/7 checks passed (original, thumbnail and `download=1`, including denied users and missing token).
- [x] Write-rule checks: 18/18 checks passed.
- [x] Repeatable Playwright security suite: 4/4 tests passed (`npm run test:gallery-security`).
- [x] Repeatable browser happy-flow suite: 8/8 tests passed (`npm run test:e2e`), using the local Angular frontend and Test PocketBase.
- [x] Browser coverage now includes public pages and form rendering, synthetic signup with cleanup, login/profile/logout, gallery/photo loading, Beheer voorstellingen, Beheer leden and both "Wie kan dit zien?" dialogs.
- [x] Added `npm run test:playwright` to run the API and browser suites sequentially; the combined run passed **12/12**. Usage and the mail-flow exclusions are documented in `tests/playwright/README.md`.
- [x] Added the reusable Playwright pre-production gate to `pipeline.yml` and `replace_pbhooks_production.yml`; workflow syntax was validated with `actionlint` (one pre-existing shellcheck warning remains in the Docker version step).
- [x] Restricted automatic deployment to Test/acceptance: pushes never deploy to production; production requires manual `deploy=true` + `production=true` dispatch and environment approval. Production hooks are manual-only as well.
- [x] **[You]** Configured repository secrets `TEST_PB_EMAIL` and `TEST_PB_PASSWORD` with Test-only PocketBase superuser credentials; their presence was verified with `gh secret list`.
- [x] Temporary test fixtures cleaned up after the latest combined run; Test counts restored to 22 users, 11 performances and 5 folders, with 0 remaining `gallery-security` users.

Update these checkboxes as work progresses. Do not mark a step complete until its checks have been run and their results reviewed.

## Agreed access model

### Relations

| Relation | Target | Purpose |
| --- | --- | --- |
| `users.rollen` | `rollen` | Privileged roles: `admin`, `bestuur`, `beheer` |
| `users.groep` | `groepen` | User group; single relation in Test |
| `users.speler` | `spelers` | User's player; single relation added in Test |
| `users.galerij_voorstellingen` | `voorstellingen` | Manual per-performance gallery grants |
| `voorstellingen_folders.voorstelling` | `voorstellingen` | Links an album to its performance |
| `voorstellingen.groep` | `groepen` | Determines whether an album is Tovedem, Cloos or Mejotos |
| `voorstellingen.spelers` | `spelers` | Players participating in a performance |
| `voorstellingen_folders.fotos`, `fotos_2` ... `fotos_5` | Protected files | Photos are protected by the album View rule and file tokens |

The Test schema was checked through the PocketBase API. `users.speler` points to `spelers` (`c0vaz5aebnjaev5`, single relation), and `users.galerij_voorstellingen` points to `voorstellingen` (`raeh9to382z383p`, multiple relation). All five folder photo fields (`fotos` through `fotos_5`) are protected files.

### Virtual adult-member domain

`adult-member` is not a real group and does not need a new PocketBase field or group record. It is the set of users whose group is Tovedem or Cloos:

```text
isAdultMember(user) =
  user.groep == tovedemGroupId
  OR user.groep == cloosGroupId
```

Use the actual stable group IDs, not display names or name prefixes. The verified Test IDs are:

- Tovedem: `Tovedem________`
- Cloos: `Cloos__________`
- Mejotos: `MeJoTos________`

### Target rule

Let `albumGroup` mean `album.voorstelling.groep`. The agreed rule, in pseudo-code, is:

```text
authenticated user AND (
  privileged role
  OR (
    (
      albumGroup == tovedemGroupId
      OR albumGroup == cloosGroupId
    )
    AND isAdultMember(user)
  )
  OR (
    albumGroup == mejotosGroupId
    AND (
      (user.speler is non-empty AND user.speler is in album.voorstelling.spelers)
      OR (user.galerij_voorstellingen is non-empty AND album.voorstelling is in user.galerij_voorstellingen)
    )
  )
)
```

`privileged` means a superuser or a user with the `admin`, `bestuur` or `beheer` role. PocketBase superusers also bypass API rules.

The applied Test rules use the relation syntax supported by this PocketBase version; the pseudo-code above remains the readable specification.

### Expected access

| User | Tovedem/Cloos albums | Mejotos albums |
| --- | --- | --- |
| Superuser, admin, bestuur or beheer | Yes | Yes |
| Adult member: user group is Tovedem or Cloos | Yes | Only through a player relation or an explicit manual performance link |
| User whose group is Mejotos | No | Only performances linked through the player relation or manual gallery relation |
| Parent or supervisor | According to their own group; Tovedem/Cloos gives adult access | Only manually linked performances, unless they also have a player relation |
| Pending account or user without a group | No | No automatic access; only an explicit player or manual grant |
| Album without a valid performance or group | Privileged users only | Privileged users only |

Open review point: the Angular route and photo-management UI include `commissie`, but the PocketBase gallery rule does not give that role a privileged override. Verified current behavior: a committee user with the Tovedem group sees Tovedem and Cloos albums; a committee user without a group sees none of the tested albums. Confirm whether that relation-based behavior is intentional before changing the rule.

## 1. Back up and audit the Test data

- [x] **[Agent]** Backed up the relevant Test collections and saved the original schema in `/tmp/tovedem-pb-test-backup.rMsXnB/`.
- [x] **[Agent]** Confirmed that the changes were made only to `https://pocketbase.nergy.space`; production was not changed.
- [x] **[Agent]** Verified the actual fields, relation types and current List/View rules through the Test PocketBase API.
- [x] **[Agent]** Recorded the stable group IDs above.
- [x] **[Agent]** Inventoried the main data findings (read-only; no personal links were guessed or backfilled):
  - 22/22 existing users have no `speler`; 15/22 have no `groep`.
  - 0 existing users have a manual `galerij_voorstellingen` grant.
  - All 4 Mejotos performances have an empty cast: `tzv2myvfgnnh6y1`, `09lnaxkrt9kptgt`, `o1zwshexcf76ab4`, `tufafz7aonhoy46`.
  - 1 orphan album has no valid performance: `dn0l5rcrb7ib8af`.
  - No performance has a missing/invalid group and no manual grant points to a missing performance.

Consequence: with the corrected rule, regular users currently see no Mejotos albums until the relevant player/cast or manual links are filled. That is the intended deny-by-default behavior, not an API failure.
- [ ] **[You]** Review and correct the data findings, including duplicate-player and cast-list review. In particular, fill Mejotos player/cast links and decide which parents or supervisors need manual grants before relying on option D.

## 2. Apply and verify the PocketBase Test authorization changes

- [x] **[Agent]** Translated the agreed pseudo-code into the Test PocketBase List and View rules and applied them.
- [x] **[Agent]** Created the `beheer` role and added `users.speler` and `users.galerij_voorstellingen` in Test.
- [x] **[Agent]** Kept the original schema/rules in the backup for rollback and confirmed that List and View use the same option-D rule.
- [x] **[Agent]** Confirmed that all five photo fields remain protected files.
- [x] **[Agent]** Updated the `users` Update rule so a user cannot change their own `rollen`, `groep`, `speler` or `galerij_voorstellingen`; non-superuser managers can only grant another user's manual gallery relation without changing sensitive fields.
- [x] **[Agent]** Fixed an empty-relation edge case in the gallery List/View rules: the Mejotos player branch now requires a non-empty `users.speler`, and the manual branch requires a non-empty `galerij_voorstellingen`. Previously an empty user player could match an empty performance cast. The previous rule is saved in `/tmp/tovedem-pb-test-backup.rMsXnB/pre-empty-relation-fix.json`.
- [x] **[Agent]** Reviewed the performance and gallery write rules through API tests: members cannot change performance group/cast or manage albums; admin can manage albums; committee can update album photos.
- [x] **[Agent]** Added repeatable Playwright coverage in `tests/playwright/` with `playwright.config.ts` and `npm run test:gallery-security`; 4/4 tests passed. Usage and expected outcomes are documented in `tests/playwright/README.md`.
- [ ] **[You]** Review the applied rules in the Test PocketBase admin and decide whether the `commissie` access behavior described above is intentional.

## 3. Make the required Angular changes

- [x] **[Agent]** Update `src/app/pages/members/galerij/galerij.component.ts` to filter tabs by stable group IDs instead of name prefixes.
- [x] **[Agent]** Keep PocketBase as the source of truth for visible albums and improve the gallery empty states.
- [x] **[Agent]** Update Beheer leden and `galerij-toegang-dialog` to show group/player information and distinguish automatic access from manual grants.
- [x] **[Agent]** Provide a working player-linking control in the existing global-admin user-edit flow.
- [x] **[Agent]** Align `src/app/shared/constants/route-access.config.ts` and `src/app/shared/services/auth.service.ts` with the intended gallery and member-admin roles, including the current `beheer` inconsistency.
- [x] **[Agent]** Update the role overview documentation to describe option D accurately.
- [x] **[Agent]** Add unit regression coverage and fix cast-list initialization and submission; live Test verification remains below.
- [ ] **[You]** Review the resulting gallery and member-admin behavior in the Test frontend and the local frontend.

## Admin-controle: Wie kan dit zien?

- [x] **[Agent]** Voeg bij elke voorstelling in Beheer voorstellingen een knop "Wie kan dit zien?" toe.
- [x] **[Agent]** Voeg ook in een geopende galerij-folder de knop "Wie kan dit zien?" toe voor admin, bestuur en beheer.
- [x] **[Agent]** Toon in een dialoog alle gebruikers uit de collectie `users` met verwachte toegang en de reden(en) op basis van de optie-D-relaties.
- [x] **[Agent]** Vermeld dat PocketBase leidend is en dat superusers apart altijd toegang hebben.
- [ ] **[You]** Controleer in Test via zowel Beheer voorstellingen als een geopende galerij-folder of de lijst en redenen voor representatieve Tovedem-, Cloos- en Mejotos-albums overeenkomen met de PocketBase-regels.

## 4. Test in the Test environment

Use test accounts and non-sensitive test data. Do not use production data for these checks.

- [x] Test the core access matrix with temporary Tovedem, Cloos, Mejotos player, other-player, parent/manual, no-access, visitor, beheer, bestuur and admin accounts: 23/23 checks passed.
- [x] Test gallery List API and direct album `getOne` requests for allowed and denied users, including the orphan album: passed.
- [x] Test original protected photos, thumbnails and `download=1` URLs for allowed and denied users and without a token: 7/7 checks passed after the empty-relation fix.
- [ ] Test the client-side ZIP download flow for allowed and denied users.
- [x] Test that a user cannot grant themselves access by updating their own security fields, and that `beheer` can grant only the manual gallery relation: passed.
- [x] Test that unauthorized users cannot change a performance group or cast list, or manage albums: passed.
- [x] Test that an album with a missing performance relation is available only to privileged users: passed.
- [x] Test multi-role privileged accounts, empty player/cast relations, manual grants and current `commissie` behavior: 6/6 checks passed.
- [x] Test the adult user with a Mejotos manual grant in the Playwright access matrix.
- [ ] Confirm whether the verified `commissie` behavior is intended.
- [ ] Test gallery tabs, empty states, player linking and the remaining member-administration actions in the Angular UI. The read-only gallery/member dialogs are covered by the 8/8 local browser suite.
- [ ] Test in the live Test UI that saving a performance preserves the intended cast list (unit regression tests and the local browser dialog checks passed).
- [x] Run the repository checks locally (all passed):

```bash
npm run lint
npm run test
npm run test:pb
npm run build
```

The repeatable Test-only Playwright suites are also available:

```bash
npm run test:gallery-security  # API authorization and protected files: 4/4 passed
npm run test:e2e               # local browser happy flows: 8/8 passed
npm run test:playwright        # both suites sequentially
```

The browser suite starts `npm start` automatically and uses `http://localhost:4200`.
Set `PLAYWRIGHT_FRONTEND_URL=https://tovedem.nergy.space` to test the deployed
Test frontend instead; the suite does not deploy it itself. See
`tests/playwright/README.md` for prerequisites, fixtures, expected outcomes and
the deliberate exclusions for reservation, contact and password-reset emails.

## Manual checklist for you

Complete these items yourself in the Test environment:

- [ ] Confirm the Test PocketBase and frontend URLs, including the actual local frontend URL.
- [x] **[Agent]** Made the backup, saved the original rules and verified the real schema, relation types and group IDs.
- [ ] **[You]** Review the applied PocketBase List/View, user, performance and gallery write rules in the admin.
- [ ] **[You]** Review and correct the data findings above; do not guess player, parent or cast links.
- [ ] **[You]** Decide whether `commissie` should have a privileged gallery override or only its current relation-based access.
- [ ] **[You]** Confirm whether player linking should remain global-admin-only or also be available to bestuur/beheer; broadening it requires a matching `users` Update rule.
- [ ] **[You]** Review the client-side ZIP flow, gallery tabs, empty states, member administration, player linking and the "Wie kan dit zien?" dialog in the deployed Test environment. The local browser suite covers the read-only gallery/member dialogs, but not the ZIP flow or every editing action.
- [ ] **[You]** Review the manual Test results and confirm that production was not changed.

## Completion criteria

- [x] The Test backup and schema/rule audit are complete; data corrections remain a separate manual task.
- [x] The Test PocketBase rules implement the agreed relation-based option-D rule and passed the core API access checks.
- [ ] The Angular changes are implemented and reviewed in the Test/local UI.
- [ ] The client-side ZIP flow and the remaining UI checks pass in the deployed Test environment (the Playwright API suite is 4/4 and the local browser happy-flow suite is 8/8).
- [ ] The "Wie kan dit zien?" check has been reviewed in Test.
- [ ] Your manual data and Test review is complete.
- [x] No production changes were made by this session.
