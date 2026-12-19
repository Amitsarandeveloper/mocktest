#!/usr/bin/env node
/**
 * Local development database.
 *
 * Starts an embedded PostgreSQL server (no system install required) and keeps it
 * running in the foreground. Data lives in `.local/pgdata`, so stopping and
 * starting the script keeps your data.
 *
 *   npm run db:dev
 *
 * Connection string used by `.env`:
 *   postgresql://postgres:postgres@127.0.0.1:55432/cuet?schema=public
 */
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.PG_DATA_DIR || path.join(process.cwd(), ".local", "pgdata");
const PORT = Number(process.env.PG_PORT || 55432);
const USER = process.env.PG_USER || "postgres";
const PASSWORD = process.env.PG_PASSWORD || "postgres";
const DATABASE = process.env.PG_DATABASE || "cuet";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (message) => {
    // Postgres is chatty; only surface warnings and errors.
    if (/error|fatal|warning/i.test(message)) console.error(`[pg] ${message}`);
  },
  onError: (error) => console.error("[pg]", error),
});

async function main() {
  // initdb refuses to run against a non-empty directory, so only initialise on
  // the very first start.
  if (!fs.existsSync(path.join(DATA_DIR, "PG_VERSION"))) {
    await pg.initialise();
  }
  await pg.start();

  // Windows clusters default to a WIN1252 locale, which cannot store Hindi or
  // other non-Latin text. Make sure the app database is UTF-8.
  const admin = pg.getPgClient();
  await admin.connect();
  const { rows: existing } = await admin.query(
    "select pg_encoding_to_char(encoding) as encoding from pg_database where datname = $1",
    [DATABASE]
  );

  if (existing.length === 0) {
    await admin.query(
      `CREATE DATABASE "${DATABASE.replace(/"/g, '""')}" WITH ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0`
    );
    console.log(`[pg] created database "${DATABASE}" (UTF8)`);
  } else if (existing[0].encoding !== "UTF8") {
    console.log(
      `[pg] database "${DATABASE}" is ${existing[0].encoding}; recreating it as UTF8`
    );
    await admin.query(`DROP DATABASE "${DATABASE.replace(/"/g, '""')}" WITH (FORCE)`);
    await admin.query(
      `CREATE DATABASE "${DATABASE.replace(/"/g, '""')}" WITH ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0`
    );
  } else {
    console.log(`[pg] database "${DATABASE}" already exists (UTF8)`);
  }

  const { rows } = await admin.query("select version()");
  await admin.end();

  console.log(`[pg] ${rows[0].version}`);
  console.log(`[pg] ready at postgresql://${USER}:${PASSWORD}@127.0.0.1:${PORT}/${DATABASE}?schema=public`);
  console.log("[pg] press Ctrl+C to stop");

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`\n[pg] received ${signal}, stopping...`);
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Keep the process (and therefore the Postgres child process) alive.
  setInterval(() => {}, 60_000);
}

main().catch(async (error) => {
  console.error("[pg] failed to start:", error);
  try {
    await pg.stop();
  } catch {}
  process.exit(1);
});
