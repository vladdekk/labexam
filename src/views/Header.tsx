import React from 'react';
import { BookOpen, LogOut, Menu, Sliders, User, X } from 'lucide-react';
import { useApp } from '../state/AppContext';

export const Header: React.FC = () => {
  const {
    user,
    setUser,
    currentView,
    setCurrentView,
    setShowAuthModal,
    setAuthTab,
    simulatorMode,
    mobileMenuOpen,
    setMobileMenuOpen,
    triggerNotification,
    handleLogout,
    handleExitSimulator,
  } = useApp();

  return (
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div 
            onClick={() => { if (simulatorMode === null) { setCurrentView('landing'); } }} 
            className="flex items-center gap-2 cursor-pointer group"
            id="brand-logo"
          >
            <div className="bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white p-2 rounded-xl shadow-md group-hover:scale-105 transition-transform duration-200">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-1">
                Lab<span className="text-indigo-600 font-extrabold">Exam</span>
              </h1>
              <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-widest leading-none">Smart Education App</p>
            </div>
          </div>

          {/* Desktop Navigation Linkages */}
          <nav className="hidden md:flex items-center gap-1">
            <button 
              onClick={() => { if (simulatorMode) handleExitSimulator(); else setCurrentView('landing'); }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 ${currentView === 'landing' ? 'text-indigo-600 bg-indigo-50/50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
              id="nav-landing"
            >
              Главная
            </button>
            <button 
              onClick={() => { 
                if (simulatorMode) { handleExitSimulator(); return; }
                if (!user.isLoggedIn) { setAuthTab('login'); setShowAuthModal(true); return; }
                setCurrentView('dashboard'); 
              }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 ${currentView === 'dashboard' ? 'text-indigo-600 bg-indigo-50/50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
              id="nav-dashboard"
            >
              Личный кабинет
            </button>
            <button 
              onClick={() => { 
                if (simulatorMode) { handleExitSimulator(); return; }
                setCurrentView('catalog'); 
              }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 ${currentView === 'catalog' ? 'text-indigo-600 bg-indigo-50/50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
              id="nav-catalog"
            >
              Каталог задач
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {/* Quick Level Switch Badge */}
            {user.isLoggedIn && (
              <button 
                onClick={() => {
                  setUser(prev => ({ ...prev, level: prev.level === 'profile' ? 'base' : 'profile' }));
                  triggerNotification(`Вы переключились на ${user.level === 'profile' ? 'Базовый' : 'Профильный'} уровень`);
                }}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200/50 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100 transition-all duration-150"
                title="Нажмите, чтобы переключить уровень ЕГЭ"
                id="btn-level-switch"
              >
                <Sliders className="h-3 w-3" />
                <span>ЕГЭ: {user.level === 'profile' ? 'Профиль (0-100)' : 'База (Оценка 2-5)'}</span>
              </button>
            )}

            {user.isLoggedIn ? (
              <div className="flex items-center gap-2">
                <div 
                  onClick={() => { if (!simulatorMode) setCurrentView('dashboard'); }}
                  className="bg-indigo-50 border border-indigo-100/50 text-indigo-700 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-sm hover:bg-indigo-100 flex items-center gap-2"
                  id="user-badge"
                >
                  <User className="h-4 w-4 text-indigo-500" />
                  <span>{user.name}</span>
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 transition-all duration-150"
                  title="Выйти"
                  id="btn-logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => { setAuthTab('login'); setShowAuthModal(true); }}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
                  id="btn-login-open"
                >
                  Войти
                </button>
                <button 
                  onClick={() => { setAuthTab('register'); setShowAuthModal(true); }}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-all"
                  id="btn-register-open"
                >
                  Регистрация
                </button>
              </div>
            )}

            {/* Mobile Hamburger Menu Icon */}
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 hover:bg-slate-100 rounded-xl transition-all"
              id="btn-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2 bg-white pb-3 animate-slide-down">
            <button 
              onClick={() => { setMobileMenuOpen(false); setCurrentView('landing'); }}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium ${currentView === 'landing' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
              id="mobile-nav-landing"
            >
              Главная страница
            </button>
            <button 
              onClick={() => { 
                setMobileMenuOpen(false); 
                if (!user.isLoggedIn) { setAuthTab('login'); setShowAuthModal(true); return; }
                setCurrentView('dashboard'); 
              }}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium ${currentView === 'dashboard' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
              id="mobile-nav-dashboard"
            >
              Личный кабинет
            </button>
            <button 
              onClick={() => { 
                setMobileMenuOpen(false); 
                setCurrentView('catalog'); 
              }}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium ${currentView === 'catalog' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
              id="mobile-nav-catalog"
            >
              Каталог задач
            </button>

            <div className="px-4 pt-1">
              <button 
                onClick={() => {
                  setUser(prev => ({ ...prev, level: prev.level === 'profile' ? 'base' : 'profile' }));
                  setMobileMenuOpen(false);
                  triggerNotification(`Вы переключились на ${user.level === 'profile' ? 'Базовый' : 'Профильный'} уровень`);
                }}
                className="w-full flex items-center justify-between px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50"
                id="mobile-level-switch"
              >
                <span>Уровень подготовки:</span>
                <span className="text-indigo-600">{user.level === 'profile' ? 'Профиль (100б)' : 'База (Оценка)'}</span>
              </button>
            </div>
          </div>
        )}
      </header>
  );
};
