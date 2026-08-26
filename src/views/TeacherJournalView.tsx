/**
 * "Журнал" — учитель кликает на ученика и видит его реальную статистику:
 * темы, решено по номерам, аналитика по заданиям, динамика по пробникам.
 * Использует ту же агрегацию, что и собственный дашборд ученика
 * (GET /api/students/:id/stats зеркалит GET /api/student/stats).
 */
import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { examTaskNames } from '../constants/examMeta';

interface StudentStats {
  topicsStudied: string[];
  perNumber: Record<number, { solved: number; attempts: number; errorRate: number }>;
  mockScoreTrend: { id: string; title: string; score: number; completedAt: string; reviewed: boolean }[];
}

export const TeacherJournalView: React.FC = () => {
  const { students } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedId) {
      setStats(null);
      return;
    }
    setLoading(true);
    fetch(`/api/students/${selectedId}/stats`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setStats(data))
      .finally(() => setLoading(false));
  }, [selectedId]);

  const selectedStudent = students.find((s: any) => s.id === selectedId);
  const perNumber: Record<number, { solved: number; attempts: number; errorRate: number }> = stats?.perNumber || {};
  const totalSolved = Object.values(perNumber).reduce((sum: number, n) => sum + n.solved, 0);

  const weakNumbers = Object.entries(perNumber)
    .filter(([, s]) => s.attempts > 0)
    .sort((a, b) => b[1].errorRate - a[1].errorRate)
    .slice(0, 3);

  // Точки динамики распределяем равномерно по X.
  const chartPad = 50;
  const chartW = 500;
  const xFor = (i: number, n: number) => (n <= 1 ? chartW / 2 : chartPad + (i * (chartW - 2 * chartPad)) / (n - 1));
  const yFor = (score: number) => 200 - (180 * Math.max(0, Math.min(100, score))) / 100;

  return (
    <div className="p-4 max-w-6xl mx-auto space-y-5">
      <h2 className="text-xl font-black text-slate-900">Журнал</h2>
      <p className="text-xs text-slate-500 -mt-3">Реальная статистика по каждому ученику — темы, номера, динамика пробников.</p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Список учеников */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-3 space-y-1.5 max-h-[70vh] overflow-y-auto">
          {students.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Список учеников пуст</p>
          ) : (
            students.map((s: any) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors ${
                  selectedId === s.id ? 'bg-indigo-600 text-white' : 'hover:bg-slate-50 text-slate-800'
                }`}
              >
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${selectedId === s.id ? 'bg-white/15' : 'bg-indigo-50'}`}>
                  <User className={`h-4 w-4 ${selectedId === s.id ? 'text-white' : 'text-indigo-500'}`} />
                </div>
                <span className="text-sm font-bold truncate">{s.name}</span>
              </button>
            ))
          )}
        </div>

        {/* Статистика выбранного ученика */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedId ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-12 text-center">
              <p className="text-sm text-slate-400">Выбери ученика слева, чтобы увидеть его статистику</p>
            </div>
          ) : loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <p className="text-sm text-slate-400">Загрузка...</p>
            </div>
          ) : (
            <>
              <h3 className="font-extrabold text-slate-900 text-lg">{selectedStudent?.name}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Решено задач</p>
                  <span className="text-3xl font-extrabold text-slate-905 tracking-tight mt-1 block">{totalSolved}</span>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Последний пробник</p>
                  {stats && stats.mockScoreTrend.length > 0 ? (
                    <span className="text-3xl font-extrabold text-slate-905 tracking-tight mt-1 block">
                      {stats.mockScoreTrend[stats.mockScoreTrend.length - 1].score}
                    </span>
                  ) : (
                    <p className="text-xs text-slate-400 mt-2">Пробников ещё не было</p>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h4 className="font-extrabold text-slate-900 text-sm mb-3">Динамика по пробникам</h4>
                {!stats || stats.mockScoreTrend.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">Учитель ещё не выдавал пробников этому ученику.</p>
                ) : (
                  <div className="relative h-40 w-full">
                    <svg className="w-full h-full" viewBox="0 0 500 200" preserveAspectRatio="none">
                      <line x1="0" y1="50" x2="500" y2="50" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                      <line x1="0" y1="100" x2="500" y2="100" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                      <line x1="0" y1="150" x2="500" y2="150" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                      {stats.mockScoreTrend.length > 1 && (
                        <path
                          d={stats.mockScoreTrend.map((t, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i, stats.mockScoreTrend.length)},${yFor(t.score)}`).join(' ')}
                          fill="none"
                          stroke="#4f46e5"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {stats.mockScoreTrend.map((t, i) => (
                        <circle
                          key={t.id}
                          cx={xFor(i, stats.mockScoreTrend.length)}
                          cy={yFor(t.score)}
                          r="5"
                          fill={t.reviewed ? '#4f46e5' : '#ffffff'}
                          stroke="#4f46e5"
                          strokeWidth="2"
                        >
                          <title>{t.title}: {t.score} ({t.reviewed ? 'проверено' : 'на проверке'})</title>
                        </circle>
                      ))}
                    </svg>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h4 className="font-extrabold text-slate-900 text-sm mb-3">Слабые места</h4>
                  {weakNumbers.length === 0 ? (
                    <p className="text-xs text-slate-400">Недостаточно данных.</p>
                  ) : (
                    <div className="space-y-3">
                      {weakNumbers.map(([num, s]) => (
                        <div key={num} className="space-y-1">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-slate-700">№{num}. {examTaskNames[Number(num)]}</span>
                            <span className="text-rose-500 font-extrabold">{Math.round(s.errorRate * 100)}% ошибок</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500 rounded-full" style={{ width: `${Math.round(s.errorRate * 100)}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h4 className="font-extrabold text-slate-900 text-sm mb-3">Изученные темы</h4>
                  {!stats || stats.topicsStudied.length === 0 ? (
                    <p className="text-xs text-slate-400">Пока ничего не решено.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {stats.topicsStudied.map((t) => (
                        <span key={t} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold rounded-full">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h4 className="font-extrabold text-slate-900 text-sm mb-3">Решено по номерам</h4>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5">
                  {Array.from({ length: 19 }, (_, i) => i + 1).map((num) => {
                    const solved = perNumber[num]?.solved || 0;
                    return (
                      <div
                        key={num}
                        title={examTaskNames[num]}
                        className={`p-2 rounded-xl border text-center ${
                          solved > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="text-xs font-black">№{num}</div>
                        <div className="text-[9px]">{solved}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
