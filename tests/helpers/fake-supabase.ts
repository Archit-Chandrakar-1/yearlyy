// Responsibility: in-memory stand-in for the parts of the Supabase client the app uses. It
// applies filters for real, so a missing project filter makes the isolation tests fail.
type Row = Record<string, unknown>;
/** The logged-in user in tests. */
export const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const OTHER_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const USER_EMAIL = "me@example.com";

const createFakeAuth = (userId: string | null) => ({
  getClaims: async () => ({ data: userId ? { claims: { sub: userId, email: USER_EMAIL } } : null, error: null }),
});

type Reply = { data: Row[] | null; error: { code: string } | null };

/** Tables that allow one row per project, as in the migrations. */
const ONE_PER_PROJECT = ["action_plans", "career_reviews"];

/** Reads a column, or a value inside a JSON column written as `column->>key`. */
function read(row: Row, path: string): unknown {
  const [column, key] = path.split("->>");
  return key ? String((row[column] as Row)[key]) : row[column];
}

/** Row level security is left out on purpose: the app's own filters have to hold without it. */
export function createFakeSupabase(tables: Record<string, Row[]>, userId: string | null = USER_ID) {
  // Everyone has confirmed their age, unless a test says otherwise.
  tables.age_confirmations ??= [USER_ID, OTHER_USER_ID].map((id) => ({ user_id: id, age_confirmed: true }));
  return {
    auth: createFakeAuth(userId),
    // project_coverage, the only function the app calls. tests/database.test.ts covers the real one.
    rpc: async (_name: string, { target_project: projectId }: { target_project: string }) => {
      const counts = new Map<string | null, number>();
      for (const row of (tables.normalized_records ?? []).filter(({ project_id }) => project_id === projectId)) {
        const month = row.occurred_on ? String(row.occurred_on).slice(0, 7) : null;
        counts.set(month, (counts.get(month) ?? 0) + 1);
      }
      return { data: [...counts].map(([month, entries]) => ({ month, entries })), error: null };
    },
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
        const [, name, operator, value] = /^(\w+)\.(neq|lt|ilike)\.(.+)$/.exec(condition)!;
        if (operator === "ilike") {
          return String(row[name] ?? "").toLowerCase().includes(value.replaceAll("%", "").toLowerCase());
        }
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
        upsert(input: Row) {
          change = () => {
            tables[table] = [...rowsOf().filter(({ user_id }) => user_id !== input.user_id), input];
            return [input];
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
          sorts.push(
            (a, b) => String(a[name]).localeCompare(String(b[name]), "en", { numeric: true }) * (ascending ? 1 : -1),
          );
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

/** A client whose every request fails, as when the database cannot be reached. */
export function createFailingSupabase() {
  const reply = {
    data: null,
    error: { message: "TypeError: fetch failed at db.internal-host", code: "", details: "secret detail", hint: "" },
  };
  const query: unknown = new Proxy(() => query, {
    get: (_target, name) => (name === "then" ? (resolve: (value: typeof reply) => unknown) => resolve(reply) : query),
    apply: () => query,
  });
  return { auth: createFakeAuth(USER_ID), from: () => query, rpc: async () => reply };
}
