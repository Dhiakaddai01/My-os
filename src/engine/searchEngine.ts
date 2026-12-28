import { CalendarEvent, FileNode, TaskItem } from '../types';

export interface SearchHit {
  kind: 'file' | 'task' | 'event';
  id: string;
  title: string;
  snippet: string;
  matchReason?: 'name' | 'content' | 'task' | 'event';
}

interface SearchInput {
  query: string;
  files: FileNode[];
  tasks: TaskItem[];
  events: CalendarEvent[];
}

function runSyncSearch({ query, files, tasks, events }: SearchInput): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return files
      .filter((f) => f.type === 'file' && !f.trashedAt)
      .slice(0, 5)
      .map((f) => ({
        kind: 'file',
        id: f.id,
        title: f.name,
        snippet: (f.content ?? '').replace(/\s+/g, ' ').slice(0, 80),
      }));
  }

  const hits: SearchHit[] = [];

  for (const f of files) {
    if (f.trashedAt || f.type !== 'file') continue;
    const nameMatch = f.name.toLowerCase().includes(q);
    const body = f.content ?? '';
    const bodyIdx = body.toLowerCase().indexOf(q);
    if (nameMatch || bodyIdx >= 0) {
      const start = Math.max(0, bodyIdx - 20);
      hits.push({
        kind: 'file',
        id: f.id,
        title: f.name,
        snippet: bodyIdx >= 0 ? body.slice(start, start + 80).replace(/\s+/g, ' ') : body.slice(0, 80).replace(/\s+/g, ' '),
        matchReason: nameMatch ? 'name' : 'content',
      });
    }
  }

  for (const t of tasks) {
    if (t.title.toLowerCase().includes(q)) {
      hits.push({
        kind: 'task',
        id: t.id,
        title: t.title,
        snippet: t.dueDate,
        matchReason: 'task',
      });
    }
  }

  for (const e of events) {
    if (e.title.toLowerCase().includes(q) || e.notes.toLowerCase().includes(q)) {
      hits.push({
        kind: 'event',
        id: e.id,
        title: e.title,
        snippet: `${e.date} ${e.time}`,
        matchReason: 'event',
      });
    }
  }

  return hits.slice(0, 18);
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqCounter = 1;

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
  if (workerInstance) return workerInstance;
  try {
    const source = `
      self.onmessage = function(ev) {
        var d = ev.data;
        var q = (d.query || '').trim().toLowerCase();
        var hits = [];
        if (!q) {
          var files = d.files || [];
          for (var i = 0; i < files.length && hits.length < 5; i++) {
            var f = files[i];
            if (!f.trashedAt && f.type === 'file') {
              hits.push({ kind: 'file', id: f.id, title: f.name, snippet: (f.content || '').replace(/\\s+/g, ' ').slice(0, 80) });
            }
          }
        } else {
          var fl = d.files || [];
          for (var j = 0; j < fl.length; j++) {
            var item = fl[j];
            if (item.trashedAt || item.type !== 'file') continue;
            var body = item.content || '';
            var nm = item.name.toLowerCase().indexOf(q) >= 0;
            var bi = body.toLowerCase().indexOf(q);
            if (nm || bi >= 0) {
              var st = bi > 20 ? bi - 20 : 0;
              hits.push({ kind: 'file', id: item.id, title: item.name, snippet: body.slice(st, st + 80).replace(/\\s+/g, ' ') });
            }
          }
          var tk = d.tasks || [];
          for (var k = 0; k < tk.length; k++) {
            if ((tk[k].title || '').toLowerCase().indexOf(q) >= 0) {
              hits.push({ kind: 'task', id: tk[k].id, title: tk[k].title, snippet: tk[k].dueDate || '' });
            }
          }
          var evs = d.events || [];
          for (var m = 0; m < evs.length; m++) {
            if ((evs[m].title || '').toLowerCase().indexOf(q) >= 0 || (evs[m].notes || '').toLowerCase().indexOf(q) >= 0) {
              hits.push({ kind: 'event', id: evs[m].id, title: evs[m].title, snippet: (evs[m].date || '') + ' ' + (evs[m].time || '') });
            }
          }
        }
        self.postMessage({ id: d.id, hits: hits.slice(0, 18) });
      };
    `;
    const blob = new Blob([source], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    workerInstance = new Worker(url);
    return workerInstance;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function searchWorkspaceAsync(input: SearchInput): Promise<SearchHit[]> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(runSyncSearch(input));
  }
  const id = reqCounter++;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve(runSyncSearch(input));
    }, 350);
    const handler = (ev: MessageEvent<{ id: number; hits: SearchHit[] }>) => {
      if (ev.data?.id !== id) return;
      window.clearTimeout(timer);
      worker.removeEventListener('message', handler);
      resolve(ev.data.hits);
    };
    worker.addEventListener('message', handler);
    worker.postMessage({ id, ...input });
  });
}
