/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BookOpen } from 'lucide-react';
import { TaskBankEditor } from './components/TaskBankEditor';
import { MaterialsPanel } from './components/MaterialsPanel';
import { StudentMaterialsPanel } from './components/StudentMaterialsPanel';
import { StudentUploadsPanel } from './components/StudentUploadsPanel';
import { AppStateProvider, useApp } from './state/AppContext';
import { Header } from './views/Header';
import { LandingView } from './views/LandingView';
import { AuthModal } from './views/AuthModal';
import { DashboardView } from './views/DashboardView';
import { CatalogView } from './views/CatalogView';
import { SimulatorView } from './views/SimulatorView';
import { StudentAssignmentsView } from './views/StudentAssignmentsView';
import { TeacherJournalView } from './views/TeacherJournalView';

export default function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}

function AppShell() {
  const {
    isTeacher, user, currentView, setCurrentView,
    showAuthModal, setShowAuthModal, setAuthTab,
    notification, triggerNotification, initiateSimulator,
  } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col selection:bg-indigo-100 selection:text-indigo-900 transition-colors duration-300">
      
      {/* --- NOTIFICATION FLOATER --- */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-slate-800 animate-slide-up">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
          <p className="text-sm font-medium">{notification}</p>
        </div>
      )}

      <Header />



      {/* --- VIEW 1: LANDING/MARKETING PAGE --- */}
      {currentView === 'landing' && <LandingView />}



      {showAuthModal && <AuthModal />}


      {currentView === 'taskEditor' && <TaskBankEditor />}
      {currentView === 'materials' && (isTeacher ? <MaterialsPanel /> : <StudentMaterialsPanel />)}
      {currentView === 'uploads' && !isTeacher && <StudentUploadsPanel />}
      {currentView === 'assignments' && !isTeacher && <StudentAssignmentsView />}
      {currentView === 'journal' && isTeacher && <TeacherJournalView />}

      {currentView === 'dashboard' && <DashboardView />}


      {currentView === 'catalog' && <CatalogView />}


      {currentView === 'simulator' && <SimulatorView />}


      {/* --- FOOTER STANDARD --- */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 py-12 px-4 mt-auto">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 text-left">
          
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 text-white p-2 rounded-lg">
                <BookOpen className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-black text-white leading-none tracking-tight">LabExam</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed font-normal">
              Интерактивная образовательная система нового поколения для эффективной, глубокой и спокойной подготовки к Единому Государственному Экзамену по математике.
            </p>
            <p className="text-[10px] text-slate-500">© 2026 LabExam. All rights reserved.</p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-slate-200 text-xs font-bold uppercase tracking-widest pb-1 border-b border-slate-800">Платформа</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button onClick={() => setCurrentView('catalog')} className="hover:text-white transition duration-150">Каталог заданий 1–19</button>
              </li>
              <li>
                <button onClick={() => initiateSimulator('exam')} className="hover:text-white transition duration-150">Симулятор экзамена</button>
              </li>
              <li>
                <button onClick={() => { if (user.isLoggedIn) setCurrentView('dashboard'); else { setAuthTab('login'); setShowAuthModal(true); } }} className="hover:text-white transition duration-150">Личный кабинет ученика</button>
              </li>
              <li>
                <button onClick={() => triggerNotification("Сайт уже функционирует в режиме бета-теста!")} className="hover:text-white transition duration-150">Обновления и новости</button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-slate-200 text-xs font-bold uppercase tracking-widest pb-1 border-b border-slate-800">Помощь</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button onClick={() => triggerNotification("Связаться с нами: help@labexam.ru")} className="hover:text-white transition duration-150 text-left">Служба техподдержки</button>
              </li>
              <li>
                <button onClick={() => triggerNotification("Все материалы соответствуют спецификациям ФИПИ и регламентам Рособрнадзора на 2026 год")} className="hover:text-white transition duration-150 text-left">База критериев ФИПИ</button>
              </li>
              <li>
                <button onClick={() => triggerNotification("Оферта разработана для бета-тестирования в AI Studio")} className="hover:text-white transition duration-150 text-left">Политика приватности</button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-slate-200 text-xs font-bold uppercase tracking-widest pb-1 border-b border-slate-800">О проекте</h4>
            <p className="text-xs leading-relaxed text-slate-400">
              Разработано экспертами по математическому анализу, высшей геометрии и заслуженными членами предметных комиссий ЕГЭ.
            </p>
            <div className="pt-2">
              <span className="text-[10px] text-emerald-400 bg-emerald-950/45 px-2.5 py-1 rounded-full font-bold border border-emerald-900/40">
                ● Сервера активны в реальном времени
              </span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
