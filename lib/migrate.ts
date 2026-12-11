import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pool, transaction } from "./db";
import { hashPassword } from "./password";

const dbDir = path.join(process.cwd(), "db");

/** Applies db/migrations/*.sql once each, loads optional demo data, ensures the super admin exists. */
export async function prepareDatabase() {
  await pool.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
  );

  const files = readdirSync(path.join(dbDir, "migrations"))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await transaction(async (client) => {
      // The advisory lock keeps concurrent starts from applying the same file twice.
      await client.query("select pg_advisory_xact_lock(727001)");
      const done = await client.query("select 1 from schema_migrations where name = $1", [file]);
      if (done.rowCount) return;
      await client.query(readFileSync(path.join(dbDir, "migrations", file), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }

  await transaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(727002)");
    const wantsDemo = process.env.SEED_DEMO_DATA === "true";
    const empty = (await client.query("select 1 from semesters limit 1")).rowCount === 0;
    if (wantsDemo && empty) {
      await client.query(readFileSync(path.join(dbDir, "demo", "demo.sql"), "utf8"));
    }

    const hasUsers = (await client.query("select 1 from users limit 1")).rowCount !== 0;
    if (!hasUsers) {
      const username = process.env.SUPER_ADMIN_USERNAME ?? "admin";
      const password = process.env.SUPER_ADMIN_PASSWORD ?? "123456";
      await client.query(
        `insert into users (username, full_name, password_hash, role, must_change_password)
         values ($1, 'Quản trị hệ thống', $2, 'super_admin', true)`,
        [username, await hashPassword(password)]
      );
    }
  });
}
