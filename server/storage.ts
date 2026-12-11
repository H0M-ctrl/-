import fs from 'node:fs';
import path from 'node:path';
import type { QuestionItem } from '../shared/types.ts';

interface StoredData {
  customQuestionsByRoom: Record<string, QuestionItem[]>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'h0m-store.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): StoredData {
  try {
    ensureDataDir();
    if (!fs.existsSync(STORE_FILE)) {
      return { customQuestionsByRoom: {} };
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredData>;
    return {
      customQuestionsByRoom:
        parsed && typeof parsed.customQuestionsByRoom === 'object' && parsed.customQuestionsByRoom
          ? parsed.customQuestionsByRoom
          : {},
    };
  } catch {
    return { customQuestionsByRoom: {} };
  }
}

export function saveStore(data: StoredData): void {
  try {
    ensureDataDir();
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch {
    // Non-fatal in read-only/ephemeral sandboxes; room state remains active in memory
  }
}
