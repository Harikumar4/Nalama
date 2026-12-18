import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SchemaConstant, SchemaReader } from "@/lib/test/schema";

const url = process.env.SUPABASE_DB_URL ?? "";

describe("database.ts against the real database", () => {
  it("lists the same tables, columns, types, empty-ability and insert rules", async () => {
    const source = await readFile(path.resolve(process.cwd(), SchemaConstant.TYPES_FILE), "utf8");
    const written = SchemaReader.fromTypes(source).tables;
    const real = (await SchemaReader.fromDatabase(url)).tables;
    expect(Object.keys(written).sort()).toEqual(Object.keys(real).sort());
    for (const table of Object.keys(real)) {
      expect(written[table], table).toEqual(real[table]);
    }
  });

  it("lists the same functions with the same inputs", async () => {
    const source = await readFile(path.resolve(process.cwd(), SchemaConstant.TYPES_FILE), "utf8");
    const written = SchemaReader.fromTypes(source).functions;
    const real = (await SchemaReader.fromDatabase(url)).functions;
    expect(Object.keys(written).sort()).toEqual(Object.keys(real).sort());
    for (const name of Object.keys(real)) {
      expect(written[name], name).toEqual(real[name]);
    }
  });
});
