import { FileNode } from '../types';

const INVALID_NAME_REGEX = /[\\/:*?"<>|]/;

export interface NameValidationResult {
  valid: boolean;
  errorAr?: string;
  errorEn?: string;
  sanitized: string;
}

export function validateFileName(
  rawName: string,
  siblings: FileNode[],
  excludeId?: string,
): NameValidationResult {
  const sanitized = rawName.trim();
  if (!sanitized) {
    return {
      valid: false,
      sanitized,
      errorAr: 'الاسم لا يمكن أن يكون فارغاً.',
      errorEn: 'Name cannot be empty.',
    };
  }
  if (sanitized === '.' || sanitized === '..' || INVALID_NAME_REGEX.test(sanitized)) {
    return {
      valid: false,
      sanitized,
      errorAr: 'الاسم يحتوي على محارف غير صالحة.',
      errorEn: 'Name contains invalid characters.',
    };
  }
  const duplicate = siblings.some(
    (s) =>
      s.id !== excludeId &&
      !s.trashedAt &&
      s.name.toLowerCase() === sanitized.toLowerCase(),
  );
  if (duplicate) {
    return {
      valid: false,
      sanitized,
      errorAr: 'يوجد عنصر بنفس الاسم داخل هذا المجلد.',
      errorEn: 'An item with the same name already exists in this folder.',
    };
  }
  return { valid: true, sanitized };
}

export function getActiveFiles(files: FileNode[]): FileNode[] {
  return files.filter((f) => !f.trashedAt);
}

export function getTrashedFiles(files: FileNode[]): FileNode[] {
  return files.filter((f) => Boolean(f.trashedAt));
}

export function getFolderChain(files: FileNode[], folderId: string | null): FileNode[] {
  const chain: FileNode[] = [];
  let current = folderId;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    const found = files.find((f) => f.id === current);
    if (!found) break;
    chain.unshift(found);
    current = found.parentId;
  }
  return chain;
}

export function formatFolderPath(files: FileNode[], folderId: string | null): string {
  const chain = getFolderChain(files, folderId);
  return chain.length === 0 ? '~' : `~/${chain.map((f) => f.name).join('/')}`;
}

/**
 * Resolves relative (~, ., ..) and absolute (/folder/sub) paths against current cwdId.
 * Returns folderId or undefined if path does not exist.
 */
export function resolvePathToNode(
  files: FileNode[],
  cwdId: string | null,
  rawPath: string,
): { node: FileNode | null; exists: boolean } {
  const active = getActiveFiles(files);
  const path = rawPath.trim();
  if (!path || path === '.') {
    return { node: cwdId ? active.find((f) => f.id === cwdId) ?? null : null, exists: true };
  }
  if (path === '~' || path === '/') {
    return { node: null, exists: true };
  }

  let currentId: string | null = path.startsWith('/') || path.startsWith('~/') ? null : cwdId;
  const cleaned = path.replace(/^~\/?/, '').replace(/^\/+/, '');
  if (!cleaned) return { node: null, exists: true };

  const segments = cleaned.split('/').filter(Boolean);
  let lastNode: FileNode | null = currentId ? active.find((f) => f.id === currentId) ?? null : null;

  for (const seg of segments) {
    if (seg === '.') continue;
    if (seg === '..') {
      const parent = currentId ? active.find((f) => f.id === currentId) : null;
      currentId = parent?.parentId ?? null;
      lastNode = currentId ? active.find((f) => f.id === currentId) ?? null : null;
      continue;
    }
    const found = active.find(
      (f) => f.parentId === currentId && f.name.toLowerCase() === seg.toLowerCase(),
    );
    if (!found) {
      return { node: null, exists: false };
    }
    lastNode = found;
    currentId = found.id;
  }

  return { node: lastNode, exists: true };
}

export function collectSubtreeIds(files: FileNode[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const item of files) {
      if (item.parentId && ids.has(item.parentId) && !ids.has(item.id)) {
        ids.add(item.id);
        expanded = true;
      }
    }
  }
  return ids;
}

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx <= 0 || idx === name.length - 1) return '';
  return name.slice(idx + 1).toLowerCase();
}

export function estimateTextBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}
