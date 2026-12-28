import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../../engine/appRegistry';

const VAULT_STORAGE_KEY = 'myos-encrypted-vault-v1';

interface VaultBlob {
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export const VaultApp: React.FC<{ windowId: string }> = () => {
  const { settings, pushNotification } = useOS();
  const isAr = settings.language === 'ar';

  const [tab, setTab] = useState<'vault' | 'permissions' | 'browser'>('vault');
  const [passphrase, setPassphrase] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [secretText, setSecretText] = useState('');
  const [hasStoredVault, setHasStoredVault] = useState(() => Boolean(localStorage.getItem(VAULT_STORAGE_KEY)));
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(VAULT_STORAGE_KEY) || 'null');
      return raw?.updatedAt ?? null;
    } catch {
      return null;
    }
  });
  const [browserChecks, setBrowserChecks] = useState<Array<{ name: string; status: string }>>([]);

  useEffect(() => {
    const checks: Array<{ name: string; status: string }> = [
      { name: 'Web Crypto API (AES-GCM)', status: typeof crypto?.subtle !== 'undefined' ? 'supported' : 'missing' },
      { name: 'IndexedDB', status: typeof indexedDB !== 'undefined' ? 'supported' : 'missing' },
      { name: 'Service Worker (PWA)', status: 'serviceWorker' in navigator ? 'supported' : 'missing' },
      { name: 'Storage Estimate API', status: Boolean(navigator.storage?.estimate) ? 'supported' : 'missing' },
      { name: 'Clipboard API', status: Boolean(navigator.clipboard) ? 'supported' : 'limited' },
      { name: 'Notifications API', status: 'Notification' in window ? Notification.permission : 'missing' },
      { name: 'File System Access API', status: 'showOpenFilePicker' in window ? 'supported' : 'fallback' },
      { name: 'Fullscreen API', status: document.fullscreenEnabled ? 'supported' : 'limited' },
    ];
    setBrowserChecks(checks);
  }, []);

  const encryptAndSave = async () => {
    if (!passphrase || passphrase.length < 4) {
      pushNotification(isAr ? 'أدخل كلمة مرور من 4 أحرف على الأقل' : 'Enter a passphrase (min 4 chars)', undefined, 'warning');
      return;
    }
    const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
    const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
    const key = await deriveKey(passphrase, salt);
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(secretText),
    );
    const payload: VaultBlob = {
      salt: toBase64(salt),
      iv: toBase64(iv),
      ciphertext: toBase64(new Uint8Array(cipher)),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(payload));
    setHasStoredVault(true);
    setLastUpdated(payload.updatedAt);
    setUnlocked(true);
    pushNotification(isAr ? 'تم التشفير والحفظ محلياً (AES-GCM)' : 'Encrypted & saved locally (AES-GCM)', undefined, 'success');
  };

  const decryptVault = async () => {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw || !passphrase) return;
    try {
      const parsed: VaultBlob = JSON.parse(raw);
      const key = await deriveKey(passphrase, fromBase64(parsed.salt));
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromBase64(parsed.iv) },
        key,
        fromBase64(parsed.ciphertext),
      );
      setSecretText(new TextDecoder().decode(plain));
      setUnlocked(true);
    } catch {
      pushNotification(isAr ? 'كلمة المرور غير صحيحة أو البيانات تالفة' : 'Invalid passphrase or corrupted data', undefined, 'error');
    }
  };

  const wipeVault = () => {
    localStorage.removeItem(VAULT_STORAGE_KEY);
    setHasStoredVault(false);
    setUnlocked(false);
    setSecretText('');
    setLastUpdated(null);
    pushNotification(isAr ? 'تم حذف الخزنة المشفّرة' : 'Encrypted vault deleted', undefined, 'info');
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center gap-1 shrink-0 overflow-x-auto">
        {([
          ['vault', isAr ? 'الخزنة المشفّرة' : 'Encrypted Vault'],
          ['permissions', isAr ? 'تدقيق صلاحيات التطبيقات' : 'App Permissions'],
          ['browser', isAr ? 'أذونات وقدرات المتصفح' : 'Browser Capabilities'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === id ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
            style={tab === id ? { backgroundColor: 'var(--os-accent)' } : undefined}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-5">
        {tab === 'vault' && (
          <div className="max-w-2xl space-y-4">
            <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 flex items-start gap-3 text-xs">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="space-y-1">
                <div className="font-semibold text-emerald-800 dark:text-emerald-200">
                  {isAr ? 'تشفير محلي حقيقي عبر Web Crypto API' : 'Real Local Encryption via Web Crypto API'}
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  {isAr
                    ? 'يتم اشتقاق المفتاح بخوارزمية PBKDF2 (120,000 دورة SHA-256) وتشفير الملاحظات الحساسة بـ AES-GCM 256-bit. لا يتم إرسال كلمة المرور لأي جهة.'
                    : 'Keys are derived with PBKDF2 (120k SHA-256 iterations) and encrypted with AES-GCM 256-bit. Passphrases never leave your device.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-2.5" />
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder={isAr ? 'كلمة مرور الخزنة...' : 'Vault passphrase...'}
                  className="w-full h-9 ps-9 pe-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              {hasStoredVault && !unlocked && (
                <button
                  type="button"
                  onClick={() => void decryptVault()}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فك القفل' : 'Unlock'}</span>
                </button>
              )}
              {(unlocked || !hasStoredVault) && (
                <button
                  type="button"
                  onClick={() => void encryptAndSave()}
                  className="h-9 px-3.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--os-accent)' }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تشفير وحفظ' : 'Encrypt & Save'}</span>
                </button>
              )}
              {hasStoredVault && (
                <button
                  type="button"
                  onClick={wipeVault}
                  className="h-9 px-3 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مسح' : 'Delete'}</span>
                </button>
              )}
            </div>

            {(unlocked || !hasStoredVault) && (
              <textarea
                value={secretText}
                onChange={(e) => setSecretText(e.target.value)}
                rows={8}
                placeholder={
                  isAr
                    ? 'اكتب الملاحظات السرية أو البيانات الخاصة هنا ليتم تشفيرها محلياً...'
                    : 'Write private notes to encrypt locally...'
                }
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-tabular outline-none focus:border-emerald-500 resize-none"
              />
            )}
            {lastUpdated && (
              <p className="text-[11px] text-slate-500">
                {isAr ? 'آخر تحديث مشفّر:' : 'Last encrypted save:'} {new Date(lastUpdated).toLocaleString()}
              </p>
            )}
          </div>
        )}

        {tab === 'permissions' && (
          <div className="space-y-3 max-w-3xl">
            <h3 className="text-sm font-semibold">{isAr ? 'سجل الصلاحيات لكل تطبيق مسجّل' : 'Registered App Capability Audit'}</h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
              {ALL_APP_IDS.map((id) => {
                const entry = APP_REGISTRY[id];
                return (
                  <div key={id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-medium">
                      {getAppLabel(id, settings.language)}
                      <span className="text-[10px] text-slate-400 ms-2 font-mono-tabular">{id}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {entry.capabilities.length === 0 ? (
                        <span className="text-[10px] text-slate-400">{isAr ? 'بدون صلاحيات خاصة' : 'No special capabilities'}</span>
                      ) : (
                        entry.capabilities.map((cap) => (
                          <span key={cap} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-tabular text-[10px]">
                            {cap}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'browser' && (
          <div className="space-y-3 max-w-2xl">
            <h3 className="text-sm font-semibold">{isAr ? 'فحص دعم واجهات المتصفح الحقيقية' : 'Live Browser API & Permission Matrix'}</h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
              {browserChecks.map((item) => (
                <div key={item.name} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular">{item.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium text-[10px] uppercase ${
                      item.status === 'supported' || item.status === 'granted'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : item.status === 'fallback' || item.status === 'limited' || item.status === 'default'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {(item.status === 'supported' || item.status === 'granted') && <CheckCircle2 className="w-3 h-3" />}
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
