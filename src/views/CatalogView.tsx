import React from 'react';
import { BookOpen, Bookmark, CheckIcon, ChevronRight, Sparkles, UploadCloud, XCircle } from 'lucide-react';
import { Task, taskSources } from '../tasksData';
import { TaskDiagram } from '../components/TaskDiagram';
import { examTaskNames } from '../constants/examMeta';
import { useApp } from '../state/AppContext';

export const CatalogView: React.FC = () => {
  const {
    tasksList,
    bankSize,
    user,
    setUser,
    solvedHistory,
    bookmarkedTasks,
    catalogLevel,
    setCatalogLevel,
    catalogSearch,
    setCatalogSearch,
    catalogDifficulty,
    setCatalogDifficulty,
    selectedTaskNumber,
    setSelectedTaskNumber,
    cellFilters,
    setCellFilters,
    showUploadPanel,
    setShowUploadPanel,
    rawJsonText,
    setRawJsonText,
    handleAddCustomTasks,
    handleClearCustomTasks,
    triggerNotification,
    toggleBookmark,
    initiateSimulator,
    generateMixedRandomSet,
    startCellPractice,
  } = useApp();

  return (
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 text-left space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Полный банк задач ЕГЭ 2026</h1>
              <p className="text-sm text-slate-500 mt-1">Официальные типы задач Базового и Профильного уровней для подготовки по шагам</p>
            </div>

            {/* Interactive Tab switch by levels within catalog */}
            <div className="bg-slate-100 p-1 rounded-xl flex border border-slate-200/50 self-start">
              <button 
                onClick={() => { setCatalogLevel('profile'); setCatalogSearch(''); }}
                className={`px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded-lg transition ${catalogLevel === 'profile' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                id="btn-catalog-level-profile"
              >
                Профильный ЕГЭ
              </button>
              <button 
                onClick={() => { setCatalogLevel('base'); setCatalogSearch(''); }}
                className={`px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded-lg transition ${catalogLevel === 'base' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                id="btn-catalog-level-base"
              >
                Базовый ЕГЭ
              </button>
            </div>
          </div>

          {/* Controls for tasks upload */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50/40 p-4 rounded-2xl border border-indigo-150">
            <div className="text-xs text-slate-600 font-sans">
              <span className="font-bold text-slate-900">Активный банк: </span>
              <span className="bg-indigo-100 text-indigo-800 font-extrabold px-2 py-0.5 rounded-full mr-3">
                Всего {tasksList.length} задач
              </span>
              {tasksList.length > bankSize && (
                <span className="bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full cursor-help" title="Включая добавленные вами задачи">
                  +{tasksList.length - bankSize} загружено
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowUploadPanel(!showUploadPanel)}
                className={`px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 duration-150 border cursor-pointer ${showUploadPanel ? 'bg-indigo-650 bg-indigo-600 border-indigo-600 text-white shadow' : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'}`}
                id="btn-toggle-upload"
              >
                <UploadCloud className="h-4 w-4" />
                {showUploadPanel ? 'Скрыть панель импорта' : 'Загрузить новые задачи'}
              </button>
              
              {tasksList.length > bankSize && (
                <button
                  onClick={handleClearCustomTasks}
                  className="px-3 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-100 font-bold text-xs rounded-xl transition cursor-pointer"
                  id="btn-reset-custom-tasks"
                >
                  Сбросить банк к дефолту
                </button>
              )}
            </div>
          </div>

          {/* Interactive Upload Panel UI */}
          {showUploadPanel && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 animate-slide-down text-left">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <UploadCloud className="h-5 w-5 text-indigo-500" />
                    Загрузка учебных материалов (Банк ФИПИ / Прошлые ЕГЭ)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Внесите новые задачи в интерактивную базу сайта. Они сразу же станут доступны в каталоге, симуляторе тренировок и экзаменационных вариантах.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Способ 1: Перетащите .json файл или выберите на диске
                    </label>
                    <div 
                      className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition duration-150"
                      onClick={() => document.getElementById('task-file-input')?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            try {
                              const parsed = JSON.parse(event.target?.result as string);
                              if (Array.isArray(parsed)) {
                                handleAddCustomTasks(parsed);
                                triggerNotification(`Успешно импортировано ${parsed.length} задач!`);
                                setShowUploadPanel(false);
                              } else {
                                triggerNotification("Ошибка: Файл должен содержать массив задач.");
                              }
                            } catch (err) {
                              triggerNotification("Ошибка чтения JSON-файла. Проверьте валидность структуры.");
                            }
                          };
                          reader.readAsText(file);
                        }
                      }}
                    >
                      <UploadCloud className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-700">Перетащите сюда JSON-файл с компьютера или кликните</p>
                      <p className="text-[11px] text-slate-400 mt-1">Поддерживаются файлы .json с задачами</p>
                      <input 
                        type="file" 
                        id="task-file-input" 
                        className="hidden" 
                        accept=".json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              try {
                                const parsed = JSON.parse(event.target?.result as string);
                                if (Array.isArray(parsed)) {
                                  handleAddCustomTasks(parsed);
                                  triggerNotification(`Успешно импортировано ${parsed.length} задач!`);
                                  setShowUploadPanel(false);
                                } else {
                                  triggerNotification("Ошибка: Файл должен содержать массив задач.");
                                }
                              } catch (err) {
                                triggerNotification("Ошибка чтения JSON-файла. Проверьте валидность структуры.");
                              }
                            };
                            reader.readAsText(file);
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Способ 2: Вставьте текстовый JSON-код напрямую
                    </label>
                    <textarea
                      value={rawJsonText}
                      onChange={(e) => setRawJsonText(e.target.value)}
                      placeholder='Панель поддерживает прямую замену или добавление. Вставьте сюда массив объектов в формате JSON...'
                      className="w-full h-40 px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 placeholder:text-slate-400 bg-slate-50/20"
                    />
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => {
                          try {
                            const parsed = JSON.parse(rawJsonText);
                            if (Array.isArray(parsed)) {
                              handleAddCustomTasks(parsed);
                              triggerNotification(`Добавлено ${parsed.length} элементов в активную базу!`);
                              setRawJsonText('');
                              setShowUploadPanel(false);
                            } else {
                              triggerNotification("Ошибка: JSON-текст должен представлять массив [ { ... } ]");
                            }
                          } catch (err) {
                            triggerNotification("Пожалуйста, убедитесь что вставили корректный формат JSON.");
                          }
                        }}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow cursor-pointer font-sans"
                      >
                        Запустить парсинг и импортировать
                      </button>
                      <button
                        onClick={() => {
                          setRawJsonText(`[
  {
    "id": "custom_task_" + Date.now(),
    "number": 6,
    "level": "profile",
    "section": "part1",
    "title": "Уравнения из базы ФИПИ",
    "topic": "Показательные уравнения",
    "points": 1,
    "question": "Найдите корень уравнения:\\n5^(x - 3) = 125",
    "correctAnswer": "6",
    "explanation": "Представим 125 как 5³. Получим: 5^(x - 3) = 5³. Приравниваем степени: x - 3 = 3, откуда x = 6.",
    "difficulty": "easy"
  }
]`);
                        }}
                        className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl cursor-pointer font-sans"
                        title="Скопировать один демонстрационный элемент для редактирования"
                      >
                        Показать шаблон JSON
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-slate-50 rounded-2xl p-5 border border-slate-100 text-xs text-slate-600 space-y-4 text-left">
                  <h4 className="font-extrabold text-slate-900 uppercase text-[10px] tracking-wider flex items-center gap-1.5 text-indigo-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    Готовые демо-пакеты для проверки:
                  </h4>
                  <p className="leading-relaxed">Если у вас прямо сейчас нет готовых файлов, вы можете протестировать функцию импорта, установив демонстрационные наборы задач из ФИПИ или прошлых экзаменов ЕГЭ одним кликом:</p>
                  
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <button
                      onClick={() => {
                        const confirmFipi: Task[] = [
                          {
                            "id": "11-002-01",
                            "number": 11,
                            "level": "profile",
                            "section": "part1",
                            "title": "Геометрическая задача из банка ФИПИ",
                            "topic": "Планиметрия (треугольники)",
                            "points": 1,
                            "question": "В треугольнике ABC угол C равен 90°, AC = 8, BC = 6. Найдите косинус угла A.",
                            "correctAnswer": "0.8",
                            "explanation": "По теореме Пифагора AB = √(AC² + BC²) = √(8² + 6²) = 10. Косинус cos A = AC / AB = 8/10 = 0.8.",
                            "difficulty": "medium"
                          },
                          {
                            "id": "01-001-01",
                            "number": 1,
                            "level": "profile",
                            "section": "part1",
                            "title": "Теория вероятностей",
                            "topic": "Классическая вероятность",
                            "points": 1,
                            "question": "В турнире по шахматам участвуют 20 игроков. Найдите вероятность того, что два игрока сыграют между собой.",
                            "correctAnswer": "0.05",
                            "explanation": "Мгновенный расчет вероятностей по базовой формуле отношений благоприятных к общему числу исходов.",
                            "difficulty": "easy"
                          }
                        ];
                        handleAddCustomTasks(confirmFipi);
                        triggerNotification("Загружено 2 демо-задачи ФИПИ!");
                        setShowUploadPanel(false);
                      }}
                      className="w-full text-left p-3 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 transition text-[11px] font-bold text-slate-800 flex items-center justify-between cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <p className="text-indigo-650 font-extrabold flex items-center gap-1">🏦 Набор из банка ФИПИ</p>
                        <p className="text-slate-400 text-[10px] font-normal">Задачи в КИМ формате с ID: XX-YYY-ZZ</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-indigo-400 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Prominent "Generate Random Set" Button Row */}
          <div className="bg-gradient-to-r from-amber-500 to-orange-400 p-6 rounded-3xl text-white shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="px-2 py-0.5 bg-white/20 text-white font-extrabold text-[10px] rounded uppercase tracking-wider">
                Быстрая тренировка
              </span>
              <h3 className="text-xl font-bold tracking-tight font-sans">
                Собрать случайную тренировку (10 задач вперемешку) 🎲
              </h3>
              <p className="text-xs text-orange-50 font-normal max-w-2xl font-sans">
                Система мгновенно соберет для вас сбалансированный тренировочный набор из 10 случайных задач из разных разделов ({catalogLevel === 'profile' ? 'заданий 1-19' : 'заданий 1-5'}) и разных источников. Отличный способ быстро проверить свои силы!
              </p>
            </div>
            <button
              onClick={generateMixedRandomSet}
              className="bg-white hover:bg-orange-50 text-orange-600 font-bold text-sm px-6 py-3.5 rounded-2xl shadow-lg transition duration-150 transform hover:scale-[1.02] shrink-0 font-sans cursor-pointer flex items-center gap-2"
            >
              <span>Сгенерировать случайный набор</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Main 19 Task Cells Grid Dashboard */}
          <div className="space-y-4 pt-2">
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-indigo-500" />
              Каталог заданий по КИМ ЕГЭ ({catalogLevel === 'profile' ? '19 заданий' : '5 заданий'})
            </h2>
            <p className="text-xs text-slate-550 mt-0.5">Выберите номер задания для настройки источников и тем. Кликните на карточку, чтобы открыть индивидуальный список задач ниже.</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {(() => {
                const limit = catalogLevel === 'profile' ? 19 : 5;
                const numbers = Array.from({ length: limit }, (_, i) => i + 1);
                return numbers.map(num => {
                  const isActive = selectedTaskNumber === num;
                  const taskName = examTaskNames[num] || `Задание №${num}`;
                  
                  const availableTopics = Array.from(new Set(
                    tasksList
                      .filter(t => t.level === catalogLevel && t.number === num)
                      .map(t => t.topic)
                  )).filter(Boolean);

                  const countInDb = tasksList.filter(t => t.level === catalogLevel && t.number === num).length;
                  const activeFilters = cellFilters[num] || { source: 'all', topic: 'all' };

                  return (
                    <div 
                      key={num}
                      onClick={() => setSelectedTaskNumber(num)}
                      className={`p-4 rounded-2xl border transition-all duration-150 flex flex-col justify-between space-y-3 cursor-pointer relative text-left ${
                        isActive 
                          ? 'bg-gradient-to-b from-indigo-50/40 to-white border-indigo-600 shadow-md ring-2 ring-indigo-100' 
                          : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Header badge */}
                      <div className="flex items-center justify-between gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wide ${
                          isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'
                        }`}>
                          № {num}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {countInDb} шт.
                        </span>
                      </div>

                      {/* Task Title */}
                      <div className="flex-1">
                        <h4 className="font-extrabold text-slate-905 text-xs tracking-tight line-clamp-2 leading-snug">
                          {taskName}
                        </h4>
                      </div>

                      {/* Selection Controls - stopping propagation to avoid parent click resetting focused state */}
                      <div className="space-y-2 pt-1 font-sans border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                        {/* 1. Source Select inside cell */}
                        <div>
                          <label className="block text-[8.5px] font-black text-slate-400 uppercase mb-0.5">Источник:</label>
                          <select
                            value={activeFilters.source}
                            onChange={(e) => {
                              const newSource = e.target.value;
                              setCellFilters(prev => ({
                                ...prev,
                                [num]: { ...prev[num], source: newSource }
                              }));
                              setSelectedTaskNumber(num);
                            }}
                            className="w-full text-[10.5px] px-1.5 py-1 border border-slate-200 rounded-lg bg-white focus:outline-none"
                          >
                            <option value="all">Все источники</option>
                            <option value="01">База ФИПИ (01)</option>
                            <option value="02">С экзаменов (02)</option>
                            <option value="03">Офиц. пробники (03)</option>
                            <option value="04">Ященко (04)</option>
                            <option value="05">Другие / Авторские (05)</option>
                          </select>
                        </div>

                        {/* 2. Topic Select inside cell */}
                        <div>
                          <label className="block text-[8.5px] font-black text-slate-400 uppercase mb-0.5 font-sans font-sans">Категория:</label>
                          <select
                            value={activeFilters.topic}
                            onChange={(e) => {
                              const newTopic = e.target.value;
                              setCellFilters(prev => ({
                                ...prev,
                                [num]: { ...prev[num], topic: newTopic }
                              }));
                              setSelectedTaskNumber(num);
                            }}
                            className="w-full text-[10.5px] px-1.5 py-1 border border-slate-200 rounded-lg bg-white focus:outline-none"
                          >
                            <option value="all">Все категории ({availableTopics.length})</option>
                            {availableTopics.map(topic => (
                              <option key={topic} value={topic}>{topic}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Quick Start buttons inside cell */}
                      <div className="flex gap-1.5 pt-1.5 font-sans" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            setSelectedTaskNumber(num);
                            startCellPractice(num);
                          }}
                          className="flex-1 py-1.5 px-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[9.5px] rounded-lg transition uppercase tracking-wide cursor-pointer text-center"
                          title="Решать в симуляторе"
                        >
                          Решать
                        </button>
                        <button
                          onClick={() => setSelectedTaskNumber(num)}
                          className={`py-1.5 px-2 border text-slate-700 hover:bg-slate-50 font-bold text-[9.5px] rounded-lg transition uppercase tracking-wide cursor-pointer ${
                            isActive ? 'border-indigo-400 bg-indigo-100/10' : 'border-slate-200'
                          }`}
                          title="Показать задачи ниже"
                        >
                          Список
                        </button>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* Polished Filters panel for the lists shown below */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-lg space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="px-2 py-0.5 bg-indigo-500/30 text-indigo-400 border border-indigo-500/20 font-black text-[9px] rounded uppercase tracking-wider">
                  Список задач
                </span>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5 font-sans">
                  Задание №{selectedTaskNumber}: {examTaskNames[selectedTaskNumber] || `Задание №${selectedTaskNumber}`}
                </h3>
                <p className="text-[10px] text-slate-400 leading-none">
                  Фильтрация: {(cellFilters[selectedTaskNumber]?.source !== 'all' ? `Источник [${cellFilters[selectedTaskNumber]?.source}]` : 'Все источники')} • {(cellFilters[selectedTaskNumber]?.topic !== 'all' ? `Категория [${cellFilters[selectedTaskNumber]?.topic}]` : 'Все подкатегории')}
                </p>
              </div>

              {/* Keyword Search Field */}
              <div className="relative min-w-[240px] md:min-w-[300px]">
                <input 
                  type="text" 
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Быстрый поиск по условию..." 
                  className="w-full px-4 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl focus:outline-none focus:border-indigo-500 text-white placeholder:text-slate-550 font-sans"
                  id="catalog-search"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              {/* Difficulty selectors */}
              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-2 font-sans font-sans">Сложность:</span>
                <button 
                  onClick={() => setCatalogDifficulty('all')}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-full select-none cursor-pointer transition ${catalogDifficulty === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  id="btn-difficulty-all"
                >
                  Все
                </button>
                <button 
                  onClick={() => setCatalogDifficulty('easy')}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-full select-none cursor-pointer transition ${catalogDifficulty === 'easy' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-800 text-emerald-400 hover:bg-slate-700'}`}
                  id="btn-difficulty-easy"
                >
                  Простые
                </button>
                <button 
                  onClick={() => setCatalogDifficulty('medium')}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-full select-none cursor-pointer transition ${catalogDifficulty === 'medium' ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-800 text-amber-400 hover:bg-slate-700'}`}
                  id="btn-difficulty-medium"
                >
                  Средние
                </button>
                <button 
                  onClick={() => setCatalogDifficulty('hard')}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-full select-none cursor-pointer transition ${catalogDifficulty === 'hard' ? 'bg-rose-500 text-white shadow-sm' : 'bg-slate-800 text-rose-400 hover:bg-slate-700'}`}
                  id="btn-difficulty-hard"
                >
                  Сложные (Часть 2)
                </button>
              </div>

              {/* Dynamic Count */}
              <div className="text-[10.5px] text-slate-400 font-sans font-sans">
                Найдено задач: <span className="font-extrabold text-indigo-400 bg-indigo-950/40 border border-indigo-500/20 px-2.5 py-1 rounded-full">{
                  (() => {
                    const activeFilters = cellFilters[selectedTaskNumber] || { source: 'all', topic: 'all' };
                    let items = tasksList.filter(t => t.level === catalogLevel && t.number === selectedTaskNumber);

                    if (activeFilters.source !== 'all') {
                      items = items.filter(t => t.id.split('-')[2] === activeFilters.source);
                    }
                    if (activeFilters.topic !== 'all') {
                      items = items.filter(t => t.topic === activeFilters.topic);
                    }
                    if (catalogSearch !== '') {
                      items = items.filter(t => 
                        t.title.toLowerCase().includes(catalogSearch.toLowerCase()) || 
                        t.topic.toLowerCase().includes(catalogSearch.toLowerCase()) || 
                        t.id.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                        t.question.toLowerCase().includes(catalogSearch.toLowerCase())
                      );
                    }
                    if (catalogDifficulty !== 'all') {
                      items = items.filter(t => t.difficulty === catalogDifficulty);
                    }
                    return items.length;
                  })()
                }</span>
              </div>
            </div>
          </div>

          {/* Catalog Task Cards Grid layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(() => {
              const activeFilters = cellFilters[selectedTaskNumber] || { source: 'all', topic: 'all' };
              const filteredList = tasksList
                .filter(t => t.level === catalogLevel)
                .filter(t => t.number === selectedTaskNumber)
                .filter(t => {
                  if (activeFilters.source === 'all') return true;
                  const sourcePart = t.id.split('-')[2];
                  return sourcePart === activeFilters.source;
                })
                .filter(t => {
                  if (activeFilters.topic === 'all') return true;
                  return t.topic === activeFilters.topic;
                })
                .filter(t => catalogSearch === '' || t.title.toLowerCase().includes(catalogSearch.toLowerCase()) || t.topic.toLowerCase().includes(catalogSearch.toLowerCase()) || t.id.toLowerCase().includes(catalogSearch.toLowerCase()) || t.question.toLowerCase().includes(catalogSearch.toLowerCase()))
                .filter(t => catalogDifficulty === 'all' || t.difficulty === catalogDifficulty);

              if (filteredList.length === 0) {
                return (
                  <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50">
                    <p className="text-slate-500 font-extrabold text-sm font-sans">В выбранном разделе нет подходящих задач.</p>
                    <p className="text-xs text-slate-400 mt-1 font-sans">Попробуйте сбросить фильтры источника и подкатегории внутри карточки №{selectedTaskNumber} выше или расширить критерии поиска.</p>
                  </div>
                );
              }

              return filteredList.map(task => {
                // Determine user progress in this task ID
                const solvedRecord = solvedHistory.find(h => h.id === task.id);
                const hasSolvedCorrectly = solvedRecord && solvedRecord.isCorrect;
                const hasTriedIncorrecly = solvedRecord && !solvedRecord.isCorrect;

                // Extract source numeric identifier from 3-part ID
                const sourceCode = task.id.split('-')[2] || "05";
                const sourceName = taskSources[sourceCode] || "Другой источник";

                return (
                  <div 
                    key={task.id} 
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between text-left"
                  >
                    <div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase text-slate-400">
                          ЕГЭ №{task.number} {task.section === 'part2' ? '• Часть 2' : '• Часть 1'}
                        </span>
                        
                        {/* Solved correct / wrong markers */}
                        {hasSolvedCorrectly ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 shrink-0">
                            <CheckIcon className="h-3 w-3 block animate-pulse" />
                            Решено
                          </span>
                        ) : hasTriedIncorrecly ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-100 shrink-0">
                            <XCircle className="h-3 w-3" />
                            Ошибка
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full uppercase shrink-0">
                            Ожидает
                          </span>
                        )}
                      </div>

                      {/* Display the 3-part ID explicitly */}
                      <div className="mt-2.5 flex items-center justify-between">
                        <code className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded font-mono font-bold tracking-tight">
                          ID: {task.id.replace(/-/g, '')}
                        </code>
                        <span className="text-[10px] text-slate-400 italic">Код: №{task.number}-База-{sourceCode}</span>
                      </div>

                      <h3 className="font-extrabold text-slate-900 text-md mt-2.5 leading-tight">{task.title}</h3>
                      <p className="text-xs text-indigo-600 font-semibold mt-1">{task.topic}</p>

                      {/* Rich representation of source category */}
                      <div className="mt-2 text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-150 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-indigo-500" />
                        <span>{sourceName}</span>
                      </div>

                      {/* Geometric Diagrams Container */}
                      <TaskDiagram 
                        taskId={task.id} 
                        taskNumber={task.number} 
                        questionText={task.question} 
                        imageUrl={task.imageUrl}
                        geogebraUrl={task.geogebraUrl}
                      />

                      <p className="text-xs text-slate-600 mt-3.5 pt-3.5 border-t border-dashed border-slate-100 line-clamp-3 italic leading-relaxed">
                        {task.question}
                      </p>
                    </div>

                    <div className="mt-6 space-y-4 pt-3 border-t border-slate-100">
                      <div className="flex justify-between items-center text-xs font-medium">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400">Сложность:</span>
                          <span className={`font-bold uppercase text-[9px] px-2 py-0.5 rounded ${
                            task.difficulty === 'easy' ? 'bg-emerald-55 text-emerald-600 bg-emerald-50 border border-emerald-100' :
                            task.difficulty === 'medium' ? 'bg-amber-55 text-amber-600 bg-amber-50 border border-amber-100' :
                            'bg-rose-55 text-rose-600 bg-rose-50 border border-rose-100'
                          }`}>
                            {task.difficulty === 'easy' ? 'Простая' : task.difficulty === 'medium' ? 'Средняя' : 'Высокая'}
                          </span>
                        </div>
                        <span className="font-bold text-indigo-600 font-mono">+{task.points} {task.points === 1 ? 'первичный балл' : 'первичных балла'}</span>
                      </div>

                      <div className="grid grid-cols-6 gap-2">
                        <button 
                          onClick={() => {
                            // Automatically adjust user prep level to enter proper simulator task path
                            setUser(prev => ({ ...prev, level: catalogLevel }));
                            initiateSimulator('practice', task.number);
                          }}
                          className="col-span-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-center text-xs rounded-xl shadow-sm transition cursor-pointer"
                          id={`btn-catalog-practice-${task.id}`}
                        >
                          Решать вариант
                        </button>
                        <button 
                          onClick={() => toggleBookmark(task.id)}
                          className={`col-span-1 p-2 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                            bookmarkedTasks.includes(task.id) 
                              ? 'border-amber-300 bg-amber-50 text-amber-600' 
                              : 'border-slate-200 text-slate-400 hover:text-slate-700'
                          }`}
                          title="Добавить в избранное"
                          id={`btn-catalog-bookmark-${task.id}`}
                        >
                          <Bookmark className={`h-4 w-4 ${bookmarkedTasks.includes(task.id) ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </main>
  );
};
