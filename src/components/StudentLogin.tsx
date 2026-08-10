/**
 * Экран входа для ученика (логин + пароль, выданные учителем).
 *
 * Использование в App.tsx — на лендинге, где раньше был единственный
 * вход для учителя, теперь два варианта входа:
 *   <StudentLogin onSuccess={(student) => { ... }} />
 */
import React, { useState } from "react";

interface StudentLoginProps {
  onSuccess: (student: { id: string; name: string; username: string }) => void;
}

export const StudentLogin: React.FC<StudentLoginProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/student-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось войти");
        return;
      }
      onSuccess(data.student);
    } catch {
      setError("Не удалось связаться с сервером");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 max-w-sm mx-auto">
      <div>
        <label className="text-xs font-medium text-slate-500 mb-1 block">Логин</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Логин, который дал преподаватель"
          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
          autoComplete="username"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-500 mb-1 block">Пароль</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Пароль"
          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
          autoComplete="current-password"
        />
      </div>
      {error && <div className="text-sm text-rose-600">{error}</div>}
      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl disabled:opacity-50"
      >
        {loading ? "Вход..." : "Войти"}
      </button>
    </form>
  );
};
