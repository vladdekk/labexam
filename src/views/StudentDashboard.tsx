import React from 'react';
import { Bookmark, ChevronRight, TrendingUp } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { examTaskNames } from '../constants/examMeta';

export const StudentDashboard: React.FC = () => {
  const {
    user,
    studentStats,
    bookmarkedTasks,
    generateCustomVariant,
    totalLevelTasksCount,
    setSelectedTaskNumber,
    setCurrentView,
  } = useApp();

  const perNumber: Record<number, { solved: number; attempts: number; errorRate: number }> = studentStats?.perNumber || {};
  const totalSolved = Object.values(perNumber).reduce((sum: number, n) => sum + n.solved, 0);
  const completionPercentage = totalLevelTasksCount > 0 ? Math.round((totalSolved / totalLevelTasksCount) * 100) : 0;

  const mockTrend = studentStats?.mockScoreTrend || [];
  const latestMock = mockTrend.length > 0 ? mockTrend[mockTrend.length - 1] : null;
  const maxScore = user.level === 'profile' ? 100 : 5;

  const weakNumbers = Object.entries(perNumber)
    .filter(([, s]: any) => s.attempts > 0)
    .sort((a: any, b: any) => b[1].errorRate - a[1].errorRate)
    .slice(0, 3) as [string, { solved: number; attempts: number; errorRate: number }][];

  const topicsStudied = studentStats?.topicsStudied || [];

  // Точки графика распределяем равномерно по X; при 1 точке — по центру.
  const chartPad = 50;
  const chartW = 500;
  const xFor = (i: number, n: number) => (n <= 1 ? chartW / 2 : chartPad + (i * (chartW - 2 * chartPad)) / (n - 1));
  const yFor = (score: number) => 200 - (180 * Math.max(0, Math.min(maxScore, score))) / maxScore;

  const openNumberInCatalog = (num: number) => {
    setSelectedTaskNumber(num);
    setCurrentView('catalog');
  };

  return (
              <>
                {/* Greeting banner */}
                <div className="bg-gradient-to-r from-indigo-50 to-indigo-100/30 p-6 rounded-3xl border border-indigo-100 flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="px-2.5 py-0.5 bg-indigo-200 text-indigo-800 font-black text-[10px] rounded-full uppercase leading-none tracking-wide">
                      Кабинет ученика
                    </span>
                    <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2 mt-4 font-sans">
                      Привет, {user.name}! 📚
                    </h2>
                    <p className="text-slate-650 text-xs mt-1">Рад видеть тебя! Выполняй домашние работы и пробные тесты от преподавателя Владислава для детального отслеживания своей динамики.</p>
                  </div>
                  <div className="hidden md:block text-right">
                    <span className="text-xs text-indigo-650 font-extrabold">Учитель: Владислав</span>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-sans">База ЕГЭ загружена</p>
                  </div>
                </div>

                {/* 🎲 Собрать тренировочный вариант ЕГЭ самостоятельно */}
                <div className="bg-white p-6 rounded-3xl border border-slate-205 shadow-sm space-y-4 text-left">
                  <div className="flex items-start justify-between flex-wrap gap-2">
                    <div className="space-y-1">
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-[10px] rounded-md uppercase tracking-wider">
                        Самоподготовка
                      </span>
                      <h3 className="text-lg font-black text-slate-900 tracking-tight mt-1.5 font-sans">
                        Генератор индивидуальных вариантов (1-19) 🚀
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed font-sans max-w-2xl">
                        Сгенерируйте и решите тренировочный вариант КИМ ЕГЭ. <strong>Задания 1-12</strong> будут проверены платформой мгновенно и автоматически. <strong>Задания 13-19</strong> (вторая часть) вы сможете решить письменно, а затем самостоятельно оценить себя по подробным критериям экспертов ФИПИ и образцам решений.
                      </p>
                    </div>
                    <div className="px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-200 text-center min-w-[100px]">
                      <span className="block text-[9px] uppercase font-bold text-slate-400">Доступно тем</span>
                      <span className="font-extrabold text-xs text-slate-800">{user.level === 'profile' ? '19 из 19' : '5 из 5'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      onClick={() => generateCustomVariant(false)}
                      className="p-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white transition duration-200 shadow-sm hover:shadow-md cursor-pointer flex items-center justify-between group text-left"
                    >
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-sm flex items-center gap-1.5">
                          🎲 Собрать полный вариант ЕГЭ
                        </p>
                        <p className="text-indigo-100 text-[10px] font-normal leading-tight">
                          Включает всю первую и вторую часть ({user.level === 'profile' ? '1–19' : '1–5'})
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-indigo-200 group-hover:translate-x-1 transition-transform shrink-0" />
                    </button>

                    <button
                      onClick={() => generateCustomVariant(true)}
                      className="p-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white transition duration-200 shadow-sm hover:shadow-md cursor-pointer flex items-center justify-between group text-left"
                    >
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-sm flex items-center gap-1.5">
                          ⏱️ Только тестовая часть
                        </p>
                        <p className="text-slate-400 text-[10px] font-normal leading-tight">
                          Быстрый автоматический тест по первой части ({user.level === 'profile' ? '1–12' : '1–5'})
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-slate-400 group-hover:translate-x-1 transition-transform shrink-0" />
                    </button>
                  </div>
                </div>

                {/* Stat Cards Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Последний пробник</p>
                      {latestMock ? (
                        <>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-3xl font-extrabold text-slate-905 tracking-tight font-sans">{latestMock.score}</span>
                            <span className="text-xs text-slate-400 font-medium font-sans">/{user.level === 'profile' ? '100б' : '5'}</span>
                          </div>
                          <p className="text-[10px] text-indigo-650 font-semibold mt-1.5 flex items-center gap-0.5">
                            <TrendingUp className="h-3 w-3" />
                            {latestMock.reviewed ? 'Проверено учителем' : 'Ожидает проверки'}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-400 mt-2 max-w-[140px]">Пока нет пробников от учителя</p>
                      )}
                    </div>
                    {latestMock && (
                      <div className="relative h-14 w-14 flex items-center justify-center">
                        <svg className="absolute inset-0 h-full w-full rotate-[-90deg]">
                          <circle cx="28" cy="28" r="24" stroke="#f1f5f9" strokeWidth="4" fill="transparent" />
                          <circle
                            cx="28"
                            cy="28"
                            r="24"
                            stroke="#4f46e5"
                            strokeWidth="4"
                            fill="transparent"
                            strokeDasharray="150"
                            strokeDashoffset={150 - (150 * latestMock.score) / maxScore}
                          />
                        </svg>
                        <span className="text-[10px] font-black text-indigo-600">%</span>
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Выполнено задач</p>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl font-extrabold text-slate-905 tracking-tight font-sans">{totalSolved}</span>
                      <span className="text-xs text-slate-400 font-medium font-sans">/ {totalLevelTasksCount} шт.</span>
                    </div>
                    <div className="mt-2.5 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${completionPercentage}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1.5 font-medium">Решено {completionPercentage}% банка</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Избранные задачи</p>
                      <h3 className="text-3xl font-extrabold text-slate-905 tracking-tight mt-1 font-sans">{bookmarkedTasks.length}</h3>
                      <p className="text-[10px] text-slate-400 font-medium mt-1 font-sans">Отмечено флажком</p>
                    </div>
                    <div className="h-10 w-10 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center">
                      <Bookmark className="h-5 w-5 text-indigo-600 fill-current" />
                    </div>
                  </div>
                </div>

                {/* Thematic analysis and review charts */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-12 lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-base">Динамика тестового балла</h3>
                        <p className="text-xs text-slate-400 mt-0.5">По пробникам, которые выдал учитель</p>
                      </div>
                      <div className="text-[11px] text-slate-600 font-bold bg-slate-50 px-2.5 py-1 rounded-lg border font-sans">
                        Уровень: {user.level === 'profile' ? 'Профильный (100б)' : 'Базовый'}
                      </div>
                    </div>

                    {mockTrend.length === 0 ? (
                      <div className="h-48 flex items-center justify-center text-center px-6">
                        <p className="text-xs text-slate-400">Учитель ещё не выдавал пробных экзаменов — как только появится первый сданный пробник, здесь появится график.</p>
                      </div>
                    ) : (
                      <div className="relative h-48 w-full select-none" id="progress-chart-svg">
                        <svg className="w-full h-full" viewBox="0 0 500 200" preserveAspectRatio="none">
                          <line x1="0" y1="50" x2="500" y2="50" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                          <line x1="0" y1="100" x2="500" y2="100" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                          <line x1="0" y1="150" x2="500" y2="150" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                          {mockTrend.length > 1 && (
                            <>
                              <path
                                d={mockTrend.map((t, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i, mockTrend.length)},${yFor(t.score)}`).join(' ')}
                                fill="none"
                                stroke="#4f46e5"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <path
                                d={`M ${xFor(0, mockTrend.length)},200 ` +
                                  mockTrend.map((t, i) => `L ${xFor(i, mockTrend.length)},${yFor(t.score)}`).join(' ') +
                                  ` L ${xFor(mockTrend.length - 1, mockTrend.length)},200 Z`}
                                className="opacity-5 fill-indigo-600"
                              />
                            </>
                          )}
                          {mockTrend.map((t, i) => (
                            <circle
                              key={t.id}
                              cx={xFor(i, mockTrend.length)}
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

                  <div className="md:col-span-12 lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left flex flex-col justify-between font-sans">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">Аналитика по заданиям</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Где больше всего ошибок</p>
                    </div>
                    {weakNumbers.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4">Пока недостаточно решённых задач для аналитики.</p>
                    ) : (
                      <div className="space-y-4 py-4">
                        {weakNumbers.map(([num, stats]) => (
                          <div key={num} className="space-y-1">
                            <div className="flex justify-between text-xs font-bold font-sans">
                              <span className="text-slate-700 font-sans">№{num}. {examTaskNames[Number(num)]}</span>
                              <span className="text-rose-500 font-extrabold">{Math.round(stats.errorRate * 100)}% ошибок</span>
                            </div>
                            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                              <div className="h-full bg-rose-500 rounded-full" style={{ width: `${Math.round(stats.errorRate * 100)}%` }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 font-sans">Топ по частоте ошибок среди решённых номеров.</p>
                  </div>
                </div>

                {/* Темы, которые изучал */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left space-y-3">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">Темы, которые ты изучал</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Собирается автоматически по решённым задачам</p>
                  </div>
                  {topicsStudied.length === 0 ? (
                    <p className="text-xs text-slate-400">Пока не решено ни одной задачи с привязкой к теме.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {topicsStudied.map((t) => (
                        <span key={t} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold rounded-full">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Решено по номерам */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left space-y-3">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">Решено по номерам</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Клик по номеру откроет его в каталоге задач</p>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5">
                    {Array.from({ length: user.level === 'profile' ? 19 : 5 }, (_, i) => i + 1).map((num) => {
                      const solved = perNumber[num]?.solved || 0;
                      return (
                        <button
                          key={num}
                          onClick={() => openNumberInCatalog(num)}
                          title={examTaskNames[num]}
                          className={`p-2 rounded-xl border text-center transition-colors ${
                            solved > 0
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:border-emerald-300'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-500'
                          }`}
                        >
                          <div className="text-xs font-black">№{num}</div>
                          <div className="text-[9px]">{solved}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
  );
};
