export type CustomAppPermission = 'storage' | 'notify' | 'tasks' | 'notes';

export const ALL_CUSTOM_APP_PERMISSIONS: readonly CustomAppPermission[] = [
  'storage',
  'notify',
  'tasks',
  'notes',
] as const;

export const CUSTOM_APP_ICON_KEYS = [
  'wallet',
  'calculator',
  'check',
  'chart',
  'book',
  'timer',
  'music',
  'star',
  'sparkle',
  'heart',
  'globe',
  'tool',
  'code',
  'calendar',
  'map',
] as const;

export const CUSTOM_APP_COLOR_KEYS = [
  'blue',
  'emerald',
  'indigo',
  'rose',
  'amber',
  'cyan',
  'violet',
  'slate',
] as const;

export type CustomAppIconKey = (typeof CUSTOM_APP_ICON_KEYS)[number];
export type CustomAppColorKey = (typeof CUSTOM_APP_COLOR_KEYS)[number];

export interface CustomAppVersion {
  version: number;
  html: string;
  changelog: string;
  createdAt: string;
  model: string;
}

export interface CustomAppRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: CustomAppIconKey;
  color: CustomAppColorKey;
  permissions: CustomAppPermission[];
  html: string;
  data: Record<string, unknown>;
  versions: CustomAppVersion[];
  pinnedOnDesktop: boolean;
  lastError?: string | null;
  lastErrorAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomAppHealthIssue {
  level: 'error' | 'warning';
  messageAr: string;
  messageEn: string;
}

export interface CustomAppHealthReport {
  ok: boolean;
  issues: CustomAppHealthIssue[];
}

export interface CustomAppDraftInput {
  id?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  color: string;
  permissions: string[];
  changelog?: string;
  html: string;
  model?: string;
  pinnedOnDesktop?: boolean;
}

export const CUSTOM_APP_MAX_HTML_BYTES = 200 * 1024;
export const CUSTOM_APP_MAX_STORAGE_BYTES = 128 * 1024;
export const CUSTOM_APP_MAX_VERSIONS = 10;
export const CUSTOM_APP_MAX_COUNT = 60;

const IDB_NAME = 'my_os_custom_apps_db';
const IDB_VERSION = 1;
const IDB_STORE = 'apps';
const IDB_KEY = 'registry_v1';
const LS_FALLBACK_KEY = 'my_os_custom_apps_v1_fallback';

function isValidIcon(val: unknown): val is CustomAppIconKey {
  return typeof val === 'string' && (CUSTOM_APP_ICON_KEYS as readonly string[]).includes(val);
}

function isValidColor(val: unknown): val is CustomAppColorKey {
  return typeof val === 'string' && (CUSTOM_APP_COLOR_KEYS as readonly string[]).includes(val);
}

export function normalizeIcon(val: unknown): CustomAppIconKey {
  return isValidIcon(val) ? val : 'sparkle';
}

export function normalizeColor(val: unknown): CustomAppColorKey {
  return isValidColor(val) ? val : 'indigo';
}

export function normalizePermissions(perms: unknown): CustomAppPermission[] {
  if (!Array.isArray(perms)) return ['storage'];
  const allowed = new Set<string>(ALL_CUSTOM_APP_PERMISSIONS);
  const out = new Set<CustomAppPermission>();
  for (const p of perms) {
    if (typeof p === 'string' && allowed.has(p)) {
      out.add(p as CustomAppPermission);
    }
  }
  return Array.from(out);
}

export function sanitizeDataObject(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  try {
    const serialized = JSON.stringify(data);
    if (new Blob([serialized]).size > CUSTOM_APP_MAX_STORAGE_BYTES) {
      return {};
    }
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function jsonByteSize(value: unknown): number {
  try {
    const str = typeof value === 'string' ? value : JSON.stringify(value);
    return new Blob([str]).size;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export function generateCustomAppId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `capp_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `capp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getCustomAppDisplayName(
  app: Pick<CustomAppRecord, 'nameAr' | 'nameEn'>,
  language: string
): string {
  if (language === 'ar') return app.nameAr || app.nameEn || 'تطبيق مخصص';
  return app.nameEn || app.nameAr || 'Custom App';
}

export function getCustomAppDisplayDescription(
  app: Pick<CustomAppRecord, 'descriptionAr' | 'descriptionEn'>,
  language: string
): string {
  if (language === 'ar') return app.descriptionAr || app.descriptionEn || '';
  return app.descriptionEn || app.descriptionAr || '';
}

function normalizeAppRecord(raw: unknown): CustomAppRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 80) : '';
  const html = typeof r.html === 'string' ? r.html : '';
  if (!id || !html || jsonByteSize(html) > CUSTOM_APP_MAX_HTML_BYTES) return null;

  const now = new Date().toISOString();
  const versionsRaw = Array.isArray(r.versions) ? r.versions : [];
  const versions: CustomAppVersion[] = versionsRaw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
    .map((v, idx) => ({
      version: typeof v.version === 'number' && Number.isFinite(v.version) ? v.version : idx + 1,
      html: typeof v.html === 'string' ? v.html : '',
      changelog: typeof v.changelog === 'string' ? v.changelog.slice(0, 240) : '',
      createdAt: typeof v.createdAt === 'string' ? v.createdAt : now,
      model: 'gemini-3.5-flash-lite',
    }))
    .filter((v) => v.html.length > 0 && jsonByteSize(v.html) <= CUSTOM_APP_MAX_HTML_BYTES)
    .slice(-CUSTOM_APP_MAX_VERSIONS);

  if (versions.length === 0) {
    versions.push({
      version: 1,
      html,
      changelog: 'Initial version',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
      model: 'gemini-3.5-flash-lite',
    });
  }

  return {
    id,
    nameAr: typeof r.nameAr === 'string' && r.nameAr.trim() ? r.nameAr.trim().slice(0, 60) : 'تطبيق مخصص',
    nameEn: typeof r.nameEn === 'string' && r.nameEn.trim() ? r.nameEn.trim().slice(0, 60) : 'Custom App',
    descriptionAr: typeof r.descriptionAr === 'string' ? r.descriptionAr.trim().slice(0, 220) : '',
    descriptionEn: typeof r.descriptionEn === 'string' ? r.descriptionEn.trim().slice(0, 220) : '',
    icon: normalizeIcon(r.icon),
    color: normalizeColor(r.color),
    permissions: normalizePermissions(r.permissions),
    html,
    data: sanitizeDataObject(r.data),
    versions,
    pinnedOnDesktop: typeof r.pinnedOnDesktop === 'boolean' ? r.pinnedOnDesktop : true,
    lastError: typeof r.lastError === 'string' && r.lastError.trim() ? r.lastError.slice(0, 500) : null,
    lastErrorAt: typeof r.lastErrorAt === 'string' ? r.lastErrorAt : null,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
  };
}

function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalFallback(): CustomAppRecord[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeAppRecord)
      .filter((x): x is CustomAppRecord => x !== null)
      .slice(0, CUSTOM_APP_MAX_COUNT);
  } catch {
    return [];
  }
}

function writeLocalFallback(apps: CustomAppRecord[]): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(apps));
  } catch {
    // Quota exceeded or restricted storage; IndexedDB remains primary.
  }
}

export async function loadCustomApps(): Promise<CustomAppRecord[]> {
  const db = await openDB();
  if (db) {
    const fromIdb = await new Promise<CustomAppRecord[] | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_KEY);
        req.onsuccess = () => {
          const val = req.result;
          if (!Array.isArray(val)) {
            resolve(null);
            return;
          }
          resolve(
            val
              .map(normalizeAppRecord)
              .filter((x): x is CustomAppRecord => x !== null)
              .slice(0, CUSTOM_APP_MAX_COUNT)
          );
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromIdb) return fromIdb;
  }
  return readLocalFallback();
}

export async function saveCustomApps(apps: CustomAppRecord[]): Promise<void> {
  const safeApps = apps.slice(0, CUSTOM_APP_MAX_COUNT);
  writeLocalFallback(safeApps);

  const db = await openDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(safeApps, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function validateCustomAppCode(html: string): CustomAppHealthReport {
  const issues: CustomAppHealthIssue[] = [];
  const trimmed = (html || '').trim();

  if (!trimmed) {
    return {
      ok: false,
      issues: [
        {
          level: 'error',
          messageAr: 'الكود المصدري للتطبيق فارغ.',
          messageEn: 'App source code is empty.',
        },
      ],
    };
  }

  if (jsonByteSize(trimmed) > CUSTOM_APP_MAX_HTML_BYTES) {
    issues.push({
      level: 'error',
      messageAr: 'حجم التطبيق يتجاوز الحد المسموح (200 كيلوبايت).',
      messageEn: 'App size exceeds the 200 KB limit.',
    });
  }

  const openScripts = (trimmed.match(/<script\b/gi) || []).length;
  const closeScripts = (trimmed.match(/<\/script\s*>/gi) || []).length;
  if (openScripts !== closeScripts) {
    issues.push({
      level: 'error',
      messageAr: `عدم تطابق وسوم <script> (فتح: ${openScripts}، إغلاق: ${closeScripts}).`,
      messageEn: `Mismatched <script> tags (open: ${openScripts}, close: ${closeScripts}).`,
    });
  }

  if (/\b(?:src|href)\s*=\s*["']https?:\/\//i.test(trimmed) || /@import\s+(?:url\()?["']?https?:\/\//i.test(trimmed)) {
    issues.push({
      level: 'warning',
      messageAr: 'يحتوي التطبيق على روابط خارجية قد لا تعمل داخل بيئة التشغيل المعزولة.',
      messageEn: 'Contains external URLs that are blocked inside the isolated runtime.',
    });
  }

  if (/\bdocument\.cookie\b/i.test(trimmed)) {
    issues.push({
      level: 'error',
      messageAr: 'محاولة غير مسموحة للوصول إلى ملفات الارتباط (document.cookie).',
      messageEn: 'Disallowed access to document.cookie.',
    });
  }

  if (/\b(?:window\.parent|window\.top|parent\.document|top\.location)\b/i.test(trimmed)) {
    issues.push({
      level: 'error',
      messageAr: 'محاولة للوصول إلى إطار النظام الرئيسي بدلاً من استخدام واجهة window.myos.',
      messageEn: 'Attempts to access the host frame directly instead of using window.myos.',
    });
  }

  if (/\b(?:localStorage|sessionStorage|indexedDB)\b/i.test(trimmed)) {
    issues.push({
      level: 'warning',
      messageAr: 'يستخدم التطبيق تخزين المتصفح المباشر؛ يُفضّل استخدام window.myos.storage لحفظ البيانات بأمان.',
      messageEn: 'Uses direct browser storage; prefer window.myos.storage for isolated persistence.',
    });
  }

  if (/\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/i.test(trimmed)) {
    issues.push({
      level: 'warning',
      messageAr: 'يحتوي على طلبات شبكة خارجية غير متاحة داخل الوضع المعزول.',
      messageEn: 'Contains network requests that are disabled inside the sandbox.',
    });
  }

  if (/\beval\s*\(|\bnew\s+Function\s*\(/i.test(trimmed)) {
    issues.push({
      level: 'warning',
      messageAr: 'يستخدم تنفيذ كود ديناميكي؛ يُنصح بإزالته عبر الإصلاح التلقائي.',
      messageEn: 'Uses dynamic code evaluation; consider removing it via auto-repair.',
    });
  }

  const hasError = issues.some((i) => i.level === 'error');
  return { ok: !hasError, issues };
}

function escapeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildSandboxedSrcDoc(
  app: Pick<CustomAppRecord, 'id' | 'nameAr' | 'nameEn' | 'permissions' | 'html' | 'data'>,
  theme: 'light' | 'dark',
  language: string
): string {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const lang = language === 'ar' ? 'ar' : language === 'fr' ? 'fr' : 'en';
  const safeInitialData = escapeJsonForInlineScript(sanitizeDataObject(app.data));
  const safePerms = escapeJsonForInlineScript(app.permissions);
  const safeAppId = escapeJsonForInlineScript(app.id);
  const safeTitle = (language === 'ar' ? app.nameAr : app.nameEn).replace(/[<>&"]/g, '');

  const csp =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';";

  const themeCss = `
:root, :root[data-theme="dark"] {
  --bg: #0f172a;
  --surface: rgba(30, 41, 59, 0.78);
  --surface-2: rgba(51, 65, 85, 0.65);
  --fg: #f8fafc;
  --muted: #94a3b8;
  --border: rgba(148, 163, 184, 0.22);
  --accent: #38bdf8;
  --accent-fg: #082f49;
  --accent-soft: rgba(56, 189, 248, 0.16);
  --danger: #fb7185;
  --success: #34d399;
  --warning: #fbbf24;
  --radius: 18px;
  color-scheme: dark;
}
:root[data-theme="light"] {
  --bg: #f1f5f9;
  --surface: rgba(255, 255, 255, 0.88);
  --surface-2: rgba(226, 232, 240, 0.72);
  --fg: #0f172a;
  --muted: #475569;
  --border: rgba(15, 23, 42, 0.12);
  --accent: #0284c7;
  --accent-fg: #f8fafc;
  --accent-soft: rgba(2, 132, 199, 0.12);
  --danger: #e11d48;
  --success: #059669;
  --warning: #d97706;
  --radius: 18px;
  color-scheme: light;
}
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, -apple-system, "Segoe UI", "IBM Plex Sans Arabic", sans-serif;
  -webkit-font-smoothing: antialiased;
}
`;

  const bridgeScript = `
(function () {
  var _store = ${safeInitialData} || {};
  var _perms = ${safePerms} || [];
  var _pending = {};
  var _seq = 1;
  var _errSent = 0;

  function hasPerm(p) {
    return Array.isArray(_perms) && _perms.indexOf(p) !== -1;
  }

  function postToHost(payload) {
    try {
      window.parent.postMessage(Object.assign({ __myosBridge: true, appId: ${safeAppId} }, payload), '*');
    } catch (_e) {}
  }

  function reportError(msg, line) {
    if (_errSent >= 6) return;
    _errSent += 1;
    postToHost({
      type: 'myos:runtime_error',
      message: String(msg || 'Unknown runtime error').slice(0, 400),
      line: typeof line === 'number' ? line : undefined
    });
  }

  window.addEventListener('error', function (ev) {
    reportError(ev && ev.message ? ev.message : 'Script error', ev && ev.lineno);
  });

  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason;
    var msg = reason && reason.message ? reason.message : String(reason || 'Unhandled promise rejection');
    reportError(msg);
  });

  window.addEventListener('message', function (ev) {
    var d = ev && ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'myos:storage_reply' && d.reqId && _pending[d.reqId]) {
      var cb = _pending[d.reqId];
      delete _pending[d.reqId];
      cb(d.found, d.value);
    } else if (d.type === 'myos:theme') {
      if (d.theme === 'dark' || d.theme === 'light') {
        document.documentElement.setAttribute('data-theme', d.theme);
      }
      if (d.lang === 'ar' || d.lang === 'en' || d.lang === 'fr') {
        document.documentElement.setAttribute('lang', d.lang);
        document.documentElement.setAttribute('dir', d.lang === 'ar' ? 'rtl' : 'ltr');
      }
    }
  });

  window.myos = Object.freeze({
    appId: ${safeAppId},
    lang: ${escapeJsonForInlineScript(lang)},
    theme: ${escapeJsonForInlineScript(theme)},
    permissions: Object.freeze(_perms.slice()),
    storage: Object.freeze({
      get: function (key, fallback) {
        var k = String(key || '');
        if (!k || !hasPerm('storage')) return Promise.resolve(fallback);
        return new Promise(function (resolve) {
          var reqId = 'r' + (_seq++);
          var settled = false;
          var timer = setTimeout(function () {
            if (!settled) {
              settled = true;
              delete _pending[reqId];
              resolve(Object.prototype.hasOwnProperty.call(_store, k) ? _store[k] : fallback);
            }
          }, 120);
          _pending[reqId] = function (found, value) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (found) {
              _store[k] = value;
              resolve(value);
            } else {
              resolve(Object.prototype.hasOwnProperty.call(_store, k) ? _store[k] : fallback);
            }
          };
          postToHost({ type: 'myos:storage_get', reqId: reqId, key: k });
        });
      },
      set: function (key, value) {
        var k = String(key || '');
        if (!k || !hasPerm('storage')) return Promise.resolve(false);
        _store[k] = value;
        postToHost({ type: 'myos:storage_set', key: k, value: value });
        return Promise.resolve(true);
      }
    }),
    notify: function (title, body) {
      if (!hasPerm('notify')) return false;
      postToHost({
        type: 'myos:notify',
        title: String(title || '').slice(0, 80),
        body: String(body || '').slice(0, 200)
      });
      return true;
    },
    addTask: function (title, priority) {
      if (!hasPerm('tasks')) return false;
      postToHost({
        type: 'myos:add_task',
        title: String(title || '').slice(0, 120),
        priority: priority === 'high' || priority === 'low' ? priority : 'medium'
      });
      return true;
    },
    createNote: function (title, content) {
      if (!hasPerm('notes')) return false;
      postToHost({
        type: 'myos:create_note',
        title: String(title || '').slice(0, 80),
        content: String(content || '').slice(0, 4000)
      });
      return true;
    }
  });
})();
`;

  const injectedHead = `<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="${csp}" />
<title>${safeTitle}</title>
<style data-myos-theme="true">${themeCss}</style>
<script data-myos-bridge="true">${bridgeScript}</script>`;

  const rawHtml = app.html || '';
  const hasHtmlTag = /<html\b/i.test(rawHtml);
  const hasHeadClose = /<\/head\s*>/i.test(rawHtml);
  const hasHeadOpen = /<head\b[^>]*>/i.test(rawHtml);

  if (hasHtmlTag) {
    let out = rawHtml;
    out = out.replace(/<html\b([^>]*)>/i, (_match, attrs: string) => {
      let cleaned = attrs
        .replace(/\bdata-theme\s*=\s*["'][^"']*["']/gi, '')
        .replace(/\bdir\s*=\s*["'][^"']*["']/gi, '')
        .replace(/\blang\s*=\s*["'][^"']*["']/gi, '')
        .trim();
      cleaned = `${cleaned} lang="${lang}" dir="${dir}" data-theme="${theme}"`.trim();
      return `<html ${cleaned}>`;
    });

    if (hasHeadOpen) {
      return out.replace(/<head\b[^>]*>/i, (m) => `${m}\n${injectedHead}`);
    }
    if (hasHeadClose) {
      return out.replace(/<\/head\s*>/i, `${injectedHead}\n</head>`);
    }
    return out.replace(/<html\b[^>]*>/i, (m) => `${m}\n<head>${injectedHead}</head>`);
  }

  return `<!doctype html>
<html lang="${lang}" dir="${dir}" data-theme="${theme}">
<head>
${injectedHead}
</head>
<body>
${rawHtml}
</body>
</html>`;
}

export function exportCustomAppJson(app: CustomAppRecord): string {
  return JSON.stringify(
    {
      format: 'myos-app',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: {
        id: app.id,
        nameAr: app.nameAr,
        nameEn: app.nameEn,
        descriptionAr: app.descriptionAr,
        descriptionEn: app.descriptionEn,
        icon: app.icon,
        color: app.color,
        permissions: app.permissions,
        html: app.html,
        data: app.data,
        versions: app.versions.slice(-CUSTOM_APP_MAX_VERSIONS),
        pinnedOnDesktop: app.pinnedOnDesktop,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      },
    },
    null,
    2
  );
}

export function parseImportedCustomApp(jsonText: string): {
  app?: CustomAppRecord;
  errorAr?: string;
  errorEn?: string;
} {
  if (!jsonText || jsonText.length > CUSTOM_APP_MAX_HTML_BYTES * 4) {
    return {
      errorAr: 'حجم الملف المستورد غير صالح أو كبير جداً.',
      errorEn: 'Imported file size is invalid or too large.',
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      errorAr: 'ملف JSON غير صالح.',
      errorEn: 'Invalid JSON file.',
    };
  }
  if (!parsed || typeof parsed !== 'object') {
    return {
      errorAr: 'تنسيق حزمة التطبيق غير معروف.',
      errorEn: 'Unknown app package format.',
    };
  }
  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.format === 'myos-app' && obj.app && typeof obj.app === 'object'
      ? (obj.app as Record<string, unknown>)
      : obj;

  const normalized = normalizeAppRecord({
    ...candidate,
    id: generateCustomAppId(),
    lastError: null,
    lastErrorAt: null,
  });

  if (!normalized) {
    return {
      errorAr: 'الحزمة لا تحتوي على كود تطبيق صالح.',
      errorEn: 'Package does not contain valid app code.',
    };
  }

  return { app: normalized };
}
