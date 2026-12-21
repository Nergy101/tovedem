import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Page,
} from '@playwright/test';
import { loadTestConfig } from './support/env';
import { PocketBaseApi, type PbRecord } from './support/pocketbase';

interface Group extends PbRecord {
  naam: string;
}

interface Role extends PbRecord {
  rol: string;
}

interface Player extends PbRecord {
  naam: string;
}

interface User extends PbRecord {
  email: string;
  username: string;
  rollen: string[];
  groep?: string;
  speler?: string;
  galerij_voorstellingen?: string[];
}

interface Performance extends PbRecord {
  titel: string;
  groep: string;
  spelers?: string[];
}

interface Folder extends PbRecord {
  naam?: string;
  voorstelling?: string;
  fotos?: string[];
  collectionId?: string;
  collectionName?: string;
}

interface CollectionField {
  name: string;
  type: string;
  protected?: boolean;
}

interface CollectionSchema {
  fields?: CollectionField[];
  schema?: CollectionField[];
}

interface TestUser {
  key: string;
  email: string;
  password: string;
  record: User;
  token?: string;
}

interface FixtureState {
  runId: string;
  users: Map<string, TestUser>;
  signupUserIds: Set<string>;
  performances: Map<string, Performance>;
  folders: Map<string, Folder>;
  folderIds: Set<string>;
  targetFolderIds: Set<string>;
  roleIds: Map<string, string>;
  groupIds: Map<string, string>;
  photoFieldsProtected: boolean;
  photoFilename?: string;
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

let api: PocketBaseApi | undefined;
let requestContext: APIRequestContext | undefined;
let adminToken = '';
let state: FixtureState | undefined;

function required<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Missing required fixture value: ${label}`);
  }
  return value;
}

function fixture(): FixtureState {
  return required(state, 'Playwright fixtures');
}

function getApi(): PocketBaseApi {
  return required(api, 'PocketBase API client');
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

function recordPath(collection: string, id?: string): string {
  const base = `/api/collections/${encodeURIComponent(collection)}/records`;
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

function performanceData(
  groupId: string,
  title: string,
  players: string[] = [],
): Record<string, unknown> {
  return {
    titel: title,
    groep: groupId,
    regie: '-',
    omschrijving: '-',
    datum_tijd_1: '2026-01-01 20:00:00.000Z',
    beschikbare_stoelen_datum_tijd_1: 1,
    beschikbare_stoelen_datum_tijd_2: 1,
    prijs_per_kaartje: 1,
    publicatie_datum: '2026-01-01 00:00:00.000Z',
    gearchiveerd: true,
    spelers: players,
  };
}

async function userToken(key: string): Promise<string> {
  const current = fixture();
  const user = required(current.users.get(key), `test user ${key}`);
  if (user.token) return user.token;
  const auth = await getApi().auth('users', user.email, user.password);
  user.token = auth.token;
  return auth.token;
}

async function canView(folderId: string, token: string): Promise<boolean> {
  const response = await getApi().send(
    'GET',
    recordPath('voorstellingen_folders', folderId),
    { token, params: { fields: 'id' } },
  );
  if (response.status() === 403 || response.status() === 404) return false;
  expect(response.ok(), `getOne returned HTTP ${response.status()}`).toBeTruthy();
  return true;
}

async function expectDenied(
  label: string,
  action: () => Promise<APIResponse>,
): Promise<void> {
  const response = await action();
  expect
    .soft([400, 403, 404], `${label}; HTTP ${response.status()}`)
    .toContain(response.status());
}

async function expectAllowed(
  label: string,
  action: () => Promise<APIResponse>,
): Promise<APIResponse> {
  const response = await action();
  expect
    .soft(response.ok(), `${label}; HTTP ${response.status()}`)
    .toBeTruthy();
  return response;
}

async function closeDrawer(page: Page): Promise<void> {
  const backdrop = page.locator('.mat-drawer-backdrop.mat-drawer-shown');
  if (await backdrop.count()) {
    const viewport = page.viewportSize();
    await page.mouse.click(
      (viewport?.width ?? 1280) - 20,
      (viewport?.height ?? 720) / 2,
    );
    await expect(
      page.locator('.mat-drawer-backdrop.mat-drawer-shown'),
    ).toHaveCount(0);
  }
}

async function login(page: Page, user: TestUser): Promise<void> {
  // These tests cover the gallery and administration, not the first-visit tour.
  await page.addInitScript(
    (key) => window.localStorage.setItem(key, 'true'),
    `rondleiding:welkom:${user.record.id}`,
  );
  await page.goto('/login');
  await page.locator('input[autocomplete="username"]').fill(user.email);
  await page.locator('input[autocomplete="current-password"]').fill(user.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL(/\/profiel$/);
  await expect(page.getByRole('heading', { name: /TEST/ })).toBeVisible();
  const skipTour = page
    .locator(
      'button[aria-label="Rondleiding overslaan"]:visible, button.tovedem-rondleiding-overslaan:visible, button:has-text("Rondleiding overslaan"):visible',
    )
    .first();
  if (await skipTour.count()) await skipTour.click();
  await expect(page.locator('.driver-overlay')).toHaveCount(0);
  await closeDrawer(page);
}

async function logout(page: Page): Promise<void> {
  await closeDrawer(page);
  await page.getByRole('button', { name: /Log uit/ }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe('gallery access security (Test only)', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async ({ playwright }) => {
    const currentConfig = loadTestConfig();
    const e2eOnly = process.env.GALLERY_SECURITY_E2E === '1';
    const context = await playwright.request.newContext();
    requestContext = context;
    const currentApi = new PocketBaseApi(
      context,
      currentConfig.pbUrl,
      currentConfig.delayMs,
    );
    const runId = Date.now().toString(36);
    const current: FixtureState = {
      runId,
      users: new Map(),
      signupUserIds: new Set(),
      performances: new Map(),
      folders: new Map(),
      folderIds: new Set(),
      targetFolderIds: new Set(),
      roleIds: new Map(),
      groupIds: new Map(),
      photoFieldsProtected: false,
    };
    api = currentApi;
    state = current;

    const auth = await currentApi.auth(
      currentConfig.authCollection,
      currentConfig.pbEmail,
      currentConfig.pbPassword,
    );
    adminToken = auth.token;

    const usersSchema = await currentApi.collection<CollectionSchema>(
      'users',
      adminToken,
    );
    const foldersSchema = await currentApi.collection<CollectionSchema>(
      'voorstellingen_folders',
      adminToken,
    );
    const userFields = new Map(
      (usersSchema.fields ?? usersSchema.schema ?? []).map((field) => [
        field.name,
        field,
      ]),
    );
    for (const field of [
      'rollen',
      'groep',
      'speler',
      'galerij_voorstellingen',
    ]) {
      if (!userFields.has(field)) {
        throw new Error(`The Test users collection is missing ${field}.`);
      }
    }

    const folderFields = new Map(
      (foldersSchema.fields ?? foldersSchema.schema ?? []).map((field) => [
        field.name,
        field,
      ]),
    );
    const photoFields = ['fotos', 'fotos_2', 'fotos_3', 'fotos_4', 'fotos_5'];
    for (const field of photoFields) {
      if (!folderFields.has(field)) {
        throw new Error(`The Test folder collection is missing ${field}.`);
      }
    }
    current.photoFieldsProtected = photoFields.every(
      (field) => folderFields.get(field)?.protected === true,
    );

    const groups = await currentApi.list<Group>('groepen', adminToken);
    const roles = await currentApi.list<Role>('rollen', adminToken);
    const players = await currentApi.list<Player>('spelers', adminToken);
    for (const group of groups) {
      if (['Tovedem', 'Cloos', "Mejoto's"].includes(group.naam)) {
        current.groupIds.set(group.naam, group.id);
      }
    }
    for (const role of roles) current.roleIds.set(role.rol, role.id);
    for (const groupName of ['Tovedem', 'Cloos', "Mejoto's"]) {
      required(current.groupIds.get(groupName), `group ${groupName}`);
    }
    for (const roleName of [
      'lid',
      'bezoeker',
      'beheer',
      'bestuur',
      'admin',
      'commissie',
    ]) {
      required(current.roleIds.get(roleName), `role ${roleName}`);
    }
    if (players.length < 2) {
      throw new Error('At least two Test players are required for this check.');
    }
    const playerA = players[0].id;
    const playerB = players[1].id;

    const createPerformance = async (
      key: string,
      groupName: string,
      title: string,
      playersForPerformance: string[] = [],
    ): Promise<Performance> => {
      const performance = await currentApi.create<Performance>(
        'voorstellingen',
        performanceData(
          required(current.groupIds.get(groupName), `group ${groupName}`),
          title,
          playersForPerformance,
        ),
        adminToken,
      );
      current.performances.set(key, performance);
      return performance;
    };

    const tovedemPerformance = await createPerformance(
      'tovedem',
      'Tovedem',
      `T${runId}`,
    );
    const cloosPerformance = e2eOnly
      ? undefined
      : await createPerformance('cloos', 'Cloos', `C${runId}`);
    const mejotosPerformance = await createPerformance(
      'mejotos',
      "Mejoto's",
      `M${runId}`,
      [playerA],
    );
    const emptyMejotosPerformance = e2eOnly
      ? undefined
      : await createPerformance('emptyMejotos', "Mejoto's", `E${runId}`);

    const allFolders = await currentApi.list<Folder>(
      'voorstellingen_folders',
      adminToken,
    );
    const selectFolder = (performanceId: string, key: string): Folder => {
      const folder = allFolders.find((item) => item.voorstelling === performanceId);
      if (!folder) throw new Error(`No album was created for ${performanceId}.`);
      current.folders.set(key, folder);
      current.folderIds.add(folder.id);
      current.targetFolderIds.add(folder.id);
      return folder;
    };
    selectFolder(tovedemPerformance.id, 'tovedem');
    selectFolder(mejotosPerformance.id, 'mejotos');
    if (!e2eOnly) {
      selectFolder(
        required(cloosPerformance, 'Cloos performance').id,
        'cloos',
      );
      selectFolder(
        required(emptyMejotosPerformance, 'empty Mejotos performance').id,
        'emptyMejotos',
      );
      const orphanFolder = await currentApi.create<Folder>(
        'voorstellingen_folders',
        { naam: `O${runId}`, jaar: 2026 },
        adminToken,
      );
      current.folders.set('orphan', orphanFolder);
      current.folderIds.add(orphanFolder.id);
      current.targetFolderIds.add(orphanFolder.id);
    }

    if (!e2eOnly) {
      const updatedMejotosFolder = await currentApi.updateWithFiles<Folder>(
        'voorstellingen_folders',
        required(current.folders.get('mejotos'), 'Mejotos folder').id,
        {
          fotos: { name: 'test.png', mimeType: 'image/png', buffer: PNG },
        },
        adminToken,
      );
      current.folders.set('mejotos', updatedMejotosFolder);
      current.photoFilename = required(
        updatedMejotosFolder.fotos?.[0],
        'uploaded test photo',
      );
    }
    const updatedTovedemFolder = await currentApi.updateWithFiles<Folder>(
      'voorstellingen_folders',
      required(current.folders.get('tovedem'), 'Tovedem folder').id,
      {
        fotos: { name: 'test.png', mimeType: 'image/png', buffer: PNG },
      },
      adminToken,
    );
    current.folders.set('tovedem', updatedTovedemFolder);

    const createUser = async (
      key: string,
      roleNames: string[],
      groupName?: string,
      playerId?: string,
      gallery: string[] = [],
    ): Promise<void> => {
      const email = `gallery-security-${key}-${runId}@example.invalid`;
      const password = `T${runId}Pass!`;
      const data: Record<string, unknown> = {
        email,
        username: `u${runId}${current.users.size}`,
        name: 'TEST security',
        password,
        passwordConfirm: password,
        rollen: roleNames.map((roleName) =>
          required(current.roleIds.get(roleName), `role ${roleName}`),
        ),
      };
      if (groupName) {
        data.groep = required(
          current.groupIds.get(groupName),
          `group ${groupName}`,
        );
      }
      if (playerId) data.speler = playerId;
      if (gallery.length) data.galerij_voorstellingen = gallery;
      const record = await currentApi.create<User>('users', data, adminToken);
      current.users.set(key, { key, email, password, record });
    };

    await createUser('tovedem', ['lid'], 'Tovedem');
    if (e2eOnly) {
      await createUser('admin', ['admin']);
      await createUser('mejotos-player', ['lid'], "Mejoto's", playerA);
    } else {
      await createUser('cloos', ['lid'], 'Cloos');
      await createUser('mejotos-player', ['lid'], "Mejoto's", playerA);
      await createUser('mejotos-other-player', ['lid'], "Mejoto's", playerB);
      await createUser('mejotos-parent', ['lid'], "Mejoto's", undefined, [
        mejotosPerformance.id,
      ]);
      await createUser('mejotos-none', ['lid'], "Mejoto's");
      await createUser('adult-mejotos-grant', ['lid'], 'Tovedem', undefined, [
        mejotosPerformance.id,
      ]);
      await createUser('visitor', ['bezoeker']);
      await createUser('beheer', ['beheer']);
      await createUser('bestuur', ['bestuur']);
      await createUser('admin', ['admin']);
      await createUser('multi-beheer', ['lid', 'beheer'], 'Tovedem');
      await createUser('committee-tovedem', ['lid', 'commissie'], 'Tovedem');
      await createUser('committee-none', ['commissie']);
    }
  });

  test.afterAll(async () => {
    try {
      if (!api || !adminToken || !state) return;
      const currentApi = api;
      const current = state;
      const token = adminToken;
      const allFolders = await currentApi.list<Folder>(
        'voorstellingen_folders',
        token,
      );
      const performanceIds = new Set(
        [...current.performances.values()].map((performance) => performance.id),
      );
      for (const folder of allFolders) {
        if (
          (folder.voorstelling && performanceIds.has(folder.voorstelling)) ||
          folder.naam?.includes(current.runId)
        ) {
          current.folderIds.add(folder.id);
        }
      }
      for (const folderId of [...current.folderIds]) {
        const response = await currentApi.delete(
          'voorstellingen_folders',
          folderId,
          token,
        );
        if (!response.ok() && response.status() !== 404) {
          throw new Error(`Album cleanup returned HTTP ${response.status()}.`);
        }
      }
      for (const performance of [...current.performances.values()].reverse()) {
        const response = await currentApi.delete(
          'voorstellingen',
          performance.id,
          token,
        );
        if (!response.ok() && response.status() !== 404) {
          throw new Error(`Performance cleanup returned HTTP ${response.status()}.`);
        }
      }
      const usersToDelete = await currentApi.list<User>('users', token);
      const fixtureUserIds = new Set(
        [...current.users.values()].map((user) => user.record.id),
      );
      for (const user of usersToDelete.reverse()) {
        if (
          fixtureUserIds.has(user.id) ||
          current.signupUserIds.has(user.id) ||
          user.email?.includes(current.runId)
        ) {
          const response = await currentApi.delete('users', user.id, token);
          if (!response.ok() && response.status() !== 404) {
            throw new Error(`User cleanup returned HTTP ${response.status()}.`);
          }
        }
      }

      const remainingUsers = await currentApi.list<User>('users', token);
      const remainingPerformances = await currentApi.list<Performance>(
        'voorstellingen',
        token,
      );
      const remainingFolders = await currentApi.list<Folder>(
        'voorstellingen_folders',
        token,
      );
      expect(
        remainingUsers.some((user) => user.email.includes(current.runId)),
        'Temporary test users remain after cleanup',
      ).toBe(false);
      expect(
        remainingPerformances.some((performance) =>
          performance.titel.includes(current.runId),
        ),
        'Temporary performances remain after cleanup',
      ).toBe(false);
      expect(
        remainingFolders.some((folder) => folder.naam?.includes(current.runId)),
        'Temporary albums remain after cleanup',
      ).toBe(false);
    } catch (error) {
      throw new Error(`Cleanup failed: ${errorMessage(error)}`);
    } finally {
      if (requestContext) {
        await requestContext.dispose();
        requestContext = undefined;
      }
    }
  });

  test('alle vijf fotovelden zijn protected', async () => {
    expect(fixture().photoFieldsProtected).toBe(true);
  });

  test('optie D toegangsmatrix via List en getOne', async () => {
    const current = fixture();
    const folder = (key: string): Folder =>
      required(current.folders.get(key), `folder ${key}`);
    const ids = {
      tovedem: folder('tovedem').id,
      cloos: folder('cloos').id,
      mejotos: folder('mejotos').id,
      emptyMejotos: folder('emptyMejotos').id,
      orphan: folder('orphan').id,
    };
    const adultIds = [ids.tovedem, ids.cloos].sort();
    const allIds = [...current.targetFolderIds].sort();
    const expectations: Record<string, string[]> = {
      tovedem: adultIds,
      cloos: adultIds,
      'mejotos-player': [ids.mejotos],
      'mejotos-other-player': [],
      'mejotos-parent': [ids.mejotos],
      'mejotos-none': [],
      'adult-mejotos-grant': [...adultIds, ids.mejotos],
      visitor: [],
      beheer: allIds,
      bestuur: allIds,
      admin: allIds,
      'multi-beheer': allIds,
      'committee-tovedem': adultIds,
      'committee-none': [],
    };

    for (const [key, expected] of Object.entries(expectations)) {
      const token = await userToken(key);
      const records = await getApi().list<Folder>(
        'voorstellingen_folders',
        token,
        { fields: 'id' },
      );
      const actual = records
        .map((record) => record.id)
        .filter((id) => current.targetFolderIds.has(id))
        .sort();
      expect.soft(actual, `${key}: List API`).toEqual([...expected].sort());
    }

    const viewCases: Array<[string, string, boolean]> = [
      ['tovedem', ids.tovedem, true],
      ['tovedem', ids.mejotos, false],
      ['tovedem', ids.orphan, false],
      ['cloos', ids.cloos, true],
      ['mejotos-player', ids.mejotos, true],
      ['mejotos-player', ids.emptyMejotos, false],
      ['mejotos-player', ids.tovedem, false],
      ['mejotos-other-player', ids.mejotos, false],
      ['mejotos-parent', ids.mejotos, true],
      ['mejotos-none', ids.mejotos, false],
      ['adult-mejotos-grant', ids.mejotos, true],
      ['adult-mejotos-grant', ids.emptyMejotos, false],
      ['visitor', ids.mejotos, false],
      ['committee-none', ids.mejotos, false],
      ['committee-none', ids.emptyMejotos, false],
      ['beheer', ids.orphan, true],
      ['bestuur', ids.orphan, true],
      ['admin', ids.orphan, true],
      ['multi-beheer', ids.orphan, true],
    ];
    for (const [key, folderId, expected] of viewCases) {
      const token = await userToken(key);
      expect
        .soft(await canView(folderId, token), `${key}: getOne ${folderId}`)
        .toBe(expected);
    }
  });

  test('protected originals, thumbnails en downloads volgen de albumregel', async () => {
    const current = fixture();
    const folder = required(current.folders.get('mejotos'), 'Mejotos folder');
    const filename = required(current.photoFilename, 'test photo filename');
    const currentApi = getApi();
    const allowedFileToken = await currentApi.fileToken(
      await userToken('mejotos-player'),
    );
    const deniedFileToken = await currentApi.fileToken(
      await userToken('mejotos-other-player'),
    );
    const allowedUrl = currentApi.fileUrl(folder, filename, allowedFileToken);
    const deniedUrl = currentApi.fileUrl(folder, filename, deniedFileToken);
    const cases: Array<{ label: string; url: string; expected: number[] }> = [
      { label: 'allowed original', url: allowedUrl, expected: [200] },
      { label: 'denied original', url: deniedUrl, expected: [403, 404] },
      {
        label: 'missing token',
        url: currentApi.fileUrl(folder, filename),
        expected: [403, 404],
      },
      {
        label: 'allowed thumbnail',
        url: currentApi.fileUrl(folder, filename, allowedFileToken, {
          thumb: '100x100',
        }),
        expected: [200],
      },
      {
        label: 'denied thumbnail',
        url: currentApi.fileUrl(folder, filename, deniedFileToken, {
          thumb: '100x100',
        }),
        expected: [403, 404],
      },
      {
        label: 'allowed download',
        url: currentApi.fileUrl(folder, filename, allowedFileToken, {
          download: true,
        }),
        expected: [200],
      },
      {
        label: 'denied download',
        url: currentApi.fileUrl(folder, filename, deniedFileToken, {
          download: true,
        }),
        expected: [403, 404],
      },
    ];
    for (const item of cases) {
      const response = await currentApi.getUrl(item.url);
      expect
        .soft(item.expected, `${item.label}; HTTP ${response.status()}`)
        .toContain(response.status());
    }
  });

  test('users, voorstellingen en albums kunnen geen rechten escaleren', async () => {
    const current = fixture();
    const member = required(current.users.get('mejotos-player'), 'member');
    const target = required(current.users.get('mejotos-none'), 'target');
    const otherPlayer = required(
      required(current.users.get('mejotos-other-player'), 'other player').record
        .speler,
      'other player relation',
    );
    const performance = required(current.performances.get('mejotos'), 'performance');
    const folder = required(current.folders.get('mejotos'), 'folder');
    const memberToken = await userToken('mejotos-player');
    const managerToken = await userToken('beheer');
    const adminUserToken = await userToken('admin');
    const committeeToken = await userToken('committee-tovedem');
    const adminRole = required(current.roleIds.get('admin'), 'admin role');
    const tovedemGroup = required(
      current.groupIds.get('Tovedem'),
      'Tovedem group',
    );
    const currentApi = getApi();

    await expectDenied('member cannot change own role', () =>
      currentApi.send('PATCH', recordPath('users', member.record.id), {
        token: memberToken,
        data: { rollen: [adminRole] },
      }),
    );
    await expectDenied('member cannot change own group', () =>
      currentApi.send('PATCH', recordPath('users', member.record.id), {
        token: memberToken,
        data: { groep: tovedemGroup },
      }),
    );
    await expectDenied('member cannot change own player', () =>
      currentApi.send('PATCH', recordPath('users', member.record.id), {
        token: memberToken,
        data: { speler: otherPlayer },
      }),
    );
    await expectDenied('member cannot grant own gallery access', () =>
      currentApi.send('PATCH', recordPath('users', member.record.id), {
        token: memberToken,
        data: { galerij_voorstellingen: [performance.id] },
      }),
    );
    await expectAllowed('member can change own non-security name', () =>
      currentApi.send('PATCH', recordPath('users', member.record.id), {
        token: memberToken,
        data: { name: 'TEST security renamed' },
      }),
    );
    await expectAllowed('beheer can grant another user gallery access', () =>
      currentApi.send('PATCH', recordPath('users', target.record.id), {
        token: managerToken,
        data: { galerij_voorstellingen: [performance.id] },
      }),
    );
    await expectDenied('beheer cannot change another user role', () =>
      currentApi.send('PATCH', recordPath('users', target.record.id), {
        token: managerToken,
        data: { rollen: [adminRole] },
      }),
    );
    await expectDenied('beheer cannot change another user group', () =>
      currentApi.send('PATCH', recordPath('users', target.record.id), {
        token: managerToken,
        data: { groep: tovedemGroup },
      }),
    );
    await expectDenied('beheer cannot change another user player', () =>
      currentApi.send('PATCH', recordPath('users', target.record.id), {
        token: managerToken,
        data: { speler: otherPlayer },
      }),
    );
    await expectDenied('member cannot change performance group', () =>
      currentApi.send('PATCH', recordPath('voorstellingen', performance.id), {
        token: memberToken,
        data: { groep: tovedemGroup },
      }),
    );
    await expectDenied('member cannot change performance cast', () =>
      currentApi.send('PATCH', recordPath('voorstellingen', performance.id), {
        token: memberToken,
        data: { spelers: [otherPlayer] },
      }),
    );
    await expectDenied('member cannot create album', () =>
      currentApi.send('POST', recordPath('voorstellingen_folders'), {
        token: memberToken,
        data: {
          naam: `X${current.runId}`,
          jaar: 2026,
          voorstelling: performance.id,
        },
      }),
    );
    await expectDenied('member cannot update album', () =>
      currentApi.send(
        'PATCH',
        recordPath('voorstellingen_folders', folder.id),
        { token: memberToken, data: { naam: `Y${current.runId}` } },
      ),
    );
    await expectDenied('member cannot delete album', () =>
      currentApi.delete('voorstellingen_folders', folder.id, memberToken),
    );
    await expectDenied('beheer cannot create album', () =>
      currentApi.send('POST', recordPath('voorstellingen_folders'), {
        token: managerToken,
        data: {
          naam: `Z${current.runId}`,
          jaar: 2026,
          voorstelling: performance.id,
        },
      }),
    );

    const createResponse = await expectAllowed('admin can create album', () =>
      currentApi.send('POST', recordPath('voorstellingen_folders'), {
        token: adminUserToken,
        data: {
          naam: `F${current.runId}`,
          jaar: 2026,
          voorstelling: performance.id,
        },
      }),
    );
    if (createResponse.ok()) {
      const secondFolder = (await createResponse.json()) as Folder;
      current.folderIds.add(secondFolder.id);
      await expectAllowed('committee can update album photos', () =>
        currentApi.send(
          'PATCH',
          recordPath('voorstellingen_folders', secondFolder.id),
          {
            token: committeeToken,
            multipart: {
              fotos: { name: 'test.png', mimeType: 'image/png', buffer: PNG },
            },
          },
        ),
      );
      await expectAllowed('admin can delete album', () =>
        currentApi.delete(
          'voorstellingen_folders',
          secondFolder.id,
          adminUserToken,
        ),
      );
      current.folderIds.delete(secondFolder.id);
    }
  });

  test('Test ervaring: publieke pagina\'s laden', async ({ page }) => {
    const cases: Array<[string, string]> = [
      ['/', 'Welkom bij'],
      ['/agenda', 'Agenda'],
      ['/contact', 'Contact formulier'],
      ['/privacy-beleid', 'Privacy'],
    ];
    for (const [path, heading] of cases) {
      const response = await page.goto(path);
      expect(response?.ok()).toBeTruthy();
      await expect(
        page.locator('h1').filter({ hasText: heading }).first(),
      ).toBeVisible();
    }
  });

  test('Test ervaring: publieke formulieren laden zonder verzenden', async ({
    page,
  }) => {
    const cases: Array<[string, string, string]> = [
      ['/signup', 'Account Aanmaken', 'Gebruikersnaam'],
      ['/wachtwoord-vergeten', 'Wachtwoord vergeten?', 'Verstuur reset-link'],
      ['/lid-worden', 'Lid worden', 'Voornaam'],
      ['/steunen', 'Steunen', 'Volledige naam'],
    ];
    for (const [path, title, field] of cases) {
      const response = await page.goto(path);
      expect(response?.ok()).toBeTruthy();
      await expect(
        page.locator('h1, mat-card-title').filter({ hasText: title }).first(),
      ).toBeVisible();
      await expect(
        page.locator('mat-label, button').filter({ hasText: field }).first(),
      ).toBeVisible();
    }
  });

  test('Test ervaring: account aanmaken en profiel', async ({ page }) => {
    const current = fixture();
    const username = `e2e${current.runId}`;
    const email = `gallery-security-signup-${current.runId}@example.invalid`;
    const password = `T${current.runId}Pass!`;
    await page.goto('/signup');
    await page.getByLabel('Gebruikersnaam').fill(username);
    await page.getByLabel('E-mail', { exact: true }).fill(email);
    await page.getByLabel('Naam', { exact: true }).fill('TEST signup');
    await page.getByLabel('Wachtwoord', { exact: true }).fill(password);
    await page
      .getByRole('textbox', { name: 'Wachtwoord Bevestigen', exact: true })
      .fill(password);
    await page
      .getByRole('button', { name: 'Account Aanmaken', exact: true })
      .click();
    await expect(page).toHaveURL(/\/profiel$/);
    await expect(
      page.getByRole('heading', { name: /TEST/ }).first(),
    ).toBeVisible();

    const created = (await getApi().list<User>('users', adminToken)).find(
      (user) => user.username === username,
    );
    expect(created, 'The signup user should exist in Test PocketBase').toBeDefined();
    if (created) current.signupUserIds.add(created.id);
  });

  test('Test ervaring: login, profiel en logout', async ({ page }) => {
    const user = required(fixture().users.get('tovedem'), 'browser member');
    await login(page, user);
    await logout(page);
  });

  test('Test ervaring: galerij en foto openen', async ({ page }) => {
    const current = fixture();
    const user = required(current.users.get('tovedem'), 'browser member');
    const folder = required(current.folders.get('tovedem'), 'browser folder');
    const folderName = required(folder.naam, 'browser folder name');
    await login(page, user);
    await page.goto('/galerij');
    const card = page.locator('app-folder-card').filter({ hasText: folderName });
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(new RegExp(`/galerij/${folder.id}$`));
    const photo = page.locator('mat-card.gallery img').first();
    await expect(photo).toBeVisible();
    await expect
      .poll(() =>
        photo.evaluate(
          (image): number => (image as HTMLImageElement).naturalWidth,
        ),
      )
      .toBeGreaterThan(0);
  });

  test('Test ervaring: beheer voorstellingen en toegangsdialoog', async ({
    page,
  }) => {
    const current = fixture();
    const admin = required(current.users.get('admin'), 'browser admin');
    const performance = required(
      current.performances.get('mejotos'),
      'browser performance',
    );
    await login(page, admin);
    await page.goto('/beheer-voorstellingen');
    await page.getByRole('tab', { name: /Gearchiveerd/ }).click();
    const row = page.locator('tr').filter({ hasText: performance.titel });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Wie kan dit zien?' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Speler:/).first()).toBeVisible();
    await dialog.getByRole('button', { name: 'Sluiten' }).last().click();
  });

  test('Test ervaring: beheer leden en galerijtoegang', async ({ page }) => {
    const current = fixture();
    const admin = required(current.users.get('admin'), 'browser admin');
    const member = required(current.users.get('tovedem'), 'browser member');
    await login(page, admin);
    await page.goto('/beheer-leden');
    await page
      .locator('input[matInput]')
      .first()
      .fill(member.record.username);
    const row = page.locator('tr').filter({
      hasText: member.record.username,
    });
    await expect(row).toBeVisible();
    const galleryAccessButton = row.getByRole('button', {
      name: 'Galerij toegang',
    });
    await expect(galleryAccessButton).toBeVisible();
    await galleryAccessButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Galerij toegang')).toBeVisible();
    await expect(
      dialog.getByText('Tovedem', { exact: false }).first(),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Annuleren' }).click();
  });

  test('Test ervaring: galerijfolder en toegangsdialoog', async ({ page }) => {
    const current = fixture();
    const admin = required(current.users.get('admin'), 'browser admin');
    const folder = required(current.folders.get('mejotos'), 'browser folder');
    await login(page, admin);
    await page.goto(`/galerij/${folder.id}`);
    const accessButton = page.getByRole('button', { name: 'Wie kan dit zien?' });
    await expect(accessButton).toBeVisible();
    await accessButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Verwachte toegang/).first()).toBeVisible();
    await dialog.getByRole('button', { name: 'Sluiten' }).last().click();
  });
});
