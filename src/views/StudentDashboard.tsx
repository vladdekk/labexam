import React from 'react';
import { Bookmark, CheckIcon, ChevronRight, Clock, FileText, TrendingUp } from 'lucide-react';
import { useApp } from '../state/AppContext';

export const StudentDashboard: React.FC = () => {
  const {
    tasksList,
    assignments,
    currentStudentId,
    setActiveAssignmentId,
    user,
    trialHistory,
    bookmarkedTasks,
    setCurrentView,
    setExamTasks,
    setShowExamFinishSummary,
    setTempSummaryStats,
    initiateAssignmentSimulator,
    triggerNotification,
    generateCustomVariant,
    correctUniqueSolvedCount,
    totalLevelTasksCount,
    completionPercentage,
    predictedScoreDisplay,
  } = useApp();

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
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Прогнозируемый балл</p>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-3xl font-extrabold text-slate-905 tracking-tight font-sans">{predictedScoreDisplay}</span>
                        <span className="text-xs text-slate-400 font-medium font-sans">/{user.level === 'profile' ? '100б' : '5'}</span>
                      </div>
                      <p className="text-[10px] text-indigo-650 font-semibold mt-1.5 flex items-center gap-0.5">
                        <TrendingUp className="h-3 w-3" />
                        {user.level === 'profile' ? '+17 баллов с начала учебы' : '+1.2 к среднему'}
                      </p>
                    </div>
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
                          strokeDashoffset={150 - (150 * (user.level === 'profile' ? (predictedScoreDisplay as number) : (predictedScoreDisplay as number) * 20)) / 100}
                        />
                      </svg>
                      <span className="text-[10px] font-black text-indigo-600">%</span>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Выполнено задач</p>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl font-extrabold text-slate-905 tracking-tight font-sans">{correctUniqueSolvedCount}</span>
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

                {/* PERSONAL DYNAMIC ASSIGNMENT FEED FOR STUDENT */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 text-left">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-extrabold text-slate-950 text-base flex items-center gap-2 font-sans">
                        <FileText className="h-5 w-5 text-indigo-500" />
                        Работы, выданные преподавателем
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 font-sans">Домашние задания, контрольные материалы и тематические тренировки</p>
                    </div>
                    <span className="px-2.5 py-1 bg-slate-150 text-slate-800 font-bold text-xs rounded-lg border leading-none font-sans">
                      Куратор: Владислав
                    </span>
                  </div>

                  {/* Pending assignments */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider font-sans font-sans">Предстоит выполнить</h4>
                    {assignments.filter(a => a.studentId === currentStudentId && !a.completed).length === 0 ? (
                      <div className="p-8 text-center border border-dashed rounded-2xl bg-slate-50/50">
                        <p className="text-xs text-slate-500 font-semibold font-sans">Ура! На данный момент нет невыполненных домашних заданий.</p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5 font-sans">Вы можете потренироваться самостоятельно в каталоге или запустить случайную тренировку.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-sans">
                        {assignments.filter(a => a.studentId === currentStudentId && !a.completed).map(assign => (
                          <div key={assign.id} className="border border-slate-155 p-5 rounded-2xl bg-white hover:border-indigo-300 transition duration-150 shadow-sm flex flex-col justify-between space-y-4">
                            <div>
                              <div className="flex justify-between items-start gap-2 text-sans">
                                <span className={`px-2.5 py-0.5 font-extrabold text-[10px] rounded-full uppercase border ${
                                  assign.type === 'mock' ? 'bg-orange-50 text-orange-700 border-orange-100' : 
                                  assign.type === 'homework' ? 'bg-indigo-50 text-indigo-750 border-indigo-100' : 
                                  'bg-emerald-50 text-emerald-700 border-emerald-100'
                                }`}>
                                  {assign.type === 'mock' ? 'Пробный экзамен' : assign.type === 'homework' ? 'Домашка' : 'Тренировка'}
                                </span>
                                <span className="text-[10.5px] text-slate-400 flex items-center gap-1 font-sans font-mono">
                                  <Clock className="h-3.5 w-3.5 text-slate-450" />
                                  До: {assign.deadline ? new Date(assign.deadline).toLocaleDateString('ru-RU') : 'Свободный'}
                                </span>
                              </div>
                              <h4 className="font-extrabold text-slate-900 text-sm mt-3 leading-tight font-sans text-left">{assign.title}</h4>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed h-8">{assign.description || 'Инструкция отсутствует'}</p>
                            </div>
                            <div className="border-t border-slate-50 pt-3 flex items-center justify-between font-sans">
                              <span className="text-[11px] font-bold text-slate-500 uppercase">{assign.taskIds.length} заданий</span>
                              <button
                                onClick={() => {
                                  initiateAssignmentSimulator(assign);
                                  triggerNotification(`Вы начали выполнять работу: "${assign.title}"`);
                                }}
                                className="px-4 py-2 bg-indigo-650 hover:bg-indigo-550 text-white font-extrabold text-xs rounded-xl transition cursor-pointer font-sans font-sans"
                              >
                                Начать решение
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Completed assignments */}
                  <div className="space-y-3 pt-6 font-sans">
                    <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Выполненные работы</h4>
                    {assignments.filter(a => a.studentId === currentStudentId && a.completed).length === 0 ? (
                      <div className="p-8 text-center border rounded-2xl bg-slate-50/20">
                        <p className="text-xs text-slate-400 font-sans">Пока что нет выполненных работ на проверке у Владислава.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {assignments.filter(a => a.studentId === currentStudentId && a.completed).map(assign => {
                          const maxPts = assign.maxPoints || assign.taskIds.length;
                          const earnedPts = assign.pointsEarned || 0;
                          return (
                            <div key={assign.id} className="border border-slate-100 p-4 rounded-xl bg-slate-50/40 flex items-center justify-between flex-wrap gap-4 text-left font-sans">
                              <div className="text-left space-y-0.5">
                                <h5 className="font-bold text-slate-900 text-xs flex items-center gap-2 font-sans font-sans">
                                  <CheckIcon className="h-4 w-4 text-emerald-500 animate-pulse" />
                                  {assign.title}
                                </h5>
                                <p className="text-[10px] text-slate-400">Сдано: {new Date(assign.completedAt).toLocaleString()}</p>
                              </div>
                              <div className="flex items-center gap-4 font-sans">
                                <div className="text-right">
                                  <div className="text-xs font-black text-indigo-600">Оценка: {assign.score} {user.level === 'profile' ? 'б.' : 'из 5'}</div>
                                  <p className="text-[9.5px] text-slate-400 font-bold">Баллы: {earnedPts} из {maxPts}</p>
                                </div>
                                <button
                                  onClick={() => {
                                    setActiveAssignmentId(assign.id);
                                    const matched = tasksList.filter(t => assign.taskIds.includes(t.id));
                                    setExamTasks(matched);
                                    setTempSummaryStats({
                                      score: assign.score,
                                      correctCount: matched.length,
                                      incorrectCount: 0,
                                      totalPoints: earnedPts
                                    });
                                    setShowExamFinishSummary(true);
                                    setCurrentView('simulator');
                                  }}
                                  className="px-3 py-1.5 bg-slate-900 text-white font-extrabold text-[10px] rounded-lg hover:bg-slate-800 transition uppercase font-sans cursor-pointer"
                                >
                                  Разбор & Решения
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Thematic analysis and review charts */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-12 lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-base">Динамика тестового балла</h3>
                        <p className="text-xs text-slate-400 mt-0.5">Результаты последних испытаний</p>
                      </div>
                      <div className="text-[11px] text-slate-600 font-bold bg-slate-50 px-2.5 py-1 rounded-lg border font-sans">
                        Уровень: {user.level === 'profile' ? 'Профильный (100б)' : 'Базовый'}
                      </div>
                    </div>

                    <div className="relative h-48 w-full select-none" id="progress-chart-svg">
                      <svg className="w-full h-full" viewBox="0 0 500 200" preserveAspectRatio="none">
                        <line x1="0" y1="50" x2="500" y2="50" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="100" x2="500" y2="100" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="150" x2="500" y2="150" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                        <path 
                          d={`M 50,${200 - (180 * (trialHistory[0]?.score || 52)) / 100} 
                              L 175,${200 - (180 * (trialHistory[1]?.score || 61)) / 100} 
                              L 350,${200 - (180 * (trialHistory[2]?.score || 78)) / 100} 
                              Z`}
                          fill="none" 
                          stroke="#4f46e5" 
                          strokeWidth="3.5" 
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path 
                          d={`M 50,200 L 50,${200 - (180 * (trialHistory[0]?.score || 52)) / 100} L 175,${200 - (180 * (trialHistory[1]?.score || 61)) / 100} L 350,${200 - (180 * (trialHistory[2]?.score || 78)) / 100} L 350,200 Z`}
                          className="opacity-5 fill-indigo-600"
                        />
                        <circle cx="50" cy={200 - (180 * (trialHistory[0]?.score || 52)) / 100} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
                        <circle cx="175" cy={200 - (180 * (trialHistory[1]?.score || 61)) / 100} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
                        <circle cx="350" cy={200 - (180 * (trialHistory[2]?.score || 78)) / 100} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
                      </svg>
                    </div>
                  </div>

                  <div className="md:col-span-12 lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left flex flex-col justify-between font-sans">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">Аналитика по темам</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Частота ошибок по сферам</p>
                    </div>
                    <div className="space-y-4 py-4">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold font-sans">
                          <span className="text-slate-700 font-sans">Геометрия</span>
                          <span className="text-rose-500 font-extrabold">40% ошибок</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div className="h-full bg-rose-500 rounded-full" style={{ width: '40%' }}></div>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold font-sans">
                          <span className="text-slate-700">Параметры</span>
                          <span className="text-amber-500 font-extrabold">20% ошибок</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: '20%' }}></div>
                        </div>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 font-sans">Алгоритмы рекомендуют потренировать планиметрию.</p>
                  </div>
                </div>
              </>
  );
};
