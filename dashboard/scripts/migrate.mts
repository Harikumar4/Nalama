import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

class MigrateConstant {
  static readonly DIR = path.resolve(import.meta.dirname, "../../supabase/migrations");
  static readonly SCHEMA = "supabase_migrations";
  static readonly TABLE = "schema_migrations";
  static readonly ENV_URL = "SUPABASE_DB_URL";
}

class MigrateConfigError extends Error {
  constructor() {
    super(`${MigrateConstant.ENV_URL} is not set. Run with --env-file=.env.local.`);
    this.name = "MigrateConfigError";
  }
}

class Migrator {
  static async files(): Promise<string[]> {
    const names = await readdir(MigrateConstant.DIR);
    return names.filter((name) => name.endsWith(".sql")).sort();
  }

  static async run(): Promise<void> {
    const url = process.env[MigrateConstant.ENV_URL];
    if (!url) throw new MigrateConfigError();
    const sql = postgres(url, { max: 1, prepare: false, onnotice: () => undefined });
    try {
      await sql.unsafe(`create schema if not exists ${MigrateConstant.SCHEMA}`);
      await sql.unsafe(
        `create table if not exists ${MigrateConstant.SCHEMA}.${MigrateConstant.TABLE} (
          version text primary key,
          statements text[],
          name text
        )`,
      );
      const applied = await sql.unsafe<{ version: string }[]>(
        `select version from ${MigrateConstant.SCHEMA}.${MigrateConstant.TABLE}`,
      );
      const done = new Set(applied.map((row) => row.version));
      for (const file of await Migrator.files()) {
        const version = file.split("_")[0];
        if (done.has(version)) {
          console.log(`already applied  ${file}`);
          continue;
        }
        const text = await readFile(path.join(MigrateConstant.DIR, file), "utf8");
        await sql.begin(async (tx) => {
          await tx.unsafe(text);
          await tx.unsafe(
            `insert into ${MigrateConstant.SCHEMA}.${MigrateConstant.TABLE} (version, name, statements) values ($1, $2, $3)`,
            [version, file.replace(/\.sql$/, ""), [text]],
          );
        });
        console.log(`applied          ${file}`);
      }
    } finally {
      await sql.end();
    }
  }
}

Migrator.run().catch((error: unknown) => {
  if (error instanceof MigrateConfigError) {
    console.error(error.message);
  } else if (error instanceof postgres.PostgresError) {
    console.error(`migration failed | code=${error.code} | ${error.message}${error.detail ? ` | ${error.detail}` : ""}`);
  } else if (error instanceof Error) {
    console.error(`migration failed | ${error.name}${"code" in error ? ` | code=${String(error.code)}` : ""}`);
  } else {
    console.error("migration failed");
  }
  process.exitCode = 1;
});
