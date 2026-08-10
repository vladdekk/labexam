import React from 'react';
import { BookOpen, Sparkles, UploadCloud } from 'lucide-react';
import { useApp } from '../state/AppContext';

export const LandingView: React.FC = () => {
  const {
    setCurrentView,
    setShowUploadPanel,
  } = useApp();

  return (
        <main className="flex-1 py-12 bg-slate-50 font-sans">
          <div className="max-w-5xl mx-auto px-4 space-y-8 animate-fade-in">
            
            {/* Header Greeting Section */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-left relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-br from-indigo-50 to-indigo-100/40 rounded-full blur-2xl -mr-12 -mt-12 pointer-events-none"></div>
              <div className="space-y-2 relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100/50">
                  <Sparkles className="h-3 w-3 animate-pulse" />
                  Учебное пространство
                </span>
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Добро пожаловать в LabExam!</h1>
                <p className="text-slate-550 text-slate-500 text-sm max-w-xl font-normal leading-relaxed">
                  Здесь расположены ваши индивидуальные учебные планы. Ниже находится список ваших активных математических курсов.
                </p>
              </div>
              
              <div className="flex gap-2 relative z-10 shrink-0">
                <button
                  onClick={() => setCurrentView('catalog')}
                  className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow duration-150 flex items-center gap-1.5"
                >
                  <BookOpen className="h-4 w-4" />
                  Открыть банк задач
                </button>
              </div>
            </div>

            {/* Courses List - Empty State card */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-12 text-center max-w-3xl mx-auto space-y-6">
              <div className="h-16 w-16 bg-slate-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto border border-indigo-50">
                <BookOpen className="h-8 w-8 text-indigo-500" />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-900 leading-normal">Мои учебные курсы</h2>
                <p className="text-slate-500 text-sm max-w-lg mx-auto leading-relaxed">
                  В данный момент у вас нет подключенных учебных курсов. Но это временно! Мы готовим для вас лучшие интерактивные лекции и видеоразборы ЕГЭ.
                </p>
              </div>

              {/* Informative Grid showing what will appear */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl mx-auto pt-4 text-left">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">Тематические лекции</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                    Конспекты, вебинары и формулы для быстрого решения по планиметрии, векторам и методам рационализации в логарифмах.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">Домашние задания</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                    Пошаговые домашние подборки упражнений для отработки тем с автоматической проверкой баллов и критериями ФИПИ.
                  </p>
                </div>
              </div>

              <div className="h-[1px] bg-slate-100 max-w-xs mx-auto my-4"></div>

              <div className="space-y-4 max-w-md mx-auto pt-2">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Пока курсы находятся на этапе программирования, вы можете самостоятельно наполнить каталог задачами из банка ФИПИ и прошлых экзаменов!
                </p>
                
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    onClick={() => {
                      setCurrentView('catalog');
                      setShowUploadPanel(true);
                    }}
                    className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 duration-150 shadow"
                  >
                    <UploadCloud className="h-4 w-4" />
                    Загрузить новые задачи
                  </button>
                  <button
                    onClick={() => setCurrentView('catalog')}
                    className="px-6 py-3 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold rounded-xl duration-150"
                  >
                    Просмотреть банк задач
                  </button>
                </div>
              </div>

            </div>

          </div>
        </main>
  );
};
