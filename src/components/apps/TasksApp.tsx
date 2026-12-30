import React, { useMemo, useState } from 'react';
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { TaskPriority } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

type TaskFilter = 'all' | 'active' | 'completed';

export const TasksApp: React.FC<{ windowId?: string }> = () => {
  const { settings, tasks, addTask, toggleTask, deleteTask, clearCompletedTasks, openApp } = useOS();
  const s = useStrings(settings.language);

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'active') return !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    });
  }, [tasks, filter]);

  const remainingCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask(title, priority, dueDate);
    setTitle('');
  };

  const priorityLabel = (p: TaskPriority) => {
    if (p === 'high') return { text: s.priorityHigh, cls: 'text-rose-600 dark:text-rose-400' };
    if (p === 'low') return { text: s.priorityLow, cls: 'text-slate-500 dark:text-slate-400' };
    return { text: s.priorityMedium, cls: 'text-amber-600 dark:text-amber-400' };
  };

  return (
    <div className="flex flex-col h-full">
      {/* Create Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={s.addTaskPlaceholder}
            className="flex-1 h-9 px-3 rounded-lg text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="h-9 px-4 rounded-lg flex items-center gap-1.5 text-sm font-medium text-white cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Plus className="w-4 h-4" />
            <span>{s.addTask}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none cursor-pointer"
            >
              <option value="high">{s.priorityHigh}</option>
              <option value="medium">{s.priorityMedium}</option>
              <option value="low">{s.priorityLow}</option>
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none font-mono-tabular text-xs"
            />
          </div>

          {/* Interactive segmented filter */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(['all', 'active', 'completed'] as TaskFilter[]).map((key) => {
              const label =
                key === 'all' ? s.tasksAll : key === 'active' ? s.tasksActive : s.tasksCompleted;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === key
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto os-scroll divide-y divide-slate-100 dark:divide-slate-800/70">
        {visibleTasks.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{s.noTasks}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{s.noTasksHint}</p>
          </div>
        ) : (
          visibleTasks.map((task) => {
            const pInfo = priorityLabel(task.priority);
            return (
              <div
                key={task.id}
                className="group px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    aria-label={task.title}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      task.completed
                        ? 'text-white border-transparent'
                        : 'border-slate-300 dark:border-slate-600 hover:border-slate-500'
                    }`}
                    style={task.completed ? { backgroundColor: 'var(--os-accent)' } : undefined}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100 font-medium'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 text-xs mt-0.5 text-slate-500 dark:text-slate-400">
                      <span className={pInfo.cls}>{pInfo.text}</span>
                      {task.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{task.dueDate}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  title={s.delete}
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer shrink-0 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Summary */}
      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 tabular-nums">
        <span>
          {remainingCount} {s.remaining} · {completedCount} {s.completed}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              openApp('twin', {
                initialPrompt:
                  settings.language === 'ar'
                    ? 'رتّب مهامي المفتوحة حسب الأولوية واقترح خطة يوم عملية وجلسات تركيز ومواعيد مقترحة.'
                    : 'Prioritize my open tasks and propose a realistic daily schedule with focus blocks.',
              })
            }
            className="text-indigo-600 dark:text-indigo-300 hover:underline flex items-center gap-1 cursor-pointer font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{settings.language === 'ar' ? 'خطة اليوم الذكية' : 'AI Day Plan'}</span>
          </button>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={clearCompletedTasks}
              className="text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              {s.clearCompleted}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
