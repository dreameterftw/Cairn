/** Small promise wrapper around IndexedDB. */
const NAME = "cairn";
export type Table = "queue" | "sessions";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(NAME, 1);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore("queue", { keyPath: "id" });
      opening.result.createObjectStore("sessions", { keyPath: "id" });
    };
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });
}

async function run<T>(table: Table, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const job = db.transaction(table, mode);
      const result = work(job.objectStore(table));
      job.oncomplete = () => resolve(result.result);
      job.onerror = () => reject(job.error);
      job.onabort = () => reject(job.error);
    });
  } finally {
    db.close();
  }
}

export const db = {
  put: <T,>(table: Table, row: T) => run(table, "readwrite", (s) => s.put(row)),
  get: <T,>(table: Table, id: string) => run<T | undefined>(table, "readonly", (s) => s.get(id)),
  all: <T,>(table: Table) => run<T[]>(table, "readonly", (s) => s.getAll()),
  remove: (table: Table, id: string) => run(table, "readwrite", (s) => s.delete(id)),
};
