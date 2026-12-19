// Responsibility: in-memory stand-in for the parts of the Supabase client the app uses. It
// applies filters for real, so a missing project filter makes the isolation tests fail.
type Row = Record<string, unknown>;
type Reply = { data: Row[] | null; error: { code: string } | null };

/** Tables that allow one row per project, as in the migrations. */
const ONE_PER_PROJECT = ["action_plans"];

/** Reads a column, or a value inside a JSON column written as `column->>key`. */
function read(row: Row, path: string): unknown {
  const [column, key] = path.split("->>");
  return key ? String((row[column] as Row)[key]) : row[column];
}

export function createFakeSupabase(tables: Record<string, Row[]>) {
  return {
    from(table: string) {
      const rowsOf = () => (tables[table] ??= []);
      const filters: Array<(row: Row) => boolean> = [];
      const sorts: Array<(a: Row, b: Row) => number> = [];
      let columns: string[] | null = null;
      let window: [number, number] | null = null;
      let change: ((matching: Row[]) => Row[]) | null = null;

      let inserted: Row[] = [];
      const isDuplicate = () =>
        ONE_PER_PROJECT.includes(table) &&
        inserted.some((row) => rowsOf().some((existing) => existing.project_id === row.project_id));

      const run = (): Row[] => {
        const matching = rowsOf().filter((row) => filters.every((matches) => matches(row)));
        let rows = change ? change(matching) : matching;
        if (sorts.length) {
          rows = [...rows].sort((a, b) => sorts.reduce((result, sort) => result || sort(a, b), 0));
        }
        if (window) rows = rows.slice(window[0], window[1] + 1);
        const selected = columns;
        return selected
          ? rows.map((row) => Object.fromEntries(selected.map((name) => [name, row[name]])))
          : rows;
      };
      const where = (matches: (row: Row) => boolean) => {
        filters.push(matches);
        return query;
      };
      const compare = (row: Row, condition: string) => {
        const [, name, operator, value] = /^(\w+)\.(neq|lt)\.(.+)$/.exec(condition)!;
        return operator === "neq" ? row[name] !== value : String(row[name]) < value;
      };
      const query = {
        select(list: string) {
          columns = list.split(",").map((name) => name.trim());
          return query;
        },
        insert(input: Row | Row[]) {
          inserted = [input].flat();
          change = () => {
            const added = [input].flat().map((row) => ({
              id: crypto.randomUUID(),
              created_at: new Date().toISOString(),
              ...row,
            }));
            rowsOf().push(...added);
            return added;
          };
          return query;
        },
        update(values: Row) {
          change = (matching) => matching.map((row) => Object.assign(row, values));
          return query;
        },
        delete() {
          change = (matching) => {
            tables[table] = rowsOf().filter((row) => !matching.includes(row));
            return matching;
          };
          return query;
        },
        eq: (name: string, value: unknown) => where((row) => read(row, name) === value),
        neq: (name: string, value: unknown) => where((row) => row[name] !== value),
        in: (name: string, values: unknown[]) => where((row) => values.includes(row[name])),
        gte: (name: string, value: string) => where((row) => String(row[name]) >= value),
        lte: (name: string, value: string) => where((row) => String(row[name]) <= value),
        or: (text: string) => where((row) => text.split(",").some((condition) => compare(row, condition))),
        order(name: string, { ascending = true } = {}) {
          sorts.push((a, b) => String(a[name]).localeCompare(String(b[name])) * (ascending ? 1 : -1));
          return query;
        },
        limit(count: number) {
          window = [0, count - 1];
          return query;
        },
        range(from: number, to: number) {
          window = [from, to];
          return query;
        },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        single: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: Reply) => unknown) =>
          resolve(isDuplicate() ? { data: null, error: { code: "23505" } } : { data: run(), error: null }),
      };
      return query;
    },
  };
}
