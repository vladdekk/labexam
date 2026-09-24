import React, { useState, useEffect } from 'react';
import { Task } from '../tasksData';
import { examTaskNames } from '../constants/examMeta';

export function useAppState() {
  // --- Dynamic Tasks List State (syncs from server) ---
  const [tasksList, setTasksList] = useState<Task[]>([]);
const [bankSize, setBankSize] = useState(0);

  // Synchronized States from fullstack backend
  const [students, setStudents] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string; studentCount?: number }[]>([]);
  // Реальная роль подтверждается только проверкой сессии на маунте (ниже) —
  // это просто дефолт для первого рендера, пока ответ ещё не пришёл.
  const [isTeacher, setIsTeacher] = useState<boolean>(true);
  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  // Логин/пароль, которые сервер отдаёт только один раз при зачислении/сбросе —
  // держим их тут, чтобы показать учителю и дать скопировать.
  const [revealedCredentials, setRevealedCredentials] = useState<Record<string, { username: string; password: string }>>({});

  const fetchDB = async () => {
  try {
    const [dbRes, tasksRes] = await Promise.all([
      fetch('/api/db', { credentials: 'include' }),
      fetch('/api/tasks/all', { credentials: 'include' }),
    ]);

    const bank: Task[] = tasksRes.ok ? (await tasksRes.json()).tasks || [] : [];
    setBankSize(bank.length);

    if (dbRes.ok) {
      const data = await dbRes.json();
      setStudents(data.students || []);
      setAssignments(data.assignments || []);

      const merged = [...bank];
      if (Array.isArray(data.customTasks)) {
        data.customTasks.forEach((ct: Task) => {
          if (!merged.some(mt => mt.id === ct.id)) {
            merged.push(ct);
          }
        });
      }
      setTasksList(merged);
    } else {
      setTasksList(bank);
    }
  } catch (e) {
    console.error("Error fetching database:", e);
  }
};

  // Данные конкретного ученика (реальная сессия по логину/паролю) — отдельно
  // от fetchDB, потому что /api/db и /api/tasks/all защищены учительской cookie.
  const fetchStudentDB = async () => {
    try {
      const res = await fetch('/api/student/data', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTasksList(data.tasks || []);
        setBankSize((data.tasks || []).length);
        setAssignments(data.assignments || []);
      }
    } catch (e) {
      console.error("Error fetching student data:", e);
    }
  };

  const fetchStudentStats = async () => {
    try {
      const res = await fetch('/api/student/stats', { credentials: 'include' });
      if (res.ok) {
        setStudentStats(await res.json());
      }
    } catch (e) {
      console.error("Error fetching student stats:", e);
    }
  };

  const fetchGroups = async () => {
    try {
      const res = await fetch('/api/groups', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setGroups(data.groups || []);
      }
    } catch (e) {
      console.error("Error fetching groups:", e);
    }
  };

  // Sync added tasks to backend
  const handleAddCustomTasks = async (newTasks: Task[]) => {
  try {
    const res = await fetch('/api/custom-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ tasks: newTasks })
    });
    if (res.ok) {
      triggerNotification(`Успешно загружено ${newTasks.length} задач на сервер!`);
      fetchDB();
    }
  } catch (e) {
    console.error("Server custom tasks add failed, fall back locally:", e);
    const savedRaw = localStorage.getItem('ege_master_custom_tasks');
    let custom: Task[] = [];
    if (savedRaw) {
      try { custom = JSON.parse(savedRaw); } catch(err){}
    }
    const merged = [...custom];
    newTasks.forEach(nt => {
      if (!merged.some(ct => ct.id === nt.id)) merged.push(nt);
    });
    localStorage.setItem('ege_master_custom_tasks', JSON.stringify(merged));
    setTasksList(prev => {
      const next = [...prev];
      merged.forEach(nt => {
        if (!next.some(t => t.id === nt.id)) next.push(nt);
      });
      return next;
    });
  }
};

  const handleClearCustomTasks = async () => {
  try {
    const res = await fetch('/api/custom-tasks', { method: 'DELETE', credentials: 'include' });
    if (res.ok) {
      triggerNotification("Все загруженные пользователем задачи сброшены к исходному банку на сервере");
      fetchDB();
    }
  } catch (e) {
    console.error("Server tasks clear failed, fall back locally:", e);
    localStorage.removeItem('ege_master_custom_tasks');
    fetchDB();
    triggerNotification("Все загруженные пользователем задачи сброшены к исходному банку");
  }
};

  // --- Persistent State Setup ---
  // isLoggedIn всегда стартует с false — заходить в систему можно только по
  // реальной сессии (проверяется на маунте ниже) или по логину/паролю. Раньше
  // тут был дефолт "уже залогинен как Владислав" без всякой проверки — это и
  // был баг, из-за которого сайт для анонимного посетителя выглядел так,
  // будто он уже вошёл в чужой аккаунт.
  const [user, setUser] = useState<{ name: string; isLoggedIn: boolean; level: 'profile' | 'base'; streak: number }>({
    name: "",
    isLoggedIn: false,
    level: "profile",
    streak: 0,
  });

  // Реальная статистика ученика (решённые задачи + пробники от учителя) —
  // считается на сервере из solved_tasks/assignments, не в localStorage.
  // См. fetchStudentStats().
  const [studentStats, setStudentStats] = useState<{
    topicsStudied: string[];
    perNumber: Record<number, { solved: number; attempts: number; errorRate: number }>;
    mockScoreTrend: { id: string; title: string; score: number; completedAt: string; reviewed: boolean }[];
    solvedTaskIds: Record<string, boolean>;
  } | null>(null);

  const [bookmarkedTasks, setBookmarkedTasks] = useState<string[]>(() => {
    const saved = localStorage.getItem('ege_master_bookmarks');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return ["p3", "p12"];
  });

  useEffect(() => {
    localStorage.setItem('ege_master_bookmarks', JSON.stringify(bookmarkedTasks));
  }, [bookmarkedTasks]);

  // При загрузке страницы проверяем реальную сессию — сначала ученика
  // (отдельная cookie от учительской, выставляется через /api/student-auth/login),
  // и только если её нет — учительскую (/api/auth/me). Если нет ни той, ни
  // другой, состояние остаётся "не залогинен" — раньше здесь ничего не
  // проверялось и сайт для анонимного посетителя всегда выглядел так, будто
  // он уже вошёл как учитель.
  useEffect(() => {
    fetch('/api/student-auth/me', { credentials: 'include' })
      .then(res => (res.ok ? res.json() : null))
      .then(async (studentData) => {
        if (studentData?.student) {
          setIsTeacher(false);
          setCurrentStudentId(studentData.student.id);
          setUser(prev => ({ ...prev, name: studentData.student.name, isLoggedIn: true }));
          setCurrentView('dashboard');
          fetchStudentDB();
          fetchStudentStats();
          return;
        }

        const teacherRes = await fetch('/api/auth/me', { credentials: 'include' });
        if (teacherRes.ok) {
          const teacherData = await teacherRes.json();
          setIsTeacher(true);
          setUser(prev => ({ ...prev, name: teacherData.teacher.name, isLoggedIn: true }));
          fetchDB();
          fetchGroups();
        }
        // ни то, ни другое — гость, остаётся дефолтное "не залогинен"
      })
      .catch(() => {});
  }, []);

  // Admin and management APIs for teacher Vlad
  const handleEnrollStudent = async (name: string) => {
    try {
      const res = await fetch('/api/students', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({ name })
});
      const data = await res.json();
      if (res.ok) {
        triggerNotification(`Ученик "${name}" добавлен в список класса!`);
        if (data.credentials) {
          setRevealedCredentials(prev => ({ ...prev, [data.student.id]: data.credentials }));
        }
        fetchDB();
      } else {
        triggerNotification(data.error || "Ошибка зачисления ученика");
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при зачислении");
    }
  };

  const handleResetStudentPassword = async (id: string) => {
    try {
      const res = await fetch(`/api/students/${id}/reset-password`, { method: 'POST', credentials: 'include' });
      const data = await res.json();
      if (res.ok) {
        setRevealedCredentials(prev => ({ ...prev, [id]: data.credentials }));
        triggerNotification("Новый пароль сгенерирован — покажи его ученику");
      } else {
        triggerNotification(data.error || "Не удалось сбросить пароль");
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при сбросе пароля");
    }
  };

  const handleSetStudentGroup = async (studentId: string, groupId: string | null) => {
    try {
      const res = await fetch(`/api/students/${studentId}/group`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ groupId }),
      });
      if (res.ok) {
        fetchDB();
      } else {
        const err = await res.json();
        triggerNotification(err.error || "Не удалось назначить группу");
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при назначении группы");
    }
  };

  const handleCreateGroup = async (name: string) => {
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        fetchGroups();
      } else {
        const err = await res.json();
        triggerNotification(err.error || "Не удалось создать группу");
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при создании группы");
    }
  };

  const handleRenameGroup = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/groups/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name }),
      });
      if (res.ok) fetchGroups();
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при переименовании группы");
    }
  };

  const handleDeleteGroup = async (id: string) => {
    if (!window.confirm("Удалить группу? Ученики и материалы этой группы станут «без группы».")) return;
    try {
      const res = await fetch(`/api/groups/${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        fetchGroups();
        fetchDB();
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при удалении группы");
    }
  };

  const handleStudentLoginSuccess = (student: { id: string; name: string; username: string }) => {
    setIsTeacher(false);
    setCurrentStudentId(student.id);
    setUser({ name: student.name, isLoggedIn: true, level: 'profile', streak: 0 });
    setShowAuthModal(false);
    setCurrentView('dashboard');
    triggerNotification(`Добро пожаловать, ${student.name}!`);
    fetchStudentDB();
    fetchStudentStats();
  };

  const handleRemoveStudent = async (id: string) => {
    try {
      const res = await fetch(`/api/students/${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        triggerNotification("Ученик исключен и его история работ удалена");
        fetchDB();
      }
    } catch (e) {
      triggerNotification("Ошибка исключения ученика");
    }
  };

  const handleAssignWork = async (payload: {
    studentIds: string[];
    title: string;
    description: string;
    type: 'homework' | 'mock' | 'practice';
    taskIds: string[];
    deadline?: string;
    submissionMode: 'tasks' | 'file';
    attachment?: File | null;
  }) => {
    try {
      const formData = new FormData();
      formData.append('studentIds', JSON.stringify(payload.studentIds));
      formData.append('title', payload.title);
      formData.append('description', payload.description || '');
      formData.append('type', payload.type);
      formData.append('taskIds', JSON.stringify(payload.taskIds));
      if (payload.deadline) formData.append('deadline', payload.deadline);
      formData.append('submissionMode', payload.submissionMode);
      if (payload.attachment) formData.append('attachment', payload.attachment);

      const res = await fetch('/api/assignments', {
        method: 'POST',
        credentials: 'include',
        body: formData, // без Content-Type — браузер сам проставит multipart/form-data с boundary
      });
      if (res.ok) {
        triggerNotification("Работа успешно создана и выдана ученикам!");
        fetchDB();
        return true;
      } else {
        const err = await res.json();
        triggerNotification(err.error || "Не удалось назначить работу");
      }
    } catch (e) {
      triggerNotification("Прервано соединение с сервером");
    }
    return false;
  };

  const handleRemoveAssignment = async (id: string) => {
    try {
      const res = await fetch(`/api/assignments/${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        triggerNotification("Выданная работа успешно отозвана");
        fetchDB();
      }
    } catch (e) {
      triggerNotification("Не удалось отозвать работу");
    }
  };

  const handleReviewAssignment = async (id: string, payload: { score: number; teacherFeedback: string; attachment?: File | null }) => {
    try {
      const formData = new FormData();
      formData.append('score', String(payload.score));
      formData.append('teacherFeedback', payload.teacherFeedback);
      if (payload.attachment) formData.append('reviewAttachment', payload.attachment);

      const res = await fetch(`/api/assignments/${id}`, {
        method: 'PUT',
        credentials: 'include',
        body: formData, // без Content-Type — браузер сам проставит multipart/form-data с boundary
      });
      if (res.ok) {
        triggerNotification("Работа проверена, ученик увидит оценку и комментарий");
        fetchDB();
        return true;
      } else {
        const err = await res.json();
        triggerNotification(err.error || "Не удалось сохранить проверку");
      }
    } catch (e) {
      triggerNotification("Ошибка связи с сервером при проверке работы");
    }
    return false;
  };

  const initiateAssignmentSimulator = (assign: any) => {
    setActiveAssignmentId(assign.id);
    setSimulatorMode('exam');
    
    // Gather matching tasks
    const matched = tasksList.filter(t => assign.taskIds.includes(t.id));
    setExamTasks(matched);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2SelfGrades({});
    setExamTimer(3 * 3600 + 30 * 60); // 3h 30m duration
    setIsTimerActive(true);
    setCurrentView('simulator');
  };

  // --- UI Routing States ---
  type ViewName = 'landing' | 'dashboard' | 'catalog' | 'simulator' | 'taskEditor' | 'materials' | 'uploads' | 'assignments' | 'journal';
  const [currentView, setCurrentViewState] = useState<ViewName>('landing');

  // Экраны переключаются чисто через React-состояние, без своего URL — из-за
  // этого браузерная кнопка "Назад" не видела переходов между вкладками сайта
  // (личный кабинет, каталог, симулятор...) и не могла на них вернуться.
  // Кладём каждую смену экрана в историю браузера и слушаем popstate, чтобы
  // "Назад"/"Вперёд" реально листали вкладки сайта, а не уходили с него.
  const setCurrentView = (view: ViewName) => {
    setCurrentViewState(prev => {
      if (prev !== view) {
        window.history.pushState({ view }, '', `#${view}`);
      }
      return view;
    });
  };

  useEffect(() => {
    window.history.replaceState({ view: 'landing' }, '', window.location.pathname + window.location.search);
    const onPopState = (e: PopStateEvent) => {
      setCurrentViewState((e.state?.view as ViewName) || 'landing');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authRole, setAuthRole] = useState<'teacher' | 'student'>('teacher');
  
  // Auth Form Fields
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLevel, setAuthLevel] = useState<'profile' | 'base'>('profile');

  // Interactive Teaser State on Landing
  const [teaserInput, setTeaserInput] = useState('');
  const [teaserResult, setTeaserResult] = useState<'correct' | 'incorrect' | 'none'>('none');

  // --- Task Catalog Filters ---
  const [catalogLevel, setCatalogLevel] = useState<'profile' | 'base'>('profile');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogDifficulty, setCatalogDifficulty] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [catalogTaskNumber, setCatalogTaskNumber] = useState<number | 'all'>('all');
  const [catalogSource, setCatalogSource] = useState<string | 'all'>('all');
  
  // --- States for managing 19 Task Cells Catalog Selection ---
  const [selectedTaskNumber, setSelectedTaskNumber] = useState<number>(1);
  const [cellFilters, setCellFilters] = useState<Record<number, { source: string; topic: string }>>(() => {
    const initial: Record<number, { source: string; topic: string }> = {};
    for (let i = 1; i <= 20; i++) {
      initial[i] = { source: 'all', topic: 'all' };
    }
    return initial;
  });
  
  // --- Task Direct Upload Panel States ---
  const [showUploadPanel, setShowUploadPanel] = useState<boolean>(false);
  const [rawJsonText, setRawJsonText] = useState<string>('');
  const [newFormTask, setNewFormTask] = useState<Partial<Task>>({
    number: 1,
    level: 'profile',
    section: 'part1',
    title: '',
    topic: '',
    points: 1,
    question: '',
    correctAnswer: '',
    explanation: '',
    difficulty: 'easy'
  });

  // --- Exam Simulator State ---
  const [simulatorMode, setSimulatorMode] = useState<'practice' | 'exam' | null>(null);
  const [examTasks, setExamTasks] = useState<Task[]>([]);
  const [activeExamIdx, setActiveExamIdx] = useState<number>(0);
  const [examUserAnswers, setExamUserAnswers] = useState<Record<string, string>>({});
  const [checkedAnswers, setCheckedAnswers] = useState<Record<string, { checked: boolean; isCorrect: boolean }>>({});
  const [part2Solutions, setPart2Solutions] = useState<Record<string, string>>({});
  const [part2Uploads, setPart2Uploads] = useState<Record<string, string>>({}); // taskId -> fileName
  const [part2SelfGrades, setPart2SelfGrades] = useState<Record<string, number>>({}); // taskId -> score
  const [examTimer, setExamTimer] = useState<number>(3 * 3600 + 55 * 60); // 3h 55m
  const [isTimerActive, setIsTimerActive] = useState<boolean>(false);
  const [showExamExitWarning, setShowExamExitWarning] = useState(false);
  const [showExamFinishSummary, setShowExamFinishSummary] = useState(false);
  const [tempSummaryStats, setTempSummaryStats] = useState<{ score: number; correctCount: number; incorrectCount: number; totalPoints: number } | null>(null);
  const [selectedTaskCriteriaOpen, setSelectedTaskCriteriaOpen] = useState<boolean>(false);

  // Mobile menu responsive state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Ref for local notification banner or simple action helpers
  const [notification, setNotification] = useState<string | null>(null);
  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // Timer Ticker Hook
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isTimerActive && examTimer > 0) {
      interval = setInterval(() => {
        setExamTimer(prev => {
          if (prev <= 1) {
            // Force finish when time is up
            setIsTimerActive(false);
            finishExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerActive, examTimer]);

  // Format Timer Utility (HH:MM:SS)
  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // --- Auth Handlers ---
const handleAuthSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  const endpoint = authTab === 'login' ? '/api/auth/login' : '/api/auth/register';
  const body = authTab === 'login'
    ? { email: authEmail, password: authPassword }
    : { email: authEmail, password: authPassword, name: authName };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      triggerNotification(data.error || 'Ошибка входа');
      return;
    }
    setUser({
      name: data.teacher.name,
      isLoggedIn: true,
      level: authLevel,
      streak: 1,
    });
    setShowAuthModal(false);
    setCurrentView('dashboard');
    fetchDB();
  } catch (err) {
    triggerNotification('Не удалось связаться с сервером');
  }
};

  const handleLogout = async () => {
  if (currentStudentId) {
    await fetch('/api/student-auth/logout', { method: 'POST', credentials: 'include' });
    setCurrentStudentId(null);
    setIsTeacher(true);
  } else {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  }
  setUser(prev => ({ ...prev, isLoggedIn: false }));
  setCurrentView('landing');
  triggerNotification("Вы вышли из личного кабинета");
};
  // --- Interactive Demonstration check ---
  const checkTeaserAnswer = () => {
    if (teaserInput.trim() === "9") {
      setTeaserResult('correct');
    } else {
      setTeaserResult('incorrect');
    }
  };

  // --- Bookmarks toggles ---
  const toggleBookmark = (id: string) => {
    setBookmarkedTasks(prev => {
      if (prev.includes(id)) {
        return prev.filter(b => b !== id);
      } else {
        return [...prev, id];
      }
    });
    triggerNotification(bookmarkedTasks.includes(id) ? "Удалено из избранного" : "Сохранено в избранное");
  };

  // --- Simulator Actions ---
  const initiateSimulator = (mode: 'practice' | 'exam', chosenTaskNum?: number) => {
    // Check if user is logged in
    if (!user.isLoggedIn) {
      setAuthTab('login');
      setShowAuthModal(true);
      return;
    }

    setSimulatorMode(mode);
    let selectedSet: Task[] = [];

    if (chosenTaskNum) {
      // Practice target task type
      selectedSet = tasksList.filter(t => t.level === user.level && t.number === chosenTaskNum);
      if (selectedSet.length === 0) {
        // Fallback to general tasks around this level
        selectedSet = tasksList.filter(t => t.level === user.level);
      }
    } else if (mode === 'practice') {
      // 3 Random problems of the student's current level
      const allForLevel = tasksList.filter(t => t.level === user.level);
      selectedSet = [...allForLevel].sort(() => 0.5 - Math.random()).slice(0, 3);
    } else {
      // Full exam includes standard set for user level
      selectedSet = tasksList.filter(t => t.level === user.level);
    }

    setExamTasks(selectedSet);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2Uploads({});
    setPart2SelfGrades({});
    setSelectedTaskCriteriaOpen(false);

    if (mode === 'exam') {
      setExamTimer(3 * 3600 + 55 * 60); // 3h 55m
      setIsTimerActive(true);
    } else {
      setExamTimer(0);
      setIsTimerActive(false);
    }

    setShowExamFinishSummary(false);
    setCurrentView('simulator');
  };

  const generateCustomVariant = (onlyPart1: boolean = false) => {
    const levelVal = user.level;
    const finalSet: Task[] = [];
    const maxNum = levelVal === 'profile' ? 19 : 5;
    const startNum = 1;
    const limit = onlyPart1 ? Math.min(12, maxNum) : maxNum;
    
    for (let num = startNum; num <= limit; num++) {
      const candidates = tasksList.filter(t => t.level === levelVal && t.number === num);
      if (candidates.length > 0) {
        const randomTask = candidates[Math.floor(Math.random() * candidates.length)];
        finalSet.push(randomTask);
      }
    }
    
    if (finalSet.length === 0) {
      triggerNotification("В базе пока нет задач для выбранных настроек уровня.");
      return;
    }
    
    setSimulatorMode('exam');
    setExamTasks(finalSet);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2Uploads({});
    setPart2SelfGrades({});
    setSelectedTaskCriteriaOpen(false);
    
    setExamTimer(levelVal === 'profile' ? (3 * 3600 + 55 * 60) : (3 * 3600)); // 3h 55m for profile, 3h for base
    setIsTimerActive(true);
    setShowExamFinishSummary(false);
    
    setActiveAssignmentId(null);
    setCurrentView('simulator');
    triggerNotification(`Случайный вариант ЕГЭ (${levelVal === 'profile' ? 'задачи 1-20' : 'задачи 1-5'}) собран!`);
  };

  const generateMixedRandomSet = () => {
    const levelVal = user.level;
    const allForLevel = tasksList.filter(t => t.level === levelVal);
    if (allForLevel.length === 0) {
      triggerNotification("В базе пока нет задач для выбранного уровня.");
      return;
    }
    
    // Pick 10 random tasks mixed across categories
    const shuffled = [...allForLevel].sort(() => 0.5 - Math.random());
    const selectedSet = shuffled.slice(0, 10);
    
    setSimulatorMode('exam');
    setExamTasks(selectedSet);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2Uploads({});
    setPart2SelfGrades({});
    setSelectedTaskCriteriaOpen(false);
    
    setExamTimer(levelVal === 'profile' ? (3 * 3600 + 55 * 60) : (3 * 3600)); 
    setIsTimerActive(true);
    setShowExamFinishSummary(false);
    setActiveAssignmentId(null);
    setCurrentView('simulator');
    triggerNotification("Сгенерирован случайный набор из 10 разнообразных задач!");
  };

  const startCellPractice = (num: number) => {
    const filters = cellFilters[num] || { source: 'all', topic: 'all' };
    const levelVal = catalogLevel;
    let filtered = tasksList.filter(t => t.level === levelVal && t.number === num);
    if (filters.source !== 'all') {
      filtered = filtered.filter(t => {
        const parts = t.id.split('-');
        return parts[2] === filters.source;
      });
    }
    if (filters.topic !== 'all') {
      filtered = filtered.filter(t => t.topic === filters.topic);
    }
    
    if (filtered.length === 0) {
      triggerNotification("Нет подходящих задач в выбранной ячейке с заданными фильтрами источника и категории.");
      return;
    }
    
    setSimulatorMode('practice');
    setExamTasks(filtered);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2Uploads({});
    setPart2SelfGrades({});
    setSelectedTaskCriteriaOpen(false);
    
    setCurrentView('simulator');
    triggerNotification(`Запущена тренировка по теме: №${num}. ${examTaskNames[num] || ''}`);
  };

  // Пишет одну попытку решения на сервер (solved_tasks) и обновляет
  // агрегированную статистику дашборда. Fire-and-forget — не блокирует UI.
  const recordSolvedTask = (task: Task, isCorrect: boolean, pointsEarned: number) => {
    fetch('/api/student/solved-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        taskId: task.id,
        taskNumber: task.number,
        topic: task.topic,
        level: user.level,
        isCorrect,
        pointsEarned,
        assignmentId: activeAssignmentId || undefined,
      }),
    })
      .then(() => fetchStudentStats())
      .catch(() => {});
  };

  const submitAnswer = (taskId: string, answer: string) => {
    const task = examTasks.find(t => t.id === taskId);
    if (!task) return;

    const formattedAns = answer.trim().toLowerCase().replace(',', '.');
    const correctAns = task.correctAnswer.trim().toLowerCase().replace(',', '.');
    const isCorrect = formattedAns === correctAns;

    setCheckedAnswers(prev => ({
      ...prev,
      [taskId]: { checked: true, isCorrect }
    }));

    recordSolvedTask(task, isCorrect, isCorrect ? task.points : 0);

    triggerNotification(isCorrect ? "Ответ правильный! Отличная работа." : "Неверный ответ. Ознакомься с решением ниже.");
  };

  const handleSelfGradePart2 = (taskId: string, score: number) => {
    setPart2SelfGrades(prev => ({ ...prev, [taskId]: score }));
    const task = examTasks.find(t => t.id === taskId);
    if (!task) return;

    recordSolvedTask(task, score > 0, score);
    triggerNotification(`Оценка ${score} баллов сохранена`);
  };

  const simulateFileUpload = (taskId: string) => {
    setPart2Uploads(prev => ({
      ...prev,
      [taskId]: `решение_задачи_${taskId}_черновик.jpg`
    }));
    triggerNotification("Фотография решения подготовлена для проверки");
  };

  const finishExam = () => {
    setIsTimerActive(false);

    // Calculate score metrics
    let correctCount = 0;
    let incorrectCount = 0;
    let earnedPrimaryPoints = 0;

    examTasks.forEach(task => {
      if (task.section === 'part1') {
        const check = checkedAnswers[task.id];
        if (check && check.isCorrect) {
          correctCount++;
          earnedPrimaryPoints += task.points;
        } else {
          incorrectCount++;
        }
      } else {
        // Part 2
        const selfGrade = part2SelfGrades[task.id] || 0;
        earnedPrimaryPoints += selfGrade;
        if (selfGrade > 0) {
          correctCount++;
        } else {
          incorrectCount++;
        }
      }
    });

    // Approximate ЕГЭ profile test scores (0-100) or base grade (2-5)
    let finalTestScore = 0;
    if (user.level === 'profile') {
      // Calculate scaled test scores out of 100 based on earned points
      if (earnedPrimaryPoints === 0) finalTestScore = 0;
      else if (earnedPrimaryPoints <= 5) finalTestScore = earnedPrimaryPoints * 7;
      else if (earnedPrimaryPoints <= 12) finalTestScore = 35 + (earnedPrimaryPoints - 5) * 5;
      else if (earnedPrimaryPoints <= 20) finalTestScore = 70 + (earnedPrimaryPoints - 12) * 3;
      else finalTestScore = Math.min(100, 94 + (earnedPrimaryPoints - 20) * 1);
    } else {
      // Base level returns school grade scale (2, 3, 4, 5) out of total questions
      if (earnedPrimaryPoints >= 5) finalTestScore = 5;
      else if (earnedPrimaryPoints >= 4) finalTestScore = 4;
      else if (earnedPrimaryPoints >= 3) finalTestScore = 3;
      else finalTestScore = 2;
    }

    setTempSummaryStats({
      score: finalTestScore,
      correctCount,
      incorrectCount,
      totalPoints: earnedPrimaryPoints
    });

    // Increment user streak on exams completed
    const isExamMode = simulatorMode === 'exam';
    if (isExamMode) {
      setUser(prev => ({ ...prev, streak: prev.streak + 1 }));
    }

    // Server-side sync for personal assignments
    if (activeAssignmentId) {
      const taskStates: Record<string, any> = {};
      examTasks.forEach(task => {
        if (task.section === 'part1') {
          const check = checkedAnswers[task.id];
          taskStates[task.id] = {
            isCorrect: check ? check.isCorrect : false,
            isPart2: false,
            pointsEarned: (check && check.isCorrect) ? task.points : 0,
            studentAnswer: examUserAnswers[task.id] || ""
          };
        } else {
          const selfGrade = part2SelfGrades[task.id] || 0;
          taskStates[task.id] = {
            isCorrect: selfGrade > 0,
            isPart2: true,
            pointsEarned: selfGrade,
            studentAnswer: part2Solutions[task.id] || ""
          };
        }
      });

      // activeAssignmentId выставляется только из ленты заданий ученика
      // (initiateAssignmentSimulator), поэтому здесь всегда реальная сессия
      // ученика — сдаём через его собственный эндпоинт, а не учительский.
      fetch(`/api/student/assignments/${activeAssignmentId}`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({
          completed: true,
          completedAt: new Date().toISOString(),
          score: finalTestScore,
          pointsEarned: earnedPrimaryPoints,
          maxPoints: examTasks.reduce((sum, t) => sum + t.points, 0),
          studentAnswers: examUserAnswers,
          taskStates
        })
      })
      .then(r => {
        if (r.ok) {
          triggerNotification("Решение отправлено вашему учителю Владиславу!");
          fetchStudentDB();
          fetchStudentStats();
        }
      })
      .catch(err => {
        console.error("Failed to submit assignment results:", err);
      });
    }

    setShowExamFinishSummary(true);
  };

  const handleExitSimulator = () => {
    if (isTimerActive && !showExamFinishSummary) {
      setShowExamExitWarning(true);
    } else {
      resetSimulator();
    }
  };

  const resetSimulator = () => {
    setSimulatorMode(null);
    setExamTasks([]);
    setActiveExamIdx(0);
    setExamUserAnswers({});
    setCheckedAnswers({});
    setPart2Solutions({});
    setPart2Uploads({});
    setPart2SelfGrades({});
    setShowExamExitWarning(false);
    setShowExamFinishSummary(false);
    setCurrentView('dashboard');
  };

  // --- Statistics & KPI Computation Helpers ---
  const levelTasks = tasksList.filter(t => t.level === user.level);
  const totalLevelTasksCount = levelTasks.length;


  return {
    tasksList, setTasksList, bankSize, setBankSize,
    students, setStudents, assignments, setAssignments,
    groups, setGroups, isTeacher, setIsTeacher,
    currentStudentId, setCurrentStudentId, activeAssignmentId, setActiveAssignmentId,
    revealedCredentials, setRevealedCredentials, user, setUser,
    studentStats, fetchStudentStats,
    bookmarkedTasks, setBookmarkedTasks, currentView, setCurrentView,
    showAuthModal, setShowAuthModal, authTab, setAuthTab,
    authRole, setAuthRole, authName, setAuthName,
    authEmail, setAuthEmail, authPassword, setAuthPassword,
    authLevel, setAuthLevel, teaserInput, setTeaserInput,
    teaserResult, setTeaserResult, catalogLevel, setCatalogLevel,
    catalogSearch, setCatalogSearch, catalogDifficulty, setCatalogDifficulty,
    catalogTaskNumber, setCatalogTaskNumber, catalogSource, setCatalogSource,
    selectedTaskNumber, setSelectedTaskNumber, cellFilters, setCellFilters,
    showUploadPanel, setShowUploadPanel, rawJsonText, setRawJsonText,
    newFormTask, setNewFormTask, simulatorMode, setSimulatorMode,
    examTasks, setExamTasks, activeExamIdx, setActiveExamIdx,
    examUserAnswers, setExamUserAnswers, checkedAnswers, setCheckedAnswers,
    part2Solutions, setPart2Solutions, part2Uploads, setPart2Uploads,
    part2SelfGrades, setPart2SelfGrades, examTimer, setExamTimer,
    isTimerActive, setIsTimerActive, showExamExitWarning, setShowExamExitWarning,
    showExamFinishSummary, setShowExamFinishSummary, tempSummaryStats, setTempSummaryStats,
    selectedTaskCriteriaOpen, setSelectedTaskCriteriaOpen, mobileMenuOpen, setMobileMenuOpen,
    notification, setNotification, fetchDB, fetchStudentDB,
    fetchGroups, handleAddCustomTasks, handleClearCustomTasks, handleEnrollStudent,
    handleResetStudentPassword, handleSetStudentGroup, handleCreateGroup, handleRenameGroup,
    handleDeleteGroup, handleStudentLoginSuccess, handleRemoveStudent, handleAssignWork,
    handleRemoveAssignment, handleReviewAssignment, initiateAssignmentSimulator, triggerNotification, formatTime,
    handleAuthSubmit, handleLogout, checkTeaserAnswer, toggleBookmark,
    initiateSimulator, generateCustomVariant, generateMixedRandomSet, startCellPractice,
    submitAnswer, handleSelfGradePart2, simulateFileUpload, finishExam,
    handleExitSimulator, resetSimulator, levelTasks,
    totalLevelTasksCount,

  };
}
