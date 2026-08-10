/**
 * "Мои файлы" — ученик загружает сюда конспекты с урока и домашние работы
 * (обычно фото тетради с телефона), учитель видит их в своём кабинете через
 * GET /api/students/:id/uploads.
 */
import React, { useState, useEffect, useCallback } from "react";

interface Upload {
  id: string;
  category: string;
  title: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

const CATEGORIES: { key: string; label: string }[] = [
  { key: "note", label: "Конспект" },
  { key: "homework", label: "Домашняя работа" },
];

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export const StudentUploadsPanel: React.FC = () => {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState(CATEGORIES[0].key);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/uploads", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUploads(data.uploads);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async () => {
    if (!uploadFile) {
      setErrorMsg("Выбери файл — фото, PDF или Word");
      return;
    }
    setUploading(true);
    setErrorMsg("");
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("category", uploadCategory);
      formData.append("title", uploadTitle.trim() || uploadFile.name);

      const res = await fetch("/api/student/uploads", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || "Не удалось загрузить файл");
        return;
      }

      setUploadTitle("");
      setUploadFile(null);
      const fileInput = document.getElementById("student-upload-file-input") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      load();
    } catch {
      setErrorMsg("Не удалось связаться с сервером");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-5">
      <h2 className="text-xl font-black text-slate-900">Мои файлы</h2>
      <p className="text-xs text-slate-500 -mt-3">Загружай сюда конспекты с урока и домашние работы — учитель увидит их в твоей карточке.</p>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Название (необязательно — по умолчанию имя файла)"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="student-upload-file-input"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/heic,image/webp,.doc,.docx"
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
        <p className="text-[11px] text-slate-400">PDF, фото (jpg/png/heic/webp) или Word, до 50 МБ.</p>
      </div>

      <div className="space-y-2">
        {loading && <div className="text-sm text-slate-400">Загрузка списка...</div>}
        {!loading && uploads.length === 0 && (
          <div className="text-sm text-slate-400 text-center py-8 bg-slate-50 rounded-xl">
            Пока ничего не загружено
          </div>
        )}
        {uploads.map((u) => (
          <div
            key={u.id}
            className="flex items-center justify-between gap-3 bg-white border border-slate-150 rounded-xl px-4 py-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded uppercase">
                  {CATEGORIES.find((c) => c.key === u.category)?.label || u.category}
                </span>
                <div className="text-sm font-semibold text-slate-800 truncate">{u.title}</div>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {formatSize(u.size)} · загружено {formatDate(u.uploadedAt)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
