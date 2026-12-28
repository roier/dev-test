import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_DB_PATH = path.resolve(__dirname, '../../data/users.json');

/**
 * Initialize a lowdb JSON database instance backed by a JSON file on disk.
 * Uses Low + JSONFile directly so file persistence works consistently even when NODE_ENV=test
 * (lowdb's JSONFilePreset swaps to an in-memory adapter under NODE_ENV=test).
 * @param {string} [dbPath] - Optional path to the JSON database file.
 */
export async function createDb(dbPath) {
  const resolvedPath = dbPath || process.env.DB_PATH || DEFAULT_DB_PATH;
  const adapter = new JSONFile(resolvedPath);
  const db = new Low(adapter, { users: [] });
  await db.read();
  return db;
}
