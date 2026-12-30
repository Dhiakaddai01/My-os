import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CUSTOM_APP_MAX_COUNT,
  CUSTOM_APP_MAX_STORAGE_BYTES,
  CUSTOM_APP_MAX_VERSIONS,
  CustomAppDraftInput,
  CustomAppPermission,
  CustomAppRecord,
  exportCustomAppJson,
  generateCustomAppId,
  jsonByteSize,
  loadCustomApps,
  normalizeColor,
  normalizeIcon,
  normalizePermissions,
  parseImportedCustomApp,
  saveCustomApps,
  validateCustomAppCode,
} from '../engine/customApps';

interface CustomAppsContextValue {
  apps: CustomAppRecord[];
  hydrated: boolean;
  getAppById: (id?: string | null) => CustomAppRecord | undefined;
  installOrUpdateApp: (
    draft: CustomAppDraftInput,
    options?: { targetId?: string; changelog?: string }
  ) => CustomAppRecord;
  rollbackAppVersion: (appId: string, versionNumber: number) => boolean;
  updateAppPermissions: (appId: string, permissions: CustomAppPermission[]) => void;
  togglePinOnDesktop: (appId: string) => void;
  renameApp: (appId: string, nameAr: string, nameEn: string) => void;
  deleteApp: (appId: string) => void;
  setAppDataKey: (appId: string, key: string, value: unknown) => boolean;
  clearAppData: (appId: string) => void;
  recordRuntimeError: (appId: string, message: string) => void;
  clearRuntimeError: (appId: string) => void;
  exportCustomApp: (appId: string) => string | null;
  importCustomApp: (jsonText: string) => { app?: CustomAppRecord; errorAr?: string; errorEn?: string };
}

const CustomAppsContext = createContext<CustomAppsContextValue | null>(null);

export function CustomAppsProvider({ children }: { children: React.ReactNode }) {
  const [apps, setApps] = useState<CustomAppRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void loadCustomApps().then((loaded) => {
      if (!active) return;
      setApps(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void saveCustomApps(apps);
    }, 220);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [apps, hydrated]);

  const getAppById = useCallback(
    (id?: string | null) => {
      if (!id) return undefined;
      return apps.find((a) => a.id === id);
    },
    [apps]
  );

  const installOrUpdateApp = useCallback(
    (draft: CustomAppDraftInput, options?: { targetId?: string; changelog?: string }): CustomAppRecord => {
      const now = new Date().toISOString();
      const targetId = options?.targetId || draft.id;
      const changelog = (options?.changelog || draft.changelog || 'Updated via gemini-3.5-flash-lite').slice(0, 240);

      let resultRecord: CustomAppRecord | null = null;

      setApps((prev) => {
        const existingIndex = targetId ? prev.findIndex((a) => a.id === targetId) : -1;
        if (existingIndex >= 0) {
          const existing = prev[existingIndex];
          const maxVer = existing.versions.reduce((m, v) => Math.max(m, v.version), 0);
          const nextVersion = maxVer + 1;
          const updated: CustomAppRecord = {
            ...existing,
            nameAr: draft.nameAr.trim().slice(0, 60) || existing.nameAr,
            nameEn: draft.nameEn.trim().slice(0, 60) || existing.nameEn,
            descriptionAr: draft.descriptionAr.trim().slice(0, 220) || existing.descriptionAr,
            descriptionEn: draft.descriptionEn.trim().slice(0, 220) || existing.descriptionEn,
            icon: normalizeIcon(draft.icon),
            color: normalizeColor(draft.color),
            permissions: normalizePermissions(draft.permissions),
            html: draft.html,
            versions: [
              ...existing.versions.slice(-(CUSTOM_APP_MAX_VERSIONS - 1)),
              {
                version: nextVersion,
                html: draft.html,
                changelog,
                createdAt: now,
                model: 'gemini-3.5-flash-lite',
              },
            ],
            lastError: null,
            lastErrorAt: null,
            updatedAt: now,
          };
          resultRecord = updated;
          const next = [...prev];
          next[existingIndex] = updated;
          return next;
        }

        const created: CustomAppRecord = {
          id: generateCustomAppId(),
          nameAr: draft.nameAr.trim().slice(0, 60) || 'تطبيق مخصص',
          nameEn: draft.nameEn.trim().slice(0, 60) || 'Custom App',
          descriptionAr: draft.descriptionAr.trim().slice(0, 220),
          descriptionEn: draft.descriptionEn.trim().slice(0, 220),
          icon: normalizeIcon(draft.icon),
          color: normalizeColor(draft.color),
          permissions: normalizePermissions(draft.permissions),
          html: draft.html,
          data: {},
          versions: [
            {
              version: 1,
              html: draft.html,
              changelog: changelog || 'Initial release',
              createdAt: now,
              model: 'gemini-3.5-flash-lite',
            },
          ],
          pinnedOnDesktop: draft.pinnedOnDesktop ?? true,
          lastError: null,
          lastErrorAt: null,
          createdAt: now,
          updatedAt: now,
        };
        resultRecord = created;
        return [created, ...prev].slice(0, CUSTOM_APP_MAX_COUNT);
      });

      if (resultRecord) return resultRecord;
      return {
        id: targetId || generateCustomAppId(),
        nameAr: draft.nameAr.trim().slice(0, 60) || 'تطبيق مخصص',
        nameEn: draft.nameEn.trim().slice(0, 60) || 'Custom App',
        descriptionAr: draft.descriptionAr.trim().slice(0, 220),
        descriptionEn: draft.descriptionEn.trim().slice(0, 220),
        icon: normalizeIcon(draft.icon),
        color: normalizeColor(draft.color),
        permissions: normalizePermissions(draft.permissions),
        html: draft.html,
        data: {},
        versions: [
          {
            version: 1,
            html: draft.html,
            changelog,
            createdAt: now,
            model: 'gemini-3.5-flash-lite',
          },
        ],
        pinnedOnDesktop: draft.pinnedOnDesktop ?? true,
        lastError: null,
        lastErrorAt: null,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const rollbackAppVersion = useCallback((appId: string, versionNumber: number): boolean => {
    let found = false;
    setApps((prev) =>
      prev.map((app) => {
        if (app.id !== appId) return app;
        const target = app.versions.find((v) => v.version === versionNumber);
        if (!target) return app;
        found = true;
        return {
          ...app,
          html: target.html,
          lastError: null,
          lastErrorAt: null,
          updatedAt: new Date().toISOString(),
        };
      })
    );
    return found;
  }, []);

  const updateAppPermissions = useCallback((appId: string, permissions: CustomAppPermission[]) => {
    const clean = normalizePermissions(permissions);
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId
          ? {
              ...app,
              permissions: clean,
              updatedAt: new Date().toISOString(),
            }
          : app
      )
    );
  }, []);

  const togglePinOnDesktop = useCallback((appId: string) => {
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId
          ? {
              ...app,
              pinnedOnDesktop: !app.pinnedOnDesktop,
              updatedAt: new Date().toISOString(),
            }
          : app
      )
    );
  }, []);

  const renameApp = useCallback((appId: string, nameAr: string, nameEn: string) => {
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId
          ? {
              ...app,
              nameAr: nameAr.trim().slice(0, 60) || app.nameAr,
              nameEn: nameEn.trim().slice(0, 60) || app.nameEn,
              updatedAt: new Date().toISOString(),
            }
          : app
      )
    );
  }, []);

  const deleteApp = useCallback((appId: string) => {
    setApps((prev) => prev.filter((a) => a.id !== appId));
  }, []);

  const setAppDataKey = useCallback((appId: string, key: string, value: unknown): boolean => {
    const safeKey = key.trim().slice(0, 80);
    if (!safeKey) return false;
    let stored = false;
    setApps((prev) =>
      prev.map((app) => {
        if (app.id !== appId) return app;
        if (!app.permissions.includes('storage')) return app;
        try {
          const nextData = { ...app.data, [safeKey]: value };
          if (jsonByteSize(nextData) > CUSTOM_APP_MAX_STORAGE_BYTES) {
            return app;
          }
          stored = true;
          return {
            ...app,
            data: JSON.parse(JSON.stringify(nextData)) as Record<string, unknown>,
            updatedAt: new Date().toISOString(),
          };
        } catch {
          return app;
        }
      })
    );
    return stored;
  }, []);

  const clearAppData = useCallback((appId: string) => {
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId
          ? {
              ...app,
              data: {},
              updatedAt: new Date().toISOString(),
            }
          : app
      )
    );
  }, []);

  const recordRuntimeError = useCallback((appId: string, message: string) => {
    const cleanMsg = String(message || '').trim().slice(0, 500);
    if (!cleanMsg) return;
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId
          ? {
              ...app,
              lastError: cleanMsg,
              lastErrorAt: new Date().toISOString(),
            }
          : app
      )
    );
  }, []);

  const clearRuntimeError = useCallback((appId: string) => {
    setApps((prev) =>
      prev.map((app) =>
        app.id === appId && (app.lastError || app.lastErrorAt)
          ? {
              ...app,
              lastError: null,
              lastErrorAt: null,
            }
          : app
      )
    );
  }, []);

  const exportCustomApp = useCallback(
    (appId: string): string | null => {
      const target = apps.find((a) => a.id === appId);
      if (!target) return null;
      return exportCustomAppJson(target);
    },
    [apps]
  );

  const importCustomApp = useCallback(
    (jsonText: string): { app?: CustomAppRecord; errorAr?: string; errorEn?: string } => {
      const parsed = parseImportedCustomApp(jsonText);
      if (!parsed.app) return parsed;
      const health = validateCustomAppCode(parsed.app.html);
      const imported: CustomAppRecord = {
        ...parsed.app,
        lastError: health.ok
          ? null
          : health.issues.find((i) => i.level === 'error')?.messageEn || 'Validation warning',
        lastErrorAt: health.ok ? null : new Date().toISOString(),
      };
      setApps((prev) => [imported, ...prev].slice(0, CUSTOM_APP_MAX_COUNT));
      return { app: imported };
    },
    []
  );

  const value = useMemo<CustomAppsContextValue>(
    () => ({
      apps,
      hydrated,
      getAppById,
      installOrUpdateApp,
      rollbackAppVersion,
      updateAppPermissions,
      togglePinOnDesktop,
      renameApp,
      deleteApp,
      setAppDataKey,
      clearAppData,
      recordRuntimeError,
      clearRuntimeError,
      exportCustomApp,
      importCustomApp,
    }),
    [
      apps,
      hydrated,
      getAppById,
      installOrUpdateApp,
      rollbackAppVersion,
      updateAppPermissions,
      togglePinOnDesktop,
      renameApp,
      deleteApp,
      setAppDataKey,
      clearAppData,
      recordRuntimeError,
      clearRuntimeError,
      exportCustomApp,
      importCustomApp,
    ]
  );

  return <CustomAppsContext.Provider value={value}>{children}</CustomAppsContext.Provider>;
}

export function useCustomApps(): CustomAppsContextValue {
  const ctx = useContext(CustomAppsContext);
  if (!ctx) {
    throw new Error('useCustomApps must be used within CustomAppsProvider');
  }
  return ctx;
}
