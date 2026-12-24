import fs from 'node:fs';
import path from 'node:path';
import type { User } from '../src/shared/types.ts';
import { createSeedDatabase, type KikoDatabase, type StoredUser } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'kiko-db.json');

let dbInstance: KikoDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): KikoDatabase {
  if (dbInstance) return dbInstance;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as KikoDatabase;
      if (
        parsed &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.orders) &&
        Array.isArray(parsed.categories) &&
        parsed.categories.length >= 9
      ) {
        dbInstance = parsed;
        return dbInstance;
      }
    }
  } catch (err) {
    console.warn('KIKO store read failed, re-seeding fresh state:', err);
  }
  dbInstance = createSeedDatabase();
  saveDb();
  return dbInstance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  try {
    ensureDir();
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(dbInstance, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist KIKO store:', err);
  }
}

export function sanitizeUser(user: StoredUser): User {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export function interpolateCoord(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  progress: number,
): { lat: number; lng: number } {
  const t = Math.max(0, Math.min(100, progress)) / 100;
  // Subtle natural urban curve offset so rider doesn't just cut across water/blocks
  const arc = Math.sin(t * Math.PI) * 0.0022;
  return {
    lat: Number((startLat + (endLat - startLat) * t + arc).toFixed(6)),
    lng: Number((startLng + (endLng - startLng) * t - arc * 0.5).toFixed(6)),
  };
}
