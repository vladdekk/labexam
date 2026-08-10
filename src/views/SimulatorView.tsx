import React from 'react';
import { AlertCircle, Award, AwardIcon, Bookmark, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, HelpCircle, Sparkles, UploadCloud, XCircle } from 'lucide-react';
import { MathText } from '../components/MathText';
import { TaskDiagram } from '../components/TaskDiagram';
import { useApp } from '../state/AppContext';

export const SimulatorView: React.FC = () => {
  const {
    user,
    bookmarkedTasks,
    setCurrentView,
    simulatorMode,
    examTasks,
    activeExamIdx,
    setActiveExamIdx,
    examUserAnswers,
    setExamUserAnswers,
    checkedAnswers,
    part2Solutions,
    setPart2Solutions,
    part2Uploads,
    part2SelfGrades,
    examTimer,
    showExamExitWarning,
    setShowExamExitWarning,
    showExamFinishSummary,
    tempSummaryStats,
    selectedTaskCriteriaOpen,
    setSelectedTaskCriteriaOpen,
    formatTime,
    toggleBookmark,
    initiateSimulator,
    submitAnswer,
    handleSelfGradePart2,
    simulateFileUpload,
    finishExam,
    handleExitSimulator,
    resetSimulator,
  } = useApp();

  return (
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 text-left flex flex-col gap-6 relative" id="simulator-view">
          
          {/* Quick confirmation modal asking to leave */}
          {showExamExitWarning && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-100 text-left space-y-4">
                <AlertCircle className="h-10 w-10 text-rose-500" />
                <h3 className="text-lg font-extrabold text-slate-900">Завершить экзамен?</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Ваш прогресс ответов в этом варианте будет утерян. Вы уверены, что хотите выйти из симулятора до отправки на проверку?
                </p>
                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={resetSimulator}
                    className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-center text-xs"
                    id="btn-warn-exit"
                  >
                    Да, выйти
                  </button>
                  <button 
                    onClick={() => setShowExamExitWarning(false)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-850 font-bold rounded-xl text-center text-xs"
                    id="btn-warn-continue"
                  >
                    Продолжить решение
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Simulator Info Setup Screen if no questions calculated yet */}
          {examTasks.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm text-center max-w-xl mx-auto space-y-6">
              <AwardIcon className="h-14 w-14 text-indigo-600 mx-auto" />
              <h2 className="text-2xl font-black text-slate-900">Выход в режим тренировок</h2>
              <p className="text-xs text-slate-500">
                Загрузка банка вопросов ЕГЭ... Если этого не произошло автоматически, пожалуйста выберите нужную тему в Каталоге задач или Личном кабинете.
              </p>
              <button 
                onClick={() => setCurrentView('dashboard')}
                className="px-6 py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                Вернуться на панель
              </button>
            </div>
          )}

          {/* Active Workstation view */}
          {examTasks.length > 0 && !showExamFinishSummary && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* TOP ACTION BAR OVER MULTIPLE COLUMNS */}
              <div className="lg:col-span-12 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleExitSimulator}
                    className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition flex items-center gap-1"
                    id="btn-exam-back"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Выйти</span>
                  </button>
                  <span className="hidden sm:block text-slate-200">|</span>
                  <div className="text-left">
                    <span className="text-[10px] uppercase font-extrabold text-indigo-600">
                      {simulatorMode === 'exam' ? 'Полноценный экзаменационный пробник' : 'Тренировочный режим'}
                    </span>
                    <h3 className="font-black text-slate-900 text-sm leading-none mt-0.5">
                      {user.level === 'profile' ? 'ЕГЭ Математика (Профиль)' : 'ЕГЭ Математика (База)'}
                    </h3>
                  </div>
                </div>

                {/* COUNTDOWN TIMER BLOCKED FOR EXAM TRIAL */}
                <div className="flex items-center gap-4">
                  {simulatorMode === 'exam' ? (
                    <div className="flex items-center gap-2 px-4 py-2 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 animate-pulse">
                      <Clock className="h-4 w-4" />
                      <span className="font-mono font-black text-sm">{formatTime(examTimer)}</span>
                    </div>
                  ) : (
                    <div className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-lg border border-emerald-100">
                      Без лимита времени
                    </div>
                  )}

                  <button 
                    onClick={finishExam}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md tracking-wide uppercase transition hover:scale-105"
                    id="btn-exam-finish"
                  >
                    Завершить досрочно
                  </button>
                </div>
              </div>

              {/* LEFT-HAND ACTIVE TASK PANEL */}
              <div className="lg:col-span-8 space-y-6">
                
                {/* Visual Task Body Container */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm block relative">
                  
                  {/* Task Header Indicators */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 bg-slate-900 text-white text-xs font-extrabold rounded-lg">
                        Задача {activeExamIdx + 1} из {examTasks.length}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-500 font-semibold text-xs">
                        Оригинал №{examTasks[activeExamIdx].number} ФИПИ
                      </span>
                      <span className="text-slate-300">|</span>
                      <code className="text-xs bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded font-mono font-extrabold">
                        ID: {examTasks[activeExamIdx].id.replace(/-/g, '')}
                      </code>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button 
                        onClick={() => toggleBookmark(examTasks[activeExamIdx].id)}
                        className={`p-2 rounded-xl border flex items-center justify-center transition ${
                          bookmarkedTasks.includes(examTasks[activeExamIdx].id) 
                            ? 'border-amber-300 bg-amber-50 text-amber-600' 
                            : 'border-slate-250 text-slate-400 hover:bg-slate-50'
                        }`}
                        title="Добавить в закладки"
                        id="btn-simulator-bookmark"
                      >
                        <Bookmark className="h-4 w-4 fill-current" />
                      </button>

                      <span className="text-xs font-bold text-slate-400 uppercase">
                        Сложность: <span className="text-slate-800">{examTasks[activeExamIdx].difficulty === 'easy' ? 'Легкая' : examTasks[activeExamIdx].difficulty === 'medium' ? 'Средняя' : 'Профессиональная'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Task Heading */}
                  <div className="mt-6">
                    <h2 className="text-xl font-extrabold text-slate-900 leading-snug">
                      {examTasks[activeExamIdx].title}
                    </h2>
                    <p className="text-xs text-indigo-600 font-bold uppercase tracking-wider mt-1">Тайтл темы: {examTasks[activeExamIdx].topic}</p>
                  </div>

                  {/* Geometric Diagrams Container */}
                  <TaskDiagram 
                    taskId={examTasks[activeExamIdx].id} 
                    taskNumber={examTasks[activeExamIdx].number} 
                    questionText={examTasks[activeExamIdx].question} 
                    imageUrl={examTasks[activeExamIdx].imageUrl}
                    geogebraUrl={examTasks[activeExamIdx].geogebraUrl}
                  />

                  {/* Scientific/Math LaTeX Problem Representation Area */}
                  <MathText
  text={examTasks[activeExamIdx].question}
  className="my-6 p-6 rounded-2xl bg-slate-50 text-slate-900 text-sm md:text-base leading-relaxed border border-slate-100"
/>

                  {/* Part 1 vs Part 2 Response Input block */}
                  {examTasks[activeExamIdx].section === 'part1' ? (
                    /* PART 1 AUTOMATED ANSWER */
                    <div className="space-y-4 pt-4 border-t border-slate-150">
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest text-left">Ваш ответ для первой части:</label>
                      
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input 
                          type="text"
                          value={examUserAnswers[examTasks[activeExamIdx].id] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExamUserAnswers(prev => ({ ...prev, [examTasks[activeExamIdx].id]: val }));
                          }}
                          placeholder="Числовое значение (например: 12 или -7 или 0.4)"
                          disabled={checkedAnswers[examTasks[activeExamIdx].id]?.checked}
                          className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-bold text-slate-900 shadow-sm disabled:bg-slate-50"
                          id="simulator-ans-input"
                        />
                        
                        {!checkedAnswers[examTasks[activeExamIdx].id]?.checked ? (
                          <button 
                            onClick={() => submitAnswer(examTasks[activeExamIdx].id, examUserAnswers[examTasks[activeExamIdx].id] || '')}
                            className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm rounded-xl transition duration-150"
                            id="btn-sim-check-one"
                          >
                            Проверить ответ
                          </button>
                        ) : (
                          <div className="px-4 py-2.5 bg-slate-100 text-slate-500 font-semibold text-xs rounded-xl flex items-center justify-center">
                            Введено и зафиксировано
                          </div>
                        )}
                      </div>

                      {/* Incorrect / Correct alerts */}
                      {checkedAnswers[examTasks[activeExamIdx].id]?.checked && (
                        <div className="animate-fade-in mt-4">
                          {checkedAnswers[examTasks[activeExamIdx].id].isCorrect ? (
                            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm flex items-start gap-2">
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                              <div>
                                <p className="font-extrabold text-emerald-950">Отличная работа! Ответ верный.</p>
                                <p className="text-emerald-700 mt-1">Вы заработали свой первичный балл за эту задачу.</p>
                              </div>
                            </div>
                          ) : (
                            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm flex items-start gap-2">
                              <XCircle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                              <div>
                                <p className="font-extrabold text-rose-950">Ответ неверный.</p>
                                <p className="text-rose-700/90 mt-1">Не расстраивайтесь! Ошибки — идеальный плацдарм для обучения. Пошаговое решение разобрано ниже.</p>
                              </div>
                            </div>
                          )}

                          {/* Beautiful step by step solution */}
                          <div className="mt-4 p-5 bg-indigo-50/40 border border-indigo-100 rounded-2xl">
                            <h4 className="text-sm font-extrabold text-indigo-900 mb-2 flex items-center gap-1">
                              <Sparkles className="h-4 w-4" />
                              Официальное решение LabExam:
                            </h4>
                            <MathText
                              as="p"
                              text={examTasks[activeExamIdx].explanation}
                              className="text-xs text-slate-700 leading-relaxed font-sans"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* PART 2 MANUAL GRADING EXPERT ARENA */
                    <div className="space-y-4 pt-4 border-t border-slate-150">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest text-left">Ввод рукописного решения (Черновик задачи части 2):</label>
                          <span className="px-2.5 py-0.5 bg-rose-50 border border-rose-100 text-rose-700 text-[10px] font-extrabold rounded-full uppercase">
                            Проверка по критериям ФИПИ
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">Опишите математическую логику решения текстом или загрузите фото тетрадного разворота:</p>
                      </div>

                      <div className="space-y-3">
                        <textarea 
                          value={part2Solutions[examTasks[activeExamIdx].id] || ''}
                          onChange={(e) => setPart2Solutions(prev => ({ ...prev, [examTasks[activeExamIdx].id]: e.target.value }))}
                          placeholder="Пример: ОДЗ: x > 2/3. Раскроем логарифм по методу рационализации..."
                          className="w-full h-32 px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono shadow-sm"
                          id="simulator-part2-textarea"
                        />

                        {/* File Upload zone */}
                        <div 
                          onClick={() => simulateFileUpload(examTasks[activeExamIdx].id)}
                          className="border-2 border-dashed border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/10 p-5 rounded-xl cursor-pointer text-center duration-150 relative"
                          id="simulator-dragdrop-box"
                        >
                          {part2Uploads[examTasks[activeExamIdx].id] ? (
                            <div className="flex items-center justify-center gap-2 text-emerald-600 text-xs font-bold animate-pulse">
                              <Check className="h-4 w-4" />
                              <span>Файл присоединен: {part2Uploads[examTasks[activeExamIdx].id]}</span>
                            </div>
                          ) : (
                            <div className="space-y-1 text-slate-500">
                              <UploadCloud className="h-8 w-8 text-indigo-600 mx-auto" />
                              <p className="text-xs font-bold">Нажмите или перетащите черновик</p>
                              <p className="text-[10px] text-slate-400">Поддерживаются форматы JPG, PNG, PDF до 10 МБ</p>
                            </div>
                          )}
                        </div>

                        {/* Expand Criteria button */}
                        <div className="pt-2">
                          <button 
                            type="button"
                            onClick={() => setSelectedTaskCriteriaOpen(!selectedTaskCriteriaOpen)}
                            className="w-full flex items-center justify-between p-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition duration-150"
                            id="btn-toggle-criteria"
                          >
                            <span>{selectedTaskCriteriaOpen ? 'Скрыть критерии ФИПИ и решение' : 'Провести самопроверку (посмотреть правильное решение)'}</span>
                            <ChevronRight className={`h-4 w-4 transform transition-transform duration-200 ${selectedTaskCriteriaOpen ? 'rotate-90' : ''}`} />
                          </button>
                        </div>

                        {/* Expanded criteria section */}
                        {selectedTaskCriteriaOpen && (
                          <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-150 text-xs space-y-4 animate-fade-in">
                            <div className="space-y-1">
                              <h4 className="font-extrabold text-[#111827] text-md">Идеальное математическое решение (Образец):</h4>
                              <MathText
                                as="p"
                                text={examTasks[activeExamIdx].explanation}
                                className="text-slate-700 font-mono leading-relaxed py-2 bg-white p-3 rounded-lg border border-slate-100"
                              />
                            </div>

                            <div className="h-[1px] bg-slate-200/50 my-2"></div>

                            <div className="space-y-1.5">
                              <h4 className="font-extrabold text-[#991b1b] text-sm tracking-tight">Официальные критерии ФИПИ к этой задаче:</h4>
                              {examTasks[activeExamIdx].criteria ? (
                                <p className="text-[#991b1b]/90 leading-relaxed font-sans text-[11.5px] whitespace-pre-wrap py-1">
                                  {examTasks[activeExamIdx].criteria}
                                </p>
                              ) : (
                                <p className="text-[#991b1b]/90 leading-relaxed font-sans text-xs">
                                  <strong>{examTasks[activeExamIdx].points} балла (макс.):</strong> Обоснованно получен верный ответ, полностью раскрыто решение.<br />
                                  <strong>1 балл:</strong> Ход решения верный, но допущена единственная арифметическая или логическая неточность.<br />
                                  <strong>0 баллов:</strong> Решение не соответствует базовым требованиям задачи.
                                </p>
                              )}
                            </div>

                            <div className="bg-white p-4 rounded-xl border border-indigo-100 space-y-3">
                              <p className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wider">Присвойте себе балл за это задание на основе образца:</p>
                              
                              <div className="flex flex-wrap gap-2">
                                {Array.from({ length: (examTasks[activeExamIdx].points || 2) + 1 }, (_, index) => index).map(score => (
                                  <button 
                                    key={score}
                                    type="button"
                                    onClick={() => handleSelfGradePart2(examTasks[activeExamIdx].id, score)}
                                    className={`flex-1 min-w-[50px] py-2 px-2 text-xs font-black rounded-lg border transition duration-150 cursor-pointer ${
                                      part2SelfGrades[examTasks[activeExamIdx].id] === score 
                                        ? 'bg-[#4f46e5] border-[#4f46e5] text-white shadow' 
                                        : 'border-slate-250 text-slate-700 hover:bg-slate-50'
                                    }`}
                                    id={`btn-selfgrade-${score}`}
                                  >
                                    {score}б {score === 0 ? '(0 б.)' : score === examTasks[activeExamIdx].points ? '(Максимум)' : ''}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Foot Navigation (Back and Forward) */}
                  <div className="flex items-center justify-between mt-8 pt-4 border-t border-slate-100">
                    <button 
                      onClick={() => {
                        if (activeExamIdx > 0) {
                          setActiveExamIdx(activeExamIdx - 1);
                          setSelectedTaskCriteriaOpen(false);
                        }
                      }}
                      disabled={activeExamIdx === 0}
                      className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:bg-slate-50 border border-slate-200/50 disabled:opacity-40"
                      id="btn-sim-prev"
                    >
                      Предыдущий вопрос
                    </button>

                    <button 
                      onClick={() => {
                        if (activeExamIdx < examTasks.length - 1) {
                          setActiveExamIdx(activeExamIdx + 1);
                          setSelectedTaskCriteriaOpen(false);
                        }
                      }}
                      disabled={activeExamIdx === examTasks.length - 1}
                      className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40"
                      id="btn-sim-next"
                    >
                      Следующий вопросв
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT-HAND FLOATING GRID NAVIGATOR */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-center">
                  <h3 className="font-extrabold text-slate-900 text-sm mb-1.5">Карта ответов варианта</h3>
                  <p className="text-[10px] text-slate-400 mb-4 uppercase font-bold tracking-widest">Перейти по номерам вопросов</p>

                  <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-4 gap-2.5">
                    {examTasks.map((task, index) => {
                      const isChecked = checkedAnswers[task.id]?.checked;
                      const isCorrect = checkedAnswers[task.id]?.isCorrect;
                      const isPart2Val = task.section === 'part2';
                      const part2Graded = part2SelfGrades[task.id] !== undefined;

                      return (
                        <button 
                          key={task.id}
                          onClick={() => {
                            setActiveExamIdx(index);
                            setSelectedTaskCriteriaOpen(false);
                          }}
                          className={`w-full py-2.5 font-bold text-xs rounded-xl flex flex-col items-center justify-center border transition-all ${
                            activeExamIdx === index
                              ? 'border-indigo-600 ring-2 ring-indigo-500/20 text-indigo-700 font-black'
                              : ''
                          } ${
                            isPart2Val 
                              ? (part2Graded ? 'bg-[#fef3c7] border-amber-300 text-amber-800' : 'border-slate-200 text-slate-600 bg-amber-50/20')
                              : (isChecked 
                                  ? (isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-rose-500 border-rose-500 text-white')
                                  : 'border-slate-205 text-slate-600 bg-slate-50/50')
                          }`}
                          id={`exam-map-btn-${index}`}
                        >
                          <span className="text-[11px] font-extrabold">№{task.number}</span>
                          <span className="text-[8px] opacity-80 mt-0.5">
                            {isPart2Val ? 'Ч2' : (isChecked ? (isCorrect ? 'Верно' : 'Неверно') : 'Ожидает')}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Icon legends indicators */}
                  <div className="mt-6 pt-4 border-t border-slate-100 text-[10px] space-y-2 text-left font-medium text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block"></span>
                      <span>Зелёный: Верный ответ (Часть 1 отсканирована)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-500 inline-block"></span>
                      <span>Красный: Требует внимания / Ошибка</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-amber-200 inline-block"></span>
                      <span>Жёлтый: Оценено учеником (Часть 2)</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 bg-gradient-to-tr from-slate-900 to-indigo-950 text-white rounded-2xl text-left border border-slate-800">
                  <h4 className="font-bold text-sm mb-1 text-slate-50 flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4 text-indigo-400" />
                    Совет к экзамену:
                  </h4>
                  <p className="text-[11px] text-slate-350 leading-relaxed font-normal">
                    Не застревайте на одной трудной задаче дольше 10 минут. Решите сначала всю тестовую часть (1-12), запишите ответы в бланк, и только потом переходите к подробным выкладкам части 2!
                  </p>
                </div>
              </div>
            </div>
          )}


          {/* VIEW 5b: COMPLETED EXAM REPORT SUMMARY */}
          {showExamFinishSummary && tempSummaryStats && (
            <div className="max-w-xl mx-auto w-full bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-xl text-center space-y-6 animate-fade-in" id="exam-report-box">
              <div className="h-16 w-16 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center mx-auto">
                <Award className="h-8 w-8 text-indigo-600" />
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-600">Экзамен завершен успешно!</span>
                <h2 className="text-2xl font-black text-slate-900 mt-1">Твои результаты на LabExam</h2>
                <p className="text-xs text-slate-500 mt-1">Официальный отчет о проделанной учеником работе</p>
              </div>

              {/* Score visualizer ring */}
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 grid grid-cols-2 gap-4 divide-x divide-slate-150">
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Прогнозируемый балл ЕГЭ</p>
                  <p className="text-4xl font-extrabold text-[#4f46e5]">{tempSummaryStats.score}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">из {user.level === 'profile' ? '100 возможных' : '5 баллов (оценка)'}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Решено заданий варианта</p>
                  <p className="text-4xl font-extrabold text-emerald-600">{tempSummaryStats.correctCount}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">из {examTasks.length} предложенных в тесте</p>
                </div>
              </div>

              <div className="text-left space-y-3">
                <p className="font-extrabold text-[11px] text-slate-400 uppercase tracking-widest">Аналитика по ошибкам этого пробника:</p>
                
                <div className="space-y-2">
                  {examTasks.map((task, index) => {
                    const isPart2Val = task.section === 'part2';
                    const isCorrect = checkedAnswers[task.id]?.isCorrect;
                    const selfGrade = part2SelfGrades[task.id] || 0;
                    const passed = isPart2Val ? selfGrade > 0 : isCorrect;

                    return (
                      <div key={task.id} className="flex items-center justify-between text-xs py-1 px-1.5 border-b border-slate-50">
                        <span className="text-slate-600 font-medium">№{task.number}. {task.title}</span>
                        {passed ? (
                          <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                            {isPart2Val ? `${selfGrade} из ${task.points}б` : 'Верно'}
                          </span>
                        ) : (
                          <span className="text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded flex items-center gap-1">
                            {isPart2Val ? `0 из ${task.points}б` : 'Неверно'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 flex gap-3">
                <button 
                  onClick={resetSimulator}
                  className="flex-1 py-3 bg-slate-900 border border-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl"
                  id="btn-report-dashboard"
                >
                  Вернуться в кабинет
                </button>
                <button 
                  onClick={() => initiateSimulator('exam')}
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl"
                  id="btn-report-retry"
                >
                  Новый пробник
                </button>
              </div>
            </div>
          )}

        </main>
  );
};
