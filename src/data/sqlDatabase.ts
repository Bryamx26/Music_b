export type SqlValue = string | number | null;

/** The few SQLite operations the app needs. Lets the repositories run on the phone and in Node. */
export interface SqlDatabase {
  /** Runs one or more statements without parameters. */
  execute(sql: string): void;
  run(sql: string, params?: readonly SqlValue[]): void;
  all<Row>(sql: string, params?: readonly SqlValue[]): Row[];
  first<Row>(sql: string, params?: readonly SqlValue[]): Row | null;
  /** Cancels every change when the work throws. */
  transaction(work: () => void): void;
}
