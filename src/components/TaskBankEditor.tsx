/**
 * Редактор банка задач. Список слева (с фильтрами и пагинацией), форма
 * редактирования справа с живым превью LaTeX через MathText.
 *
 * Использование в App.tsx:
 *   import { TaskBankEditor } from './components/TaskBankEditor';
 *   ...
 *   {currentView === 'taskEditor' && <TaskBankEditor />}
 *
 * И где-то в навигации учителя добавить кнопку:
 *   <button onClick={() => setCurrentView('taskEditor')}>Редактор базы</button>
 * (не забудь добавить 'taskEditor' в тип currentView — см. инструкцию отдельным файлом)
 */
import React, { useEffect, useState, useCallback } from "react";
import { MathText } from "./MathText";
import { taskSources } from "../tasksData";

function getSourceName(id: string): string {
  const code = id.split("-")[2];
  return taskSources[code] || "Источник не определён";
}

interface Task {
  id: string;
  number: number;
  level: "profile" | "base";
  section: "part1" | "part2";
  title: string;
  topic: string;
  points: number;
  question: string;
  correctAnswer: string;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  criteria?: string;
  imageUrl?: string;
  geogebraUrl?: string;
}

const PLACEHOLDER = "Посмотри на сайте";
const PAGE_SIZE = 30;

interface Stats {
  total: number;
  needsAnswer: number;
  needsImage: number;
  byNumber: { number: number; total: number; needsAnswer: number; needsImage: number }[];
}

export const TaskBankEditor: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [filterNumber, setFilterNumber] = useState<number | "">("");
  const [filterSource, setFilterSource] = useState("");
  const [filterNeedsAnswer, setFilterNeedsAnswer] = useState(false);
  const [filterNeedsImage, setFilterNeedsImage] = useState(false);
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState<Task | null>(null);
  const [draft, setDraft] = useState<Task | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks/stats", { credentials: "include" });
      if (res.ok) setStats(await res.json());
    } catch {
      /* тихо игнорируем — не критично для работы редактора */
    }
  }, []);

  const loadTasks = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterNumber !== "") params.set("number", String(filterNumber));
    if (filterSource) params.set("source", filterSource);
    if (filterNeedsAnswer) params.set("needsAnswer", "true");
    if (filterNeedsImage) params.set("needsImage", "true");
    if (search.trim()) params.set("search", search.trim());
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));

    const res = await fetch(`/api/tasks?${params.toString()}`, { credentials: "include" });
    if (res.ok) {
      const data = await res.json();
      setTasks(data.tasks);
      setTotal(data.total);
    }
  }, [filterNumber, filterSource, filterNeedsAnswer, filterNeedsImage, search, page]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const openTask = (t: Task) => {
    setSelected(t);
    setDraft({ ...t });
    setIsNew(false);
    setSaveMsg("");
  };

  const blankTask = (): Task => ({
    id: "",
    number: filterNumber || 1,
    level: "profile",
    section: "part1",
    title: "",
    topic: "",
    points: 1,
    question: "",
    correctAnswer: "",
    explanation: "",
    difficulty: "medium",
  });

  const createNew = () => {
    setSelected(null);
    setDraft(blankTask());
    setIsNew(true);
    setSaveMsg("");
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setSaveMsg("");
    try {
      const res = isNew
        ? await fetch(`/api/tasks`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(draft),
          })
        : await fetch(`/api/tasks/${draft.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              title: draft.title,
              topic: draft.topic,
              points: draft.points,
              question: draft.question,
              correctAnswer: draft.correctAnswer,
              explanation: draft.explanation,
              difficulty: draft.difficulty,
              imageUrl: draft.imageUrl || "",
            }),
          });
      if (!res.ok) {
        const err = await res.json();
        setSaveMsg(err.error || "Ошибка сохранения");
        return;
      }
      const { task } = await res.json();
      setSelected(task);
      setDraft(task);
      setIsNew(false);
      if (isNew) {
        loadTasks();
      } else {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      }
      setSaveMsg("Сохранено");
      loadStats();
    } catch {
      setSaveMsg("Не удалось связаться с сервером");
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = async (force = false) => {
    if (!draft || isNew) return;
    if (!force && !window.confirm(`Удалить задачу ${draft.id} из банка? Это необратимо.`)) {
      return;
    }
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(`/api/tasks/${draft.id}${force ? "?force=true" : ""}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 409) {
        const err = await res.json();
        const names = (err.usedInAssignments || []).map((a: any) => a.title).join(", ");
        if (window.confirm(`${err.error}: ${names}.\n\nВсё равно удалить? В этих работах останется битая ссылка на задачу.`)) {
          await deleteTask(true);
        }
        return;
      }
      if (!res.ok) {
        const err = await res.json();
        setSaveMsg(err.error || "Ошибка удаления");
        return;
      }
      setTasks((prev) => prev.filter((t) => t.id !== draft.id));
      setSelected(null);
      setDraft(null);
      loadStats();
    } catch {
      setSaveMsg("Не удалось связаться с сервером");
    } finally {
      setSaving(false);
    }
  };

  const [autoSelectFirst, setAutoSelectFirst] = useState(false);

  const goToNext = () => {
    if (!selected) return;
    const idx = tasks.findIndex((t) => t.id === selected.id);
    if (idx >= 0 && idx < tasks.length - 1) {
      openTask(tasks[idx + 1]);
    } else if (page * PAGE_SIZE < total) {
      setAutoSelectFirst(true);
      setPage((p) => p + 1); // список подгрузится через useEffect ниже по [filters, page]
    }
  };

  // После перехода на новую страницу через "Следующая" — открыть первую задачу на ней
  useEffect(() => {
    if (autoSelectFirst && tasks.length > 0) {
      openTask(tasks[0]);
      setAutoSelectFirst(false);
    }
  }, [tasks, autoSelectFirst]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex h-[calc(100vh-80px)] gap-4 p-4">
      {/* Левая колонка: фильтры + список */}
      <div className="w-full max-w-md flex flex-col gap-3">
        {stats && (
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
              <div className="text-slate-400">Всего</div>
              <div className="text-lg font-semibold text-slate-900">{stats.total}</div>
            </div>
            <div className="bg-amber-50 rounded-lg p-2 border border-amber-100">
              <div className="text-amber-600">Без ответа</div>
              <div className="text-lg font-semibold text-amber-700">{stats.needsAnswer}</div>
            </div>
            <div className="bg-sky-50 rounded-lg p-2 border border-sky-100">
              <div className="text-sky-600">Без картинки</div>
              <div className="text-lg font-semibold text-sky-700">{stats.needsImage}</div>
            </div>
          </div>
        )}

        <button
          onClick={createNew}
          className="w-full px-3 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
        >
          + Новая задача
        </button>

        <input
          type="text"
          placeholder="Поиск по тексту или ID..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
        />

        <div className="flex gap-2 items-center flex-wrap">
          <select
            value={filterNumber}
            onChange={(e) => {
              setFilterNumber(e.target.value ? Number(e.target.value) : "");
              setPage(1);
            }}
            className="text-sm border border-slate-200 rounded-lg px-2 py-1.5"
          >
            <option value="">Все номера</option>
            {Array.from({ length: 19 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Задание {n}
              </option>
            ))}
          </select>

          <select
            value={filterSource}
            onChange={(e) => {
              setFilterSource(e.target.value);
              setPage(1);
            }}
            className="text-sm border border-slate-200 rounded-lg px-2 py-1.5"
          >
            <option value="">Все источники</option>
            {Object.entries(taskSources).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={filterNeedsAnswer}
              onChange={(e) => {
                setFilterNeedsAnswer(e.target.checked);
                setPage(1);
              }}
            />
            Без ответа
          </label>

          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={filterNeedsImage}
              onChange={(e) => {
                setFilterNeedsImage(e.target.checked);
                setPage(1);
              }}
            />
            Без картинки
          </label>
        </div>

        <div className="flex-1 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-50">
          {tasks.map((t) => (
            <button
              key={t.id}
              onClick={() => openTask(t)}
              className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors ${
                selected?.id === t.id ? "bg-indigo-50" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-xs font-mono text-slate-400 shrink-0">{t.id}</span>
                  <span className="text-[10px] text-slate-400 truncate">{getSourceName(t.id)}</span>
                </div>
                <div className="flex gap-1 shrink-0">
                  {t.correctAnswer === PLACEHOLDER && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
                      нет ответа
                    </span>
                  )}
                  {!t.imageUrl && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-sky-100 text-sky-700 rounded">
                      нет картинки
                    </span>
                  )}
                </div>
              </div>
              <div className="text-sm text-slate-700 line-clamp-2 mt-0.5">{t.question}</div>
            </button>
          ))}
          {tasks.length === 0 && (
            <div className="p-4 text-sm text-slate-400 text-center">Ничего не найдено</div>
          )}
        </div>

        <div className="flex items-center justify-between text-sm text-slate-500">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            ← Назад
          </button>
          <span>
            стр. {page} из {totalPages} ({total} задач)
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            Вперёд →
          </button>
        </div>
      </div>

      {/* Правая колонка: форма редактирования */}
      <div className="flex-1 overflow-y-auto border border-slate-100 rounded-lg p-4">
        {!draft ? (
          <div className="h-full flex items-center justify-center text-slate-400 text-sm">
            Выбери задачу слева, чтобы редактировать
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                {isNew ? (
                  <input
                    type="text"
                    value={draft.id}
                    onChange={(e) => setDraft({ ...draft, id: e.target.value.trim(), number: Number(e.target.value.slice(0, 2)) || draft.number })}
                    placeholder="XX-YYY-ZZ, напр. 06-188-05"
                    className="text-xs font-mono border border-emerald-300 bg-emerald-50 rounded px-2 py-1 w-40"
                  />
                ) : (
                  <>
                    <span className="text-xs font-mono text-slate-400">{draft.id}</span>
                    <span className="text-xs text-slate-500">Источник: {getSourceName(draft.id)}</span>
                  </>
                )}
                {isNew && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded">новая</span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={save}
                  disabled={saving}
                  className="px-4 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? "Сохранение..." : "Сохранить"}
                </button>
                {!isNew && (
                  <button
                    onClick={() => deleteTask()}
                    disabled={saving}
                    className="px-4 py-1.5 text-sm font-medium border border-rose-200 text-rose-600 rounded-lg hover:bg-rose-50 disabled:opacity-50"
                  >
                    Удалить
                  </button>
                )}
                {!isNew && (
                  <button
                    onClick={goToNext}
                    className="px-4 py-1.5 text-sm font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    Следующая →
                  </button>
                )}
              </div>
            </div>
            {saveMsg && (
              <div className={`text-sm ${saveMsg === "Сохранено" ? "text-emerald-600" : "text-rose-600"}`}>
                {saveMsg}
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">
                Условие (LaTeX: $...$ инлайн, $$...$$ блок)
              </label>
              <textarea
                value={draft.question}
                onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                rows={4}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
              <div className="mt-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
                <MathText text={draft.question} className="text-sm text-slate-800" />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Правильный ответ</label>
              <input
                type="text"
                value={draft.correctAnswer}
                onChange={(e) => setDraft({ ...draft, correctAnswer: e.target.value })}
                className={`w-full px-3 py-2 text-sm border rounded-lg ${
                  draft.correctAnswer === PLACEHOLDER
                    ? "border-amber-300 bg-amber-50"
                    : "border-slate-200"
                }`}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Решение</label>
              <textarea
                value={draft.explanation}
                onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
                rows={6}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
              <div className="mt-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
                <MathText text={draft.explanation} className="text-sm text-slate-800" />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">
                Путь к картинке (например /tasks_images/{draft.id}.svg)
              </label>
              <input
                type="text"
                value={draft.imageUrl || ""}
                onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                placeholder={`/tasks_images/${draft.id}.svg`}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
              {draft.imageUrl && (
                <div className="mt-2 p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-center">
                  <img src={draft.imageUrl} alt="Превью" className="max-h-40 object-contain" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1 block">Баллы</label>
                <input
                  type="number"
                  value={draft.points}
                  onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1 block">Сложность</label>
                <select
                  value={draft.difficulty}
                  onChange={(e) => setDraft({ ...draft, difficulty: e.target.value as Task["difficulty"] })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option value="easy">Лёгкая</option>
                  <option value="medium">Средняя</option>
                  <option value="hard">Сложная</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1 block">Тема</label>
                <input
                  type="text"
                  value={draft.topic}
                  onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
