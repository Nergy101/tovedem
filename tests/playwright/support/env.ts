import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
const repoRoot = process.cwd();

const TEST_PB_ORIGINS = new Set([
  'https://pocketbase.nergy.space',
  'http://127.0.0.1:8090',
  'http://localhost:8090',
]);

export interface TestConfig {
  pbUrl: string;
  pbEmail: string;
  pbPassword: string;
  authCollection: string;
  delayMs: number;
}

function readTestEnv(): Record<string, string | undefined> {
  const values: Record<string, string | undefined> = { ...process.env };
  const envPath = path.join(repoRoot, '.env.test');
  if (!existsSync(envPath)) return values;

  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(
      /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/,
    );
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!values[match[1]]) values[match[1]] = value;
  }
  return values;
}

function requiredValue(
  values: Record<string, string | undefined>,
  key: string,
): string {
  const value = values[key];
  if (!value) {
    throw new Error(`Missing ${key}; fill the gitignored .env.test file.`);
  }
  return value;
}

/**
 * Loads only .env.test and refuses non-Test PocketBase origins.
 * Credentials are kept in memory and are never logged by the tests.
 */
export function loadTestConfig(): TestConfig {
  const values = readTestEnv();
  const pbUrl = requiredValue(values, 'PB_URL');
  const pbEmail = requiredValue(values, 'PB_EMAIL');
  const pbPassword = requiredValue(values, 'PB_PASSWORD');

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(pbUrl);
  } catch {
    throw new Error('PB_URL is not a valid URL.');
  }
  if (!TEST_PB_ORIGINS.has(parsedUrl.origin)) {
    throw new Error(
      `Refusing non-Test PocketBase origin ${parsedUrl.origin}. ` +
        'Use pocketbase.nergy.space or a local PocketBase on port 8090.',
    );
  }

  const delayMs = Number(values.GALLERY_SECURITY_DELAY_MS ?? 750);
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new Error('GALLERY_SECURITY_DELAY_MS must be a non-negative number.');
  }

  return {
    pbUrl,
    pbEmail,
    pbPassword,
    authCollection: values.PB_AUTH_COLLECTION || '_superusers',
    delayMs,
  };
}
