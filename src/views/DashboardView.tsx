import React from 'react';
import { Award, BookOpen, ClipboardList, FileText, Flame, GraduationCap, RotateCcw, Sliders, UploadCloud } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { StudentDashboard } from './StudentDashboard';
import { TeacherDashboard } from './TeacherDashboard';

export const DashboardView: React.FC = () => {
  const {
    isTeacher,
    setIsTeacher,
    currentStudentId,
    user,
    setUser,
    setCurrentView,
    triggerNotification,
    initiateSimulator,
  } = useApp();

  return (
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 text-left grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT SIDEBAR: Controls & Workspace Selector */}
          <section className="lg:col-span-3 space-y-4">
            
            {/* Elegant Mode Switcher */}
            {isTeacher && !currentStudentId && (
              <div className="bg-indigo-50/50 border border-indigo-150 p-2.5 rounded-2xl flex flex-col gap-1.5 shadow-sm">
                <label className="text-[10px] font-black uppercase tracking-wider text-indigo-500 px-1">Режим учетной записи</label>
                <div className="grid grid-cols-2 gap-1.5 mt-0.5">
                  <button
                    onClick={() => { setIsTeacher(false); }}
                    className={`py-2 px-1 text-[11px] font-black rounded-lg transition-all duration-150 ${!isTeacher ? 'bg-indigo-600 text-white shadow-md scale-102 font-extrabold' : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'}`}
                  >
                    Ученик
                  </button>
                  <button
                    onClick={() => { setIsTeacher(true); }}
                    className={`py-2 px-1 text-[11px] font-black rounded-lg transition-all duration-150 ${isTeacher ? 'bg-indigo-600 text-white shadow-md scale-102 font-extrabold' : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'}`}
                  >
                    Учитель
                  </button>
                </div>
              </div>
            )}

            {/* Profile Status Wrapper */}
            <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-sm divide-y divide-slate-100">
              <div className="pb-3 text-left">
                <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">{isTeacher ? "Преподаватель" : "Личный кабинет ученика"}</p>
                <h3 className="font-extrabold text-slate-900 text-lg mt-0.5 leading-none">{isTeacher ? "Владислав" : user.name}</h3>
                <p className="text-[10.5px] text-slate-500 mt-2.5 flex items-center gap-1.5 font-sans">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  {isTeacher ? "LabExam: Админ-группа" : "Подготовка к ЕГЭ"}
                </p>
              </div>

              {/* Sidebar Action Buttons */}
              <div className="py-3 flex flex-col gap-1.5">
                <button 
                  onClick={() => setCurrentView('catalog')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                >
                  <BookOpen className="h-4 w-4 text-slate-400" />
                  <span>Каталог заданий</span>
                </button>
                <button
                  onClick={() => setCurrentView('materials')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                >
                  <FileText className="h-4 w-4 text-slate-400" />
                  <span>Материалы</span>
                </button>
                {isTeacher && (
                  <button
                    onClick={() => setCurrentView('journal')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                  >
                    <GraduationCap className="h-4 w-4 text-slate-400" />
                    <span>Журнал</span>
                  </button>
                )}
                {!isTeacher && (
                  <>
                    <button
                      onClick={() => setCurrentView('assignments')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                    >
                      <ClipboardList className="h-4 w-4 text-slate-400" />
                      <span>Домашние задания</span>
                    </button>
                    <button
                      onClick={() => setCurrentView('uploads')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                    >
                      <UploadCloud className="h-4 w-4 text-slate-400" />
                      <span>Мои файлы</span>
                    </button>
                    <button
                      onClick={() => initiateSimulator('practice')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                    >
                      <RotateCcw className="h-4 w-4 text-slate-400" />
                      <span>Случайный тренажер</span>
                    </button>
                    <button
                      onClick={() => initiateSimulator('exam')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-955 hover:bg-slate-50 rounded-lg transition-all"
                    >
                      <Award className="h-4 w-4 text-slate-400" />
                      <span>Имитация экзамена</span>
                    </button>
                  </>
                )}
              </div>

              {/* Sidebar Settings Indicator */}
              <div className="pt-3">
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1.5 font-sans font-sans">Сменить категорию</label>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs text-slate-650 flex items-center justify-between">
                  <div>
                    <p className="font-extrabold text-slate-950 uppercase">{user.level === 'profile' ? 'Профильный' : 'Базовый'}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{user.level === 'profile' ? '0-100 баллов ЕГЭ' : 'Оценка (2-5)'}</p>
                  </div>
                  <button 
                    onClick={() => {
                      setUser(prev => ({ ...prev, level: prev.level === 'profile' ? 'base' : 'profile' }));
                      triggerNotification(`Вы сменили уровень на ${user.level === 'profile' ? 'Базовый' : 'Профильный'}`);
                    }}
                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 border border-indigo-100 rounded-lg transition cursor-pointer"
                    title="Сменить уровень ЕГЭ"
                  >
                    <Sliders className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Daily Streak Fire Counter */}
            <div className="bg-gradient-to-tr from-amber-500 to-orange-400 text-white rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-amber-100 font-sans font-sans">Каждый день в деле</p>
                <h4 className="text-lg font-extrabold tracking-tight mt-0.5 font-sans font-sans">{user.streak} дней подряд</h4>
                <p className="text-[10px] text-orange-50 font-normal mt-0.5 font-sans font-sans">До экзамена осталось всего 34 дня</p>
              </div>
              <div className="bg-white/10 p-2 rounded-xl">
                <Flame className="h-8 w-8 text-white fill-current animate-pulse" />
              </div>
            </div>
          </section>

          {/* LK Dashboard Main Grid */}
          <section className="lg:col-span-9 space-y-8">
            {!isTeacher ? <StudentDashboard /> : <TeacherDashboard />}
          </section>
        </main>
  );
};
