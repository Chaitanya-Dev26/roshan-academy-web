import postgres from "postgres";

/**
 * Direct database access for test setup and clean-up only (verifying the test email, creating test lessons).
 * Uses the local database from .env.local. Refuses anything that isn't localhost, so a test run can never
 * touch production data.
 */
process.loadEnvFile?.(".env.local");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is missing: e2e tests need the local database from .env.local");
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) throw new Error(`e2e tests only run against a local database, not ${host}`);

export const sql = postgres(url, { max: 2, prepare: false, onnotice: () => {} });

export const TEST_MODULE_SLUG = "e2e-test-module";
export const TEST_EMAIL_DOMAIN = "e2e.example.test";

/** A published Starter module with a free-preview lesson and a locked lesson (no videos needed) */
export async function createTestModule() {
  await removeTestData();
  const [m] = await sql<{ id: string }[]>`
    insert into module (slug, title, description, position, min_tier, published)
    values (${TEST_MODULE_SLUG}, 'E2E test module', 'Created by the end-to-end tests', 9999, 'starter', true)
    returning id`;
  await sql`
    insert into lesson (module_id, slug, title, position, is_free_preview, published) values
      (${m!.id}, 'free-lesson', 'E2E free lesson', 1, true, true),
      (${m!.id}, 'paid-lesson', 'E2E paid lesson', 2, false, true)`;
}

/** Deletes test students (sessions, grants and progress cascade) and the test module (its lessons cascade) */
export async function removeTestData() {
  await sql`delete from "user" where email like ${"%@" + TEST_EMAIL_DOMAIN}`;
  await sql`delete from module where slug = ${TEST_MODULE_SLUG}`;
}

export async function markEmailVerified(email: string) {
  await sql`update "user" set email_verified = true where email = ${email}`;
}

export async function userId(email: string) {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  if (!u) throw new Error(`No user ${email}`);
  return u.id;
}

export async function liveSessionCount(email: string) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from session s join "user" u on u.id = s.user_id
    where u.email = ${email} and s.expires_at > now()`;
  return r!.n;
}

/** A real lesson with an encoded video that anyone signed in can watch, if the local database has one */
export async function findFreeVideoLesson() {
  const [l] = await sql<{ href: string }[]>`
    select '/learn/' || m.slug || '/' || l.slug as href from lesson l join module m on m.id = l.module_id
    where m.published and l.published and l.is_free_preview and l.video_status = 'ready' limit 1`;
  return l?.href ?? null;
}
