/**
 * Раздел "Материалы": PDF-файлы, разложенные по подвкладкам (теория,
 * варианты прошлых лет, пробники, другое).
 *
 * Использование в App.tsx:
 *   import { MaterialsPanel } from './components/MaterialsPanel';
 *   ...
 *   {currentView === 'materials' && <MaterialsPanel />}
 */
import React, { useState, useEffect, useCallback } from "react";

interface Material {
  id: string;
  category: string;
  title: string;
  originalName: string;
  size: number;
  uploadedAt: string;
  groupId: string | null;
  groupName: string | null;
}

interface Group {
  id: string;
  name: string;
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

export const MaterialsPanel: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].key);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadGroupId, setUploadGroupId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/materials?category=${activeCategory}`, { credentials: "include" });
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
    fetch("/api/groups", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setGroups(data.groups || []));
  }, []);

  const upload = async () => {
    if (!uploadFile) {
      setErrorMsg("Выбери PDF-файл");
      return;
    }
    setUploading(true);
    setErrorMsg("");
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("category", activeCategory);
      formData.append("title", uploadTitle.trim() || uploadFile.name);
      if (uploadGroupId) formData.append("groupId", uploadGroupId);

      const res = await fetch("/api/materials", {
        method: "POST",
        credentials: "include",
        body: formData, // без Content-Type — браузер сам проставит multipart/form-data с boundary
      });

      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || "Не удалось загрузить файл");
        return;
      }

      setUploadTitle("");
      setUploadGroupId("");
      setUploadFile(null);
      const fileInput = document.getElementById("material-file-input") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      load();
    } catch {
      setErrorMsg("Не удалось связаться с сервером");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить этот файл? Это необратимо.")) return;
    const res = await fetch(`/api/materials/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) {
      setMaterials((prev) => prev.filter((m) => m.id !== id));
    }
  };

  const changeGroup = async (id: string, groupId: string) => {
    const res = await fetch(`/api/materials/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ groupId }),
    });
    if (res.ok) load();
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-5">
      <h2 className="text-xl font-black text-slate-900">Материалы</h2>

      {/* Подвкладки */}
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

      {/* Форма загрузки */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-800">
          Загрузить в «{CATEGORIES.find((c) => c.key === activeCategory)?.label}»
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Название (необязательно — по умолчанию имя файла)"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <select
            value={uploadGroupId}
            onChange={(e) => setUploadGroupId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Все ученики</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="material-file-input"
            type="file"
            accept="application/pdf"
            onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            className="text-sm flex-1"
          />
          <button
            onClick={upload}
            disabled={uploading}
            className="px-4 py-2 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
          >
            {uploading ? "Загрузка..." : "Загрузить"}
          </button>
        </div>
        {errorMsg && <div className="text-sm text-rose-600">{errorMsg}</div>}
        <p className="text-[11px] text-slate-400">Только PDF, до 50 МБ.</p>
      </div>

      {/* Список файлов */}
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
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={m.groupId || ""}
                onChange={(e) => changeGroup(m.id, e.target.value)}
                className="px-2 py-1.5 text-[11px] font-bold border border-slate-200 rounded-lg bg-white max-w-[110px]"
                title="Кому видно"
              >
                <option value="">Всем</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
              <a
                href={`/api/materials/${m.id}/download`}
                className="px-3 py-1.5 text-xs font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
              >
                Скачать
              </a>
              <button
                onClick={() => remove(m.id)}
                className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
              >
                Удалить
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
