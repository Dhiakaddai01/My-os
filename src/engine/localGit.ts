import { FileNode } from '../types';

export interface GitCommit {
  id: string;
  message: string;
  author: string;
  timestamp: string;
  parentId: string | null;
  branch: string;
  snapshot: Record<string, { name: string; content: string; parentId: string | null }>;
  stats: { added: number; modified: number; deleted: number };
}

export interface GitRepoState {
  initialized: boolean;
  branch: string;
  branches: string[];
  commits: GitCommit[];
}

export interface GitStatusReport {
  initialized: boolean;
  branch: string;
  added: string[];
  modified: string[];
  deleted: string[];
  totalFiles: number;
  lastCommit: GitCommit | null;
}

export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
}

const STORAGE_KEY = 'myos_local_git_v1';

const DEFAULT_REPO: GitRepoState = {
  initialized: false,
  branch: 'main',
  branches: ['main'],
  commits: [],
};

function readRepo(): GitRepoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_REPO;
    const parsed = JSON.parse(raw) as Partial<GitRepoState>;
    return {
      initialized: Boolean(parsed.initialized),
      branch: parsed.branch || 'main',
      branches: Array.isArray(parsed.branches) && parsed.branches.length > 0 ? parsed.branches : ['main'],
      commits: Array.isArray(parsed.commits) ? parsed.commits : [],
    };
  } catch {
    return DEFAULT_REPO;
  }
}

function writeRepo(repo: GitRepoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(repo));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSnapshot(files: FileNode[]): GitCommit['snapshot'] {
  const snap: GitCommit['snapshot'] = {};
  for (const f of files) {
    if (f.type !== 'file' || f.trashedAt) continue;
    snap[f.id] = {
      name: f.name,
      content: (f.content ?? '').slice(0, 60_000),
      parentId: f.parentId,
    };
  }
  return snap;
}

function makeShortHash(): string {
  return `${Date.now().toString(16).slice(-4)}${Math.random().toString(16).slice(2, 6)}`;
}

export const localGit = {
  getState(): GitRepoState {
    return readRepo();
  },

  init(): GitRepoState {
    const repo = readRepo();
    if (!repo.initialized) {
      const next: GitRepoState = {
        initialized: true,
        branch: 'main',
        branches: ['main'],
        commits: repo.commits,
      };
      writeRepo(next);
      return next;
    }
    return repo;
  },

  getLatestCommit(repo?: GitRepoState): GitCommit | null {
    const r = repo ?? readRepo();
    const onBranch = r.commits.find((c) => c.branch === r.branch);
    return onBranch ?? r.commits[0] ?? null;
  },

  status(files: FileNode[]): GitStatusReport {
    const repo = readRepo();
    const current = buildSnapshot(files);
    const last = this.getLatestCommit(repo);
    const base = last?.snapshot ?? {};

    const added: string[] = [];
    const modified: string[] = [];
    const deleted: string[] = [];

    for (const [id, entry] of Object.entries(current)) {
      if (!base[id]) {
        added.push(entry.name);
      } else if (base[id].content !== entry.content || base[id].name !== entry.name) {
        modified.push(entry.name);
      }
    }
    for (const [id, entry] of Object.entries(base)) {
      if (!current[id]) deleted.push(entry.name);
    }

    return {
      initialized: repo.initialized,
      branch: repo.branch,
      added,
      modified,
      deleted,
      totalFiles: Object.keys(current).length,
      lastCommit: last,
    };
  },

  commit(files: FileNode[], message: string, author = 'user'): { ok: boolean; commit?: GitCommit; error?: string } {
    const repo = readRepo();
    if (!repo.initialized) {
      repo.initialized = true;
    }
    const cleanMsg = message.trim();
    if (!cleanMsg) return { ok: false, error: 'Commit message is required.' };

    const st = this.status(files);
    const snap = buildSnapshot(files);
    const parent = this.getLatestCommit(repo);
    const commit: GitCommit = {
      id: makeShortHash(),
      message: cleanMsg.slice(0, 120),
      author,
      timestamp: new Date().toISOString(),
      parentId: parent?.id ?? null,
      branch: repo.branch,
      snapshot: snap,
      stats: {
        added: st.added.length,
        modified: st.modified.length,
        deleted: st.deleted.length,
      },
    };
    const next: GitRepoState = {
      ...repo,
      commits: [commit, ...repo.commits].slice(0, 40),
    };
    writeRepo(next);
    return { ok: true, commit };
  },

  createBranch(name: string): { ok: boolean; branch?: string; error?: string } {
    const clean = name.trim().replace(/[^a-zA-Z0-9._/-]/g, '');
    if (!clean) return { ok: false, error: 'Invalid branch name.' };
    const repo = readRepo();
    if (!repo.initialized) repo.initialized = true;
    if (!repo.branches.includes(clean)) {
      repo.branches = [...repo.branches, clean];
    }
    repo.branch = clean;
    writeRepo(repo);
    return { ok: true, branch: clean };
  },

  checkoutBranch(name: string): { ok: boolean; error?: string } {
    const repo = readRepo();
    if (!repo.branches.includes(name)) {
      return { ok: false, error: `Branch "${name}" does not exist.` };
    }
    repo.branch = name;
    writeRepo(repo);
    return { ok: true };
  },

  log(limit = 20): GitCommit[] {
    return readRepo().commits.slice(0, limit);
  },

  getCommit(idPrefix: string): GitCommit | null {
    const target = idPrefix.trim().toLowerCase();
    return (
      readRepo().commits.find(
        (c) => c.id.toLowerCase() === target || c.id.toLowerCase().startsWith(target)
      ) ?? null
    );
  },

  diffText(oldText: string, newText: string): DiffLine[] {
    const a = oldText.split('\n');
    const b = newText.split('\n');
    const out: DiffLine[] = [];
    const max = Math.max(a.length, b.length);
    let shown = 0;
    for (let i = 0; i < max && shown < 160; i++) {
      const la = a[i];
      const lb = b[i];
      if (la === lb) {
        out.push({ type: 'same', text: la ?? '' });
      } else {
        if (la !== undefined) out.push({ type: 'del', text: la });
        if (lb !== undefined) out.push({ type: 'add', text: lb });
      }
      shown++;
    }
    return out;
  },

  diffFile(file: FileNode): DiffLine[] {
    const last = this.getLatestCommit();
    const oldContent = last?.snapshot[file.id]?.content ?? '';
    const newContent = file.content ?? '';
    return this.diffText(oldContent, newContent);
  },
};
