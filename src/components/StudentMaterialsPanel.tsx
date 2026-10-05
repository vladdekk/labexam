/**
 * Раздел "Материалы" на стороне ученика — то же самое, что видит учитель в
 * MaterialsPanel.tsx, но только для чтения (без загрузки/удаления) и с
 * фильтрацией по группе ученика на сервере (см. GET /api/student/materials).
 */
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { examTaskNames, MATERIAL_TOPICS } from "../constants/examMeta";

interface Material {
  id: string;
  category: string;
  title: string;
  originalName: string;
  size: number;
  uploadedAt: string;
  taskNumber: number | null;
  topic: string | null;
}

const CATEGORIES: { key: string; label: string }[] = [
  { key: "theory", label: "Теория" },
  { key: "past_exams", label: "Варианты ЕГЭ прошлых лет" },
  { key: "mock_exams", label: "Варианты пробников" },
  { key: "other", label: "Другое" },
];

type TagValue = string;
function decodeTag(value: TagValue): { taskNumber: number | ""; topic: string } {
  if (value.startsWith("num:")) return { taskNumber: Number(value.slice(4)), topic: "" };
  if (value.startsWith("topic:")) return { taskNumber: "", topic: value.slice(6) };
  return { taskNumber: "", topic: "" };
}
function tagLabels(m: Material): string[] {
  const labels: string[] = [];
  if (m.taskNumber) labels.push(`№${m.taskNumber}`);
  if (m.topic) labels.push(m.topic);
  return labels;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export const StudentMaterialsPanel: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].key);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(false);
  const [tileFilter, setTileFilter] = useState<TagValue>("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/student/materials?category=${activeCategory}`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMaterials(data.materials);
      }
    } finally {
      setLoading(false);
    }
  }, [activeCategory]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setTileFilter("");
  }, [activeCategory]);

  const visibleMaterials = useMemo(() => {
    if (activeCategory !== "theory" || !tileFilter) return materials;
    const { taskNumber, topic } = decodeTag(tileFilter);
    return materials.filter((m) => (taskNumber ? m.taskNumber === taskNumber : m.topic === topic));
  }, [materials, activeCategory, tileFilter]);

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-5">
      <h2 className="text-xl font-black text-slate-900">Материалы</h2>

      <div className="flex gap-1.5 flex-wrap border-b border-slate-150 pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setActiveCategory(c.key)}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-lg transition-colors ${
              activeCategory === c.key
                ? "bg-indigo-600 text-white"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {activeCategory === "theory" && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">По номеру задания</h3>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
              {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
                const tag = `num:${num}`;
                const isActive = tileFilter === tag;
                return (
                  <button
                    key={tag}
                    onClick={() => setTileFilter(isActive ? "" : tag)}
                    title={examTaskNames[num]}
                    className={`p-2 rounded-xl border text-center transition-colors ${
                      isActive
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-white border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <div className="text-xs font-black">№{num}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">По теме</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {MATERIAL_TOPICS.map((t) => {
                const tag = `topic:${t}`;
                const isActive = tileFilter === tag;
                return (
                  <button
                    key={tag}
                    onClick={() => setTileFilter(isActive ? "" : tag)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isActive
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-white border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <div className="text-xs font-bold">{t}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {tileFilter && (
            <button
              onClick={() => setTileFilter("")}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
            >
              ✕ Сбросить фильтр — показать все материалы теории
            </button>
          )}
        </div>
      )}

      <div className="space-y-2">
        {loading && <div className="text-sm text-slate-400">Загрузка списка...</div>}
        {!loading && visibleMaterials.length === 0 && (
          <div className="text-sm text-slate-400 text-center py-8 bg-slate-50 rounded-xl">
            {tileFilter ? "В этом окошке пока ничего нет" : "В этом разделе пока ничего нет"}
          </div>
        )}
        {visibleMaterials.map((m) => (
          <div
            key={m.id}
            className="flex items-center justify-between gap-3 bg-white border border-slate-150 rounded-xl px-4 py-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-800 truncate">
                {m.title}
                {tagLabels(m).map((label) => (
                  <span key={label} className="ml-1.5 px-1.5 py-0.5 bg-indigo-50 text-indigo-700 text-[9px] font-bold rounded uppercase align-middle">
                    {label}
                  </span>
                ))}
              </div>
              <div className="text-[11px] text-slate-400">
                {formatSize(m.size)} · загружено {formatDate(m.uploadedAt)}
              </div>
            </div>
            <a
              href={`/api/student/materials/${m.id}/download`}
              className="shrink-0 px-3 py-1.5 text-xs font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
            >
              Скачать
            </a>
          </div>
        ))}
      </div>
    </div>
  );
};
