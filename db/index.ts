import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

const client =
  globalForDb.pg ??
  postgres(env.DATABASE_URL, {
    max: env.NODE_ENV === "production" ? 5 : 10,
    // Neon's pooled (PgBouncer) endpoint doesn't support prepared statements
    prepare: false,
    // While the database can't be reached, every page fails. By default the pause before the next try grows to 20 seconds,
    // so the pages would go on failing that long after it's back. One second is enough.
    backoff: (attempt: number) => Math.min(3 ** attempt / 100, 1),
    connect_timeout: 10,
  });

if (env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
export { schema };
