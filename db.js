// Base de datos dual:
// - Si hay DATABASE_URL (producción / staging / docker), usa PostgreSQL real con pg.
// - Si no hay DATABASE_URL (compu del estudiante), usa PGlite (PostgreSQL embebido en archivo local o memoria)
//   sin necesidad de instalar Postgres ni Docker.
import pg from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_URL = process.env.DATABASE_URL || "";

function isMultiStatement(sql) {
  const stripped = String(sql).replace(/'(?:''|[^'])*'/g, "");
  const parts = stripped.split(";").map((s) => s.trim()).filter(Boolean);
  return parts.length > 1;
}

async function createDb() {
  if (DATABASE_URL) {
    const pool = new pg.Pool({ connectionString: DATABASE_URL });
    return {
      isLocal: false,
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      connect: () => pool.connect(),
      close: () => pool.end(),
    };
  }

  // Carga dinámica para que en producción (Docker 256 MB) nunca se cargue WASM de PGlite.
  const { PGlite } = await import("@electric-sql/pglite");
  const target = process.env.LOCAL_DB_DIR;
  let pglite;
  if (target === "memory") {
    pglite = new PGlite();
  } else {
    const dir = path.resolve(target || path.join(__dirname, ".data", "pg"));
    await fs.mkdir(path.dirname(dir), { recursive: true });
    pglite = new PGlite(dir);
  }

  let queue = Promise.resolve();
  const acquire = () => {
    let release;
    const prev = queue;
    queue = new Promise((res) => { release = res; });
    return prev.then(() => release);
  };
  const withLock = async (fn) => {
    const release = await acquire();
    try {
      return await fn();
    } finally {
      release();
    }
  };

  const runExec = async (sql) => {
    await pglite.exec(sql);
    return { rows: [], rowCount: 0 };
  };
  const runQuery = async (sql, params) => {
    if (params === undefined && isMultiStatement(sql)) return runExec(sql);
    const res = await pglite.query(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  };

  return {
    isLocal: true,
    query: (sql, params) => withLock(() => runQuery(sql, params)),
    exec: (sql) => withLock(() => runExec(sql)),
    connect: async () => {
      const release = await acquire();
      let freed = false;
      return {
        query: (sql, params) => runQuery(sql, params),
        exec: (sql) => runExec(sql),
        release: () => {
          if (!freed) {
            freed = true;
            release();
          }
        },
      };
    },
    close: () => withLock(() => pglite.close()),
  };
}

export const db = await createDb();
