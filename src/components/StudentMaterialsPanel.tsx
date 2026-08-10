/**
 * Раздел "Материалы" на стороне ученика — то же самое, что видит учитель в
 * MaterialsPanel.tsx, но только для чтения (без загрузки/удаления) и с
 * фильтрацией по группе ученика на сервере (см. GET /api/student/materials).
 */
import React, { useState, useEffect, useCallback } from "react";

interface Material {
  id: string;
  category: string;
  title: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

const CATEGORIES: { key: string; label: string }[] = [
  { key: "theory", label: "Теория" },
  { key: "past_exams", label: "Варианты ЕГЭ прошлых лет" },
  { key: "mock_exams", label: "Варианты пробников" },
  { key: "other", label: "Другое" },
];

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

      <div className="space-y-2">
        {loading && <div className="text-sm text-slate-400">Загрузка списка...</div>}
        {!loading && materials.length === 0 && (
          <div className="text-sm text-slate-400 text-center py-8 bg-slate-50 rounded-xl">
            В этом разделе пока ничего нет
          </div>
        )}
        {materials.map((m) => (
          <div
            key={m.id}
            className="flex items-center justify-between gap-3 bg-white border border-slate-150 rounded-xl px-4 py-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-800 truncate">{m.title}</div>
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
