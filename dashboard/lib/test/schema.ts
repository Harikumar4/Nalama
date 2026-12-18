import postgres from "postgres";
import ts from "typescript";

export type SchemaColumn = { type: string; nullable: boolean; optionalOnInsert: boolean; generated: boolean };

export type SchemaTables = Record<string, Record<string, SchemaColumn>>;

export type SchemaFunctions = Record<string, Record<string, string>>;

export class SchemaConstant {
  static readonly TYPES_FILE = "lib/supabase/database.ts";
  static readonly TYPE_MAP: Record<string, string> = {
    uuid: "string",
    text: "string",
    date: "string",
    "timestamp with time zone": "string",
    "time without time zone": "string",
    integer: "number",
    boolean: "boolean",
    jsonb: "Json",
    "integer[]": "number[]",
    "uuid[]": "string[]",
    "text[]": "string[]",
    "timestamp with time zone[]": "string[]",
    "extensions.vector(384)": "string",
    "vector(384)": "string",
  };
}

export class SchemaTypeError extends Error {
  constructor(databaseType: string) {
    super(`No TypeScript type is mapped for the database type ${databaseType}.`);
    this.name = "SchemaTypeError";
  }
}

export class SchemaReader {
  static plain(type: string): string {
    return type.replace(/^\((.*)\)\[\]$/, "$1[]");
  }

  static fromTypes(source: string): { tables: SchemaTables; functions: SchemaFunctions } {
    const file = ts.createSourceFile("database.ts", source, ts.ScriptTarget.Latest, true);
    const tables: SchemaTables = {};
    const functions: SchemaFunctions = {};
    const members = (node: ts.Node | undefined): ts.PropertySignature[] =>
      node && ts.isTypeLiteralNode(node) ? node.members.filter(ts.isPropertySignature) : [];
    const nameOf = (member: ts.PropertySignature): string => member.name.getText(file).replace(/^"|"$/g, "");
    const find = (list: ts.PropertySignature[], name: string): ts.PropertySignature | undefined => list.find((member) => nameOf(member) === name);
    const alias = file.statements.find((node): node is ts.TypeAliasDeclaration => ts.isTypeAliasDeclaration(node) && node.name.text === "Database");
    const schema = find(members(alias?.type), "public");
    const groups = members(schema?.type);
    for (const table of members(find(groups, "Tables")?.type)) {
      const sides = members(table.type);
      const row = members(find(sides, "Row")?.type);
      const insert = members(find(sides, "Insert")?.type);
      const columns: Record<string, SchemaColumn> = {};
      for (const column of row) {
        const text = column.type?.getText(file) ?? "";
        const inInsert = find(insert, nameOf(column));
        columns[nameOf(column)] = {
          type: SchemaReader.plain(text.replace(/ \| null$/, "")),
          nullable: / \| null$/.test(text),
          optionalOnInsert: inInsert ? Boolean(inInsert.questionToken) : false,
          generated: !inInsert,
        };
      }
      tables[nameOf(table)] = columns;
    }
    for (const fn of members(find(groups, "Functions")?.type)) {
      const args = members(find(members(fn.type), "Args")?.type);
      functions[nameOf(fn)] = Object.fromEntries(args.map((arg) => [nameOf(arg), SchemaReader.plain((arg.type?.getText(file) ?? "").replace(/ \| null$/, ""))]));
    }
    return { tables, functions };
  }

  static async fromDatabase(url: string): Promise<{ tables: SchemaTables; functions: SchemaFunctions }> {
    const sql = postgres(url, { max: 1, prepare: false, onnotice: () => undefined });
    try {
      const columns = await sql<{ table: string; column: string; type: string; notnull: boolean; hasdefault: boolean; generated: string }[]>`
        select c.relname as table, a.attname as column, format_type(a.atttypid, a.atttypmod) as type,
               a.attnotnull as notnull, a.atthasdef as hasdefault, a.attgenerated as generated
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped`;
      const tables: SchemaTables = {};
      for (const row of columns) {
        const type = SchemaConstant.TYPE_MAP[row.type];
        if (!type) throw new SchemaTypeError(row.type);
        tables[row.table] ??= {};
        tables[row.table][row.column] = {
          type,
          nullable: !row.notnull,
          optionalOnInsert: row.generated === "" && (row.hasdefault || !row.notnull),
          generated: row.generated !== "",
        };
      }
      const args = await sql<{ name: string; names: string[] | null; types: string[] }[]>`
        select p.proname as name, p.proargnames as names,
               array(select format_type(t, null) from unnest(p.proargtypes::oid[]) as t) as types
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`;
      const functions: SchemaFunctions = {};
      for (const row of args) {
        functions[row.name] = Object.fromEntries(
          (row.names ?? []).map((name, index) => {
            const type = SchemaConstant.TYPE_MAP[row.types[index]];
            if (!type) throw new SchemaTypeError(row.types[index]);
            return [name, type];
          }),
        );
      }
      return { tables, functions };
    } finally {
      await sql.end();
    }
  }
}
