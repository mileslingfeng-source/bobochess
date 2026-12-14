import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface TelemetryErrorRecord {
  id: string;
  timestamp: string;
  lastSeenAt: string;
  occurrences: number;
  kind: 'error' | 'rejection' | 'react' | 'webgl' | 'sync' | 'manual';
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  ip?: string;
  accountId?: string;
  playerName?: string;
  matchId?: string;
  roundLabel?: string;
  phase?: string;
  screenshotFile?: string;
  screenshotBytes?: number;
}

export interface TelemetryStats {
  totalReports: number;
  maxReports: number;
  retentionDays: number;
  screenshotFiles: number;
  diskUsedBytes: number;
  maxDiskBytes: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data', 'telemetry');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const SHOTS_DIR = path.join(DATA_DIR, 'shots');

const MAX_REPORTS = 100;
const RETENTION_DAYS = 7;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;
const MAX_DISK_BYTES = 12 * 1024 * 1024; // 12 MB hard cap for screenshot folder
const MAX_SINGLE_SHOT_BYTES = 140 * 1024; // 140 KB max per compressed JPEG/WebP screenshot
const DEDUP_WINDOW_MS = 60_000; // Merge identical errors within 60s

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

class CrashTelemetryStore {
  private reports: TelemetryErrorRecord[] = [];
  private gcTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.ensureDirs();
    this.loadFromDisk();
    this.runGc();
    // Hourly automated garbage collection to guarantee zero disk bloat!
    this.gcTimer = setInterval(() => this.runGc(), 60 * 60 * 1000);
    this.gcTimer.unref?.();
  }

  private ensureDirs(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });
    } catch {
      // ignore
    }
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(REPORTS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));
        if (Array.isArray(raw)) {
          this.reports = raw.filter((r) => r && typeof r.id === 'string');
        }
      }
    } catch {
      this.reports = [];
    }
  }

  private saveToDisk(): void {
    try {
      atomicWriteJson(REPORTS_FILE, this.reports);
    } catch {
      // ignore write errors
    }
  }

  private decodeAndSaveScreenshot(id: string, dataUrl?: string): { file?: string; bytes?: number } {
    if (!dataUrl || typeof dataUrl !== 'string') return {};
    const m = dataUrl.match(/^data:image\/(jpeg|jpg|webp|png);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return {};
    const ext = m[1] === 'png' ? 'png' : m[1] === 'webp' ? 'webp' : 'jpg';
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > MAX_SINGLE_SHOT_BYTES) return {};
    this.ensureDirs();
    const filename = `${id}.${ext}`;
    const fullPath = path.join(SHOTS_DIR, filename);
    try {
      fs.writeFileSync(fullPath, buf);
      return { file: filename, bytes: buf.length };
    } catch {
      return {};
    }
  }

  private removeShotFile(filename?: string): void {
    if (!filename) return;
    const safe = path.basename(filename);
    const fullPath = path.join(SHOTS_DIR, safe);
    try {
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch {
      // ignore
    }
  }

  /**
   * Automatic Garbage Collector:
   * 1. Prunes reports older than 7 days
   * 2. Caps total reports to MAX_REPORTS (100)
   * 3. Removes orphan screenshot files not referenced by any active report
   * 4. Enforces MAX_DISK_BYTES (12 MB) by evicting oldest screenshots first
   */
  public runGc(): void {
    const now = Date.now();
    let changed = false;

    // 1. TTL prune (7 days)
    const kept: TelemetryErrorRecord[] = [];
    for (const r of this.reports) {
      const ts = Date.parse(r.lastSeenAt || r.timestamp) || 0;
      if (now - ts > RETENTION_MS) {
        this.removeShotFile(r.screenshotFile);
        changed = true;
      } else {
        kept.push(r);
      }
    }
    this.reports = kept;

    // 2. Ring-buffer cap (max 100 reports)
    if (this.reports.length > MAX_REPORTS) {
      const evicted = this.reports.splice(MAX_REPORTS);
      for (const e of evicted) {
        this.removeShotFile(e.screenshotFile);
      }
      changed = true;
    }

    // 3. Orphan screenshot cleanup + 12 MB hard disk quota enforcement
    try {
      this.ensureDirs();
      const referenced = new Set(this.reports.map((r) => r.screenshotFile).filter(Boolean) as string[]);
      const files = fs.readdirSync(SHOTS_DIR);
      let totalBytes = 0;
      for (const f of files) {
        const fp = path.join(SHOTS_DIR, f);
        if (!referenced.has(f)) {
          try {
            fs.unlinkSync(fp);
          } catch {
            // ignore
          }
          continue;
        }
        try {
          totalBytes += fs.statSync(fp).size;
        } catch {
          // ignore
        }
      }

      if (totalBytes > MAX_DISK_BYTES) {
        // Evict screenshots from oldest reports first until under quota
        for (let i = this.reports.length - 1; i >= 0 && totalBytes > MAX_DISK_BYTES; i--) {
          const r = this.reports[i];
          if (r.screenshotFile) {
            const bytes = r.screenshotBytes || 0;
            this.removeShotFile(r.screenshotFile);
            r.screenshotFile = undefined;
            r.screenshotBytes = undefined;
            totalBytes = Math.max(0, totalBytes - bytes);
            changed = true;
          }
        }
      }
    } catch {
      // ignore
    }

    if (changed) {
      this.saveToDisk();
    }
  }

  public recordReport(input: {
    kind?: TelemetryErrorRecord['kind'];
    message: string;
    stack?: string;
    url?: string;
    userAgent?: string;
    ip?: string;
    accountId?: string;
    playerName?: string;
    matchId?: string;
    roundLabel?: string;
    phase?: string;
    screenshotDataUrl?: string;
  }): TelemetryErrorRecord {
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const kind: TelemetryErrorRecord['kind'] = input.kind ?? 'error';
    const cleanMsg = String(input.message || 'Unknown client error').slice(0, 360);
    const fingerprint = `${kind}:${cleanMsg.slice(0, 80)}`;

    // 60-second deduplication (except manual user bug reports which are always recorded!)
    if (kind !== 'manual') {
      const existing = this.reports.find((r) => {
        const fp = `${r.kind}:${r.message.slice(0, 80)}`;
        const lastMs = Date.parse(r.lastSeenAt || r.timestamp) || 0;
        return fp === fingerprint && nowMs - lastMs <= DEDUP_WINDOW_MS;
      });
      if (existing) {
        existing.occurrences = (existing.occurrences || 1) + 1;
        existing.lastSeenAt = nowIso;
        if (!existing.screenshotFile && input.screenshotDataUrl) {
          const saved = this.decodeAndSaveScreenshot(existing.id, input.screenshotDataUrl);
          existing.screenshotFile = saved.file;
          existing.screenshotBytes = saved.bytes;
        }
        this.saveToDisk();
        return existing;
      }
    }

    const id = `err_${nowMs.toString(36)}_${crypto.randomUUID().slice(0, 6)}`;
    const shot = this.decodeAndSaveScreenshot(id, input.screenshotDataUrl);

    const rec: TelemetryErrorRecord = {
      id,
      timestamp: nowIso,
      lastSeenAt: nowIso,
      occurrences: 1,
      kind,
      message: cleanMsg,
      stack: input.stack ? String(input.stack).slice(0, 1400) : undefined,
      url: String(input.url || '').slice(0, 220),
      userAgent: String(input.userAgent || '').slice(0, 220),
      ip: input.ip,
      accountId: input.accountId ? String(input.accountId).slice(0, 48) : undefined,
      playerName: input.playerName ? String(input.playerName).slice(0, 32) : undefined,
      matchId: input.matchId ? String(input.matchId).slice(0, 48) : undefined,
      roundLabel: input.roundLabel ? String(input.roundLabel).slice(0, 16) : undefined,
      phase: input.phase ? String(input.phase).slice(0, 24) : undefined,
      screenshotFile: shot.file,
      screenshotBytes: shot.bytes,
    };

    this.reports.unshift(rec);
    this.runGc();
    this.saveToDisk();
    return rec;
  }

  public listReports(limit = 50): TelemetryErrorRecord[] {
    this.runGc();
    return this.reports.slice(0, Math.min(MAX_REPORTS, Math.max(1, limit)));
  }

  public getStats(): TelemetryStats {
    let diskUsedBytes = 0;
    let screenshotFiles = 0;
    try {
      if (fs.existsSync(SHOTS_DIR)) {
        for (const f of fs.readdirSync(SHOTS_DIR)) {
          try {
            diskUsedBytes += fs.statSync(path.join(SHOTS_DIR, f)).size;
            screenshotFiles++;
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
    return {
      totalReports: this.reports.length,
      maxReports: MAX_REPORTS,
      retentionDays: RETENTION_DAYS,
      screenshotFiles,
      diskUsedBytes,
      maxDiskBytes: MAX_DISK_BYTES,
    };
  }

  public getScreenshotPath(filename: string): string | null {
    const safe = path.basename(String(filename || ''));
    if (!/^[a-zA-Z0-9_-]+\.(jpg|webp|png)$/.test(safe)) return null;
    const full = path.join(SHOTS_DIR, safe);
    return fs.existsSync(full) ? full : null;
  }

  public deleteReport(id: string): boolean {
    const idx = this.reports.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    const [removed] = this.reports.splice(idx, 1);
    this.removeShotFile(removed.screenshotFile);
    this.saveToDisk();
    return true;
  }

  public clearAll(): number {
    const count = this.reports.length;
    for (const r of this.reports) {
      this.removeShotFile(r.screenshotFile);
    }
    this.reports = [];
    this.saveToDisk();
    return count;
  }
}

export const telemetryStore = new CrashTelemetryStore();
