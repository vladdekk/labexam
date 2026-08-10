import React from 'react';
import { X } from 'lucide-react';
import { StudentLogin } from '../components/StudentLogin';
import { useApp } from '../state/AppContext';

export const AuthModal: React.FC = () => {
  const {
    setShowAuthModal,
    authTab,
    setAuthTab,
    authRole,
    setAuthRole,
    authName,
    setAuthName,
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    authLevel,
    setAuthLevel,
    handleStudentLoginSuccess,
    handleAuthSubmit,
  } = useApp();

  return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in" id="auth-modal">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-100 overflow-hidden relative">
            <button 
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-50 transition-all"
              id="btn-close-auth"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Переключатель роли: учительские Вход/Регистрация или ученический логин/пароль */}
            <div className="flex gap-1.5 px-4 pt-4">
              <button
                onClick={() => setAuthRole('teacher')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authRole === 'teacher' ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                id="btn-auth-role-teacher"
              >
                Я преподаватель
              </button>
              <button
                onClick={() => setAuthRole('student')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authRole === 'student' ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                id="btn-auth-role-student"
              >
                Я ученик
              </button>
            </div>

            {authRole === 'student' ? (
              <div className="p-6 space-y-4 text-left">
                <div className="text-center pb-2">
                  <h3 className="font-black text-lg text-slate-900 tracking-tight">Вход в кабинет ученика</h3>
                  <p className="text-xs text-slate-500">Логин и пароль тебе выдал преподаватель</p>
                </div>
                <StudentLogin onSuccess={handleStudentLoginSuccess} />
              </div>
            ) : (
            <>
            {/* TAB SWITCHERS */}
            <div className="grid grid-cols-2 border-b border-slate-100 mt-3">
              <button
                onClick={() => setAuthTab('login')}
                className={`py-4 text-center text-sm font-bold transition-all duration-150 ${authTab === 'login' ? 'text-indigo-600 border-b-2 border-indigo-500' : 'text-slate-400 hover:text-slate-700 bg-slate-50/50'}`}
                id="tab-auth-login"
              >
                Вход в кабинет
              </button>
              <button
                onClick={() => setAuthTab('register')}
                className={`py-4 text-center text-sm font-bold transition-all duration-150 ${authTab === 'register' ? 'text-indigo-600 border-b-2 border-indigo-500' : 'text-slate-400 hover:text-slate-700 bg-slate-50/50'}`}
                id="tab-auth-register"
              >
                Регистрация аккаунта
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 text-left">
              <div className="text-center pb-2">
                <h3 className="font-black text-lg text-slate-900 tracking-tight">
                  {authTab === 'login' ? 'С возвращением в LabExam!' : 'Создать кабинет ученика'}
                </h3>
                <p className="text-xs text-slate-500">Учись интерактивно, контролируй свой прогресс к экзаменам</p>
              </div>

              {authTab === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Имя ученика</label>
                  <input 
                    type="text" 
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Александр" 
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                    required
                    id="input-auth-name"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Электронная почта (E-mail)</label>
                <input 
                  type="email" 
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="name@domain.ru" 
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                  required
                  id="input-auth-email"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Пароль</label>
                <input 
                  type="password" 
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••" 
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                  required
                  id="input-auth-password"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Уровень экзамена к подготовке</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    type="button"
                    onClick={() => setAuthLevel('profile')}
                    className={`p-3 rounded-xl border text-xs font-bold text-left transition-all ${authLevel === 'profile' ? 'border-indigo-500 bg-indigo-50/50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}
                    id="btn-select-profile"
                  >
                    <p className="font-extrabold uppercase text-[10px]">Профильный</p>
                    <p className="text-slate-500 text-[10px] font-normal mt-0.5">ВУЗы с математикой, 0-100 баллов</p>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setAuthLevel('base')}
                    className={`p-3 rounded-xl border text-xs font-bold text-left transition-all ${authLevel === 'base' ? 'border-indigo-500 bg-indigo-50/50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}
                    id="btn-select-base"
                  >
                    <p className="font-extrabold uppercase text-[10px]">Базовый</p>
                    <p className="text-slate-500 text-[10px] font-normal mt-0.5">Аттестат школы, оценки от 2 до 5</p>
                  </button>
                </div>
              </div>

              <button 
                type="submit" 
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl shadow-lg transition-all text-sm mt-2"
                id="btn-auth-submit"
              >
                {authTab === 'login' ? 'Войти в кабинет' : 'Зарегистрироваться'}
              </button>

              <div className="text-center pt-2">
                <p className="text-[10px] text-slate-400">Входя на сайт, вы соглашаетесь с условиями пользовательского соглашения LabExam</p>
              </div>
            </form>
            </>
            )}
          </div>
        </div>
  );
};
