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
  const [isTeacher, setIsTeacher] = useState<boolean>(true); // default to true so educator is greeted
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

  // Реальное восстановление сессии ученика подключено ниже (после объявления
  // user/currentView) — здесь просто дефолтная учительская загрузка, как и раньше.
  useEffect(() => {
    fetchDB();
    fetchGroups();
  }, []);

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
  const [user, setUser] = useState<{ name: string; isLoggedIn: boolean; level: 'profile' | 'base'; streak: number }>(() => {
    const saved = localStorage.getItem('ege_master_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback
      }
    }
    return { name: "Владислав", isLoggedIn: true, level: "profile", streak: 5 };
  });

  const [solvedHistory, setSolvedHistory] = useState<{ id: string; number: number; level: 'profile' | 'base'; isCorrect: boolean; isPart2?: boolean; pointsEarned?: number }[]>(() => {
    const saved = localStorage.getItem('ege_master_solved');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    // Pro-populate history so the analytics page works right away for visual flair
    return [
      { id: "p1", number: 1, level: "profile", isCorrect: true },
      { id: "p2", number: 2, level: "profile", isCorrect: true },
      { id: "p4", number: 4, level: "profile", isCorrect: true },
      { id: "p6", number: 6, level: "profile", isCorrect: false },
      { id: "p8", number: 8, level: "profile", isCorrect: true },
      { id: "b1", number: 1, level: "base", isCorrect: true },
      { id: "b2", number: 2, level: "base", isCorrect: true }
    ];
  });

  const [trialHistory, setTrialHistory] = useState<{ id: string; date: string; level: 'profile' | 'base'; score: number; total: number; correct: number }[]>(() => {
    const saved = localStorage.getItem('ege_master_trials');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: "tr1", date: "12 мая 2026", level: "profile", score: 52, total: 12, correct: 6 },
      { id: "tr2", date: "24 мая 2026", level: "profile", score: 61, total: 12, correct: 8 },
      { id: "tr3", date: "08 июня 2026", level: "profile", score: 78, total: 12, correct: 10 }
    ];
  });

  const [bookmarkedTasks, setBookmarkedTasks] = useState<string[]>(() => {
    const saved = localStorage.getItem('ege_master_bookmarks');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return ["p3", "p12"];
  });

  // Save changes
  useEffect(() => {
    localStorage.setItem('ege_master_user', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    localStorage.setItem('ege_master_solved', JSON.stringify(solvedHistory));
  }, [solvedHistory]);

  useEffect(() => {
    localStorage.setItem('ege_master_trials', JSON.stringify(trialHistory));
  }, [trialHistory]);

  useEffect(() => {
    localStorage.setItem('ege_master_bookmarks', JSON.stringify(bookmarkedTasks));
  }, [bookmarkedTasks]);

  // При загрузке страницы проверяем, нет ли уже действующей сессии ученика
  // (отдельная cookie от учительской, выставляется через /api/student-auth/login) —
  // если есть, сразу открываем его кабинет.
  useEffect(() => {
    fetch('/api/student-auth/me', { credentials: 'include' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data?.student) {
          setIsTeacher(false);
          setCurrentStudentId(data.student.id);
          setUser(prev => ({ ...prev, name: data.student.name, isLoggedIn: true }));
          setCurrentView('dashboard');
          fetchStudentDB();
        }
      })
      .catch(() => {});
  }, []);

  // Keep active user identity details matched with active login or link sId
  useEffect(() => {
    if (currentStudentId) {
      setIsTeacher(false);
      if (students.length > 0) {
        const activeS = students.find(s => s.id === currentStudentId);
        if (activeS) {
          setUser({ name: activeS.name, isLoggedIn: true, level: "profile", streak: 7 });
        }
      }
    } else if (isTeacher) {
      setUser({ name: "Владислав", isLoggedIn: true, level: "profile", streak: 8 });
    }
  }, [isTeacher, currentStudentId, students]);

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
  }) => {
    try {
      const res = await fetch('/api/assignments', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify(payload)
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
  const [currentView, setCurrentView] = useState<'landing' | 'dashboard' | 'catalog' | 'simulator' | 'taskEditor' | 'materials' | 'uploads'>('landing');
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
    for (let i = 1; i <= 19; i++) {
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
    triggerNotification(`Случайный вариант ЕГЭ (${levelVal === 'profile' ? 'задачи 1-19' : 'задачи 1-5'}) собран!`);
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

    // Record to persistent solvedHistory if not already successfully solved today
    setSolvedHistory(prev => {
      // Prevent duplicate successful counts
      const alreadySolved = prev.some(h => h.id === taskId && h.isCorrect);
      if (alreadySolved && !isCorrect) return prev; // keep the positive score
      return [
        ...prev.filter(item => item.id !== taskId || item.isCorrect), // remove stale record
        { id: taskId, number: task.number, level: user.level, isCorrect }
      ];
    });

    triggerNotification(isCorrect ? "Ответ правильный! Отличная работа." : "Неверный ответ. Ознакомься с решением ниже.");
  };

  const handleSelfGradePart2 = (taskId: string, score: number) => {
    setPart2SelfGrades(prev => ({ ...prev, [taskId]: score }));
    const task = examTasks.find(t => t.id === taskId);
    if (!task) return;

    // Save part2 grade into solved history
    setSolvedHistory(prev => [
      ...prev.filter(item => item.id !== taskId),
      { id: taskId, number: task.number, level: user.level, isCorrect: score > 0, isPart2: true, pointsEarned: score }
    ]);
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

    // Write to trialHistory
    const isExamMode = simulatorMode === 'exam';
    if (isExamMode) {
      setTrialHistory(prev => [
        ...prev,
        {
          id: `tr_${Date.now()}`,
          date: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }),
          level: user.level,
          score: finalTestScore,
          total: examTasks.length,
          correct: correctCount
        }
      ]);
      // Increment user streak on exams completed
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
  const correctUniqueSolvedCount = new Set(
    solvedHistory
      .filter(item => item.level === user.level && item.isCorrect)
      .map(item => item.id)
  ).size;

  const totalLevelTasksCount = levelTasks.length;
  const completionPercentage = totalLevelTasksCount > 0 
    ? Math.round((correctUniqueSolvedCount / totalLevelTasksCount) * 100) 
    : 0;

  // Weakest topics based on solving mistakes
  const getWeakTopics = () => {
    const topicStats: Record<string, { totalAttempts: number; failures: number; label: string; num: number }> = {};
    
    // Aggregate status from current level
    levelTasks.forEach(task => {
      topicStats[task.id] = {
        totalAttempts: 0,
        failures: 0,
        label: task.title,
        num: task.number
      };
    });

    solvedHistory.forEach(item => {
      if (item.level === user.level && topicStats[item.id]) {
        topicStats[item.id].totalAttempts++;
        if (!item.isCorrect) {
          topicStats[item.id].failures++;
        }
      }
    });

    return Object.entries(topicStats)
      .map(([id, stats]) => ({
        id,
        num: stats.num,
        title: stats.label,
        // If never tried, density is considered medium. If failed, higher density.
        errorRate: stats.totalAttempts > 0 ? (stats.failures / stats.totalAttempts) : 0
      }))
      .sort((a, b) => b.errorRate - a.errorRate)
      .slice(0, 3);
  };

  const weakTopics = getWeakTopics();

  // Predicted Grade Text / Score Indicator
  const predictedScoreDisplay = user.level === 'profile' 
    ? (trialHistory.length > 0 ? trialHistory[trialHistory.length - 1].score : 52) 
    : (trialHistory.length > 0 ? trialHistory[trialHistory.length - 1].score : 4);


  return {
    tasksList, setTasksList, bankSize, setBankSize,
    students, setStudents, assignments, setAssignments,
    groups, setGroups, isTeacher, setIsTeacher,
    currentStudentId, setCurrentStudentId, activeAssignmentId, setActiveAssignmentId,
    revealedCredentials, setRevealedCredentials, user, setUser,
    solvedHistory, setSolvedHistory, trialHistory, setTrialHistory,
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
    handleRemoveAssignment, initiateAssignmentSimulator, triggerNotification, formatTime,
    handleAuthSubmit, handleLogout, checkTeaserAnswer, toggleBookmark,
    initiateSimulator, generateCustomVariant, generateMixedRandomSet, startCellPractice,
    submitAnswer, handleSelfGradePart2, simulateFileUpload, finishExam,
    handleExitSimulator, resetSimulator, levelTasks, correctUniqueSolvedCount,
    totalLevelTasksCount, completionPercentage, getWeakTopics, weakTopics,
    predictedScoreDisplay

  };
}
