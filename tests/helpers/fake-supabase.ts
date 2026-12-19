// Responsibility: in-memory stand-in for the parts of the Supabase client the app uses. It
// applies filters for real, so a missing project filter makes the isolation tests fail.
type Row = Record<string, unknown>;

export function createFakeSupabase(tables: Record<string, Row[]>) {
  return {
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      let columns: string[] | null = null;
      let window: [number, number] | null = null;

      const run = () => {
        let rows = (tables[table] ?? []).filter((row) => filters.every((matches) => matches(row)));
        if (window) rows = rows.slice(window[0], window[1] + 1);
        const selected = columns;
        if (selected) rows = rows.map((row) => Object.fromEntries(selected.map((name) => [name, row[name]])));
        return rows;
      };
      const where = (matches: (row: Row) => boolean) => {
        filters.push(matches);
        return query;
      };
      const query = {
        select(list: string) {
          columns = list.split(",").map((name) => name.trim());
          return query;
        },
        eq: (name: string, value: unknown) => where((row) => row[name] === value),
        in: (name: string, values: unknown[]) => where((row) => values.includes(row[name])),
        gte: (name: string, value: string) => where((row) => String(row[name]) >= value),
        lte: (name: string, value: string) => where((row) => String(row[name]) <= value),
        order: () => query,
        range(from: number, to: number) {
          window = [from, to];
          return query;
        },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: { data: Row[]; error: null }) => unknown) =>
          resolve({ data: run(), error: null }),
      };
      return query;
    },
  };
}
