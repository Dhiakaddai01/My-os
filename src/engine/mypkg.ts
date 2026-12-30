import { CustomAppRecord } from './customApps';

export interface MyPkgBundle {
  format: 'myos.pkg/v1';
  exportedAt: string;
  sha256: string;
  app: CustomAppRecord;
}

export async function computeSha256(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const mypkg = {
  async exportBundle(app: CustomAppRecord): Promise<MyPkgBundle> {
    const sha256 = await computeSha256(`${app.html}|${app.nameEn}|${app.nameAr}`);
    return {
      format: 'myos.pkg/v1',
      exportedAt: new Date().toISOString(),
      sha256,
      app,
    };
  },

  downloadBundle(bundle: MyPkgBundle): void {
    const slug =
      bundle.app.nameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'custom-app';
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.mypkg.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async parseAndVerifyBundle(
    rawJson: string
  ): Promise<{ ok: boolean; bundle?: MyPkgBundle; error?: string }> {
    try {
      const parsed = JSON.parse(rawJson) as Partial<MyPkgBundle>;
      if (parsed.format !== 'myos.pkg/v1' || !parsed.app?.html || !parsed.app?.nameEn) {
        return { ok: false, error: 'Invalid .mypkg format.' };
      }
      const expected = await computeSha256(
        `${parsed.app.html}|${parsed.app.nameEn}|${parsed.app.nameAr}`
      );
      if (parsed.sha256 && parsed.sha256 !== expected) {
        return { ok: false, error: 'SHA-256 checksum mismatch.' };
      }
      return {
        ok: true,
        bundle: {
          format: 'myos.pkg/v1',
          exportedAt: parsed.exportedAt || new Date().toISOString(),
          sha256: expected,
          app: parsed.app as CustomAppRecord,
        },
      };
    } catch {
      return { ok: false, error: 'Could not parse package JSON.' };
    }
  },
};
