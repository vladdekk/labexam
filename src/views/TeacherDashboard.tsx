import React, { useState, useMemo } from 'react';
import { CheckIcon, Clock, Sliders, User } from 'lucide-react';
import { useApp } from '../state/AppContext';

interface StudentUpload {
  id: string;
  category: string;
  title: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

const UPLOAD_CATEGORY_LABEL: Record<string, string> = { note: 'Конспект', homework: 'Домашняя работа' };

function formatUploadSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatUploadDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const TeacherDashboard: React.FC = () => {
  // Загрузки ученика (конспекты/домашка) — подгружаются точечно по клику на "Файлы",
  // а не разом для всех, чтобы не делать N запросов при каждой отрисовке списка.
  const [expandedUploads, setExpandedUploads] = useState<Record<string, StudentUpload[]>>({});
  const [loadingUploadsFor, setLoadingUploadsFor] = useState<string | null>(null);

  // Способ сдачи новой работы — влияет на то, что показывает форма конструктора ниже.
  const [assignSubmissionMode, setAssignSubmissionMode] = useState<'tasks' | 'file'>('tasks');
  // Необязательный файл от учителя, который прикладывается к создаваемой работе.
  const [assignAttachment, setAssignAttachment] = useState<File | null>(null);

  // Работы "на проверке" — какая сейчас раскрыта, и черновик оценки/комментария по ней.
  const [reviewingAssignmentId, setReviewingAssignmentId] = useState<string | null>(null);
  const [reviewScore, setReviewScore] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewFile, setReviewFile] = useState<StudentUpload | null>(null);
  // Файл с проверенной работой, который учитель отправляет ученику вместе с оценкой.
  const [reviewAttachment, setReviewAttachment] = useState<File | null>(null);

  const openReview = async (ass: any) => {
    if (reviewingAssignmentId === ass.id) {
      setReviewingAssignmentId(null);
      return;
    }
    setReviewingAssignmentId(ass.id);
    setReviewScore(String(ass.score || ''));
    setReviewFeedback(ass.teacherFeedback || '');
    setReviewFile(null);
    setReviewAttachment(null);
    if (ass.submissionMode === 'file') {
      const res = await fetch(`/api/students/${ass.studentId}/uploads`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const file = (data.uploads || []).find((u: StudentUpload & { assignmentId?: string }) => (u as any).assignmentId === ass.id);
        setReviewFile(file || null);
      }
    }
  };

  const submitReview = async (id: string) => {
    const score = Number(reviewScore);
    if (Number.isNaN(score)) {
      triggerNotification('Введите числовую оценку');
      return;
    }
    const ok = await handleReviewAssignment(id, { score, teacherFeedback: reviewFeedback, attachment: reviewAttachment });
    if (ok) {
      setReviewingAssignmentId(null);
      setReviewAttachment(null);
    }
  };

  const toggleStudentUploads = async (studentId: string) => {
    if (studentId in expandedUploads) {
      setExpandedUploads(prev => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      return;
    }

    setLoadingUploadsFor(studentId);
    try {
      const res = await fetch(`/api/students/${studentId}/uploads`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setExpandedUploads(prev => ({ ...prev, [studentId]: data.uploads || [] }));
      }
    } finally {
      setLoadingUploadsFor(null);
    }
  };

  const {
    tasksList,
    students,
    assignments,
    groups,
    revealedCredentials,
    setRevealedCredentials,
    user,
    setCurrentView,
    handleAddCustomTasks,
    handleEnrollStudent,
    handleResetStudentPassword,
    handleSetStudentGroup,
    handleCreateGroup,
    handleRenameGroup,
    handleDeleteGroup,
    handleRemoveStudent,
    handleAssignWork,
    handleRemoveAssignment,
    handleReviewAssignment,
    triggerNotification,
  } = useApp();

  // Список задач для чекбоксов при выдаче ДЗ — банк уже перевалил за 2000 задач,
  // без мемоизации этот .filter().map() пересчитывался (и пересоздавал ~1000+
  // DOM-элементов) на КАЖДЫЙ ре-рендер компонента, включая каждую напечатанную
  // букву в комментарии к проверке домашки чуть ниже на этой же странице —
  // отсюда и подвисания при наборе текста.
  // Тот же повод: было tasksList.find(...) на каждую задачу раскрытой карточки
  // проверки, пересчитывалось на каждую напечатанную букву — O(n) на 2000+ задач
  // за один проход. Map строится только когда реально меняется банк задач.
  const tasksById = useMemo(
    () => new Map(tasksList.map(t => [t.id, t])),
    [tasksList]
  );
  const assignableTaskCount = useMemo(
    () => tasksList.filter(t => t.level === user.level).length,
    [tasksList, user.level]
  );
  const assignableTaskCheckboxes = useMemo(
    () => tasksList.filter(t => t.level === user.level).map(task => (
      <label key={task.id} className="flex items-start gap-3 p-2 border border-slate-100 bg-white hover:border-slate-200 rounded-xl cursor-pointer text-xs transition duration-100">
        <input type="checkbox" id={`assign-task-${task.id}`} className="rounded border-slate-300 mt-0.5 cursor-pointer" />
        <div className="space-y-0.5 select-none text-left">
          <span className="font-bold text-slate-950">№{task.number}. {task.title}</span>
          <span className="mx-2 bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-600 uppercase">{task.difficulty}</span>
          <p className="text-slate-500 font-sans tracking-tight mt-1 leading-normal line-clamp-1">{task.question}</p>
        </div>
      </label>
    )),
    [tasksList, user.level]
  );

  return (
              <>
                {/* Greeting banner for Teacher */}
                <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-6 rounded-3xl text-white flex items-center justify-between flex-wrap gap-4 border border-indigo-900/40">
                  <div className="space-y-1 text-left">
                    <span className="px-2.5 py-0.5 bg-indigo-500 text-indigo-50 font-black text-[10px] rounded-full uppercase leading-none border border-indigo-400">
                      Личный кабинет куратора
                    </span>
                    <h2 className="text-2xl font-black flex items-center gap-2 mt-4 text-white font-sans">
                      С возвращением, {user.name}! 🎓
                    </h2>
                    <p className="text-slate-300 text-xs tracking-wide">Управляйте базой учеников, выдавайте домашние задания, тренировки и пробники.</p>
                  </div>
                  <div className="bg-white/10 p-3 rounded-2xl text-center border border-white/10 md:block hidden font-sans">
                    <p className="text-[10px] text-slate-300 uppercase font-bold tracking-wider leading-none">Группа зачислена</p>
                    <p className="text-base font-black text-white mt-1.5 font-sans">{students.length} активных учеников</p>
                  </div>
                </div>
                <div className="bg-white/10 p-3 rounded-2xl text-center border border-white/10 md:block hidden font-sans">
                    <p className="text-[10px] text-slate-300 uppercase font-bold tracking-wider leading-none">Группа зачислена</p>
                    <p className="text-base font-black text-white mt-1.5 font-sans">{students.length} активных учеников</p>
                  </div>
            

                <div className="flex justify-end gap-2">
  <button
    onClick={() => setCurrentView('taskEditor')}
    className="px-4 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
  >
    Редактор базы задач
  </button>
  <button
    onClick={() => setCurrentView('materials')}
    className="px-4 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
  >
    Материалы
  </button>
</div>

               
                {/* Student Registry Panel */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left space-y-4 font-sans">
                    <div className="border-b border-slate-150 pb-3">
                      <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5 font-sans">
                        <User className="h-4.5 w-4.5 text-indigo-550" />
                        Учебная группа учеников ({students.length})
                      </h3>
                      <p className="text-[11px] text-slate-400">Зарегистрируйте учеников — каждый получает свой логин и пароль для входа</p>
                    </div>

                    {/* Group management */}
                    <div className="border border-slate-150 rounded-xl p-3 space-y-2 bg-slate-50/30">
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Группы</p>
                      <div className="space-y-1.5">
                        {groups.map(g => (
                          <div key={g.id} className="flex items-center justify-between gap-1.5 bg-white border border-slate-150 rounded-lg px-2.5 py-1.5">
                            <span className="text-xs font-bold text-slate-800 truncate">{g.name}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[9.5px] text-slate-400">{g.studentCount ?? 0} чел.</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = window.prompt("Новое название группы:", g.name);
                                  if (next && next.trim()) handleRenameGroup(g.id, next.trim());
                                }}
                                className="p-1 text-slate-400 hover:text-indigo-600"
                                title="Переименовать"
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGroup(g.id)}
                                className="p-1 text-slate-400 hover:text-rose-500"
                                title="Удалить"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const formData = new FormData(e.currentTarget);
                          const gName = formData.get('groupName') as string;
                          if (gName && gName.trim()) {
                            handleCreateGroup(gName.trim());
                            e.currentTarget.reset();
                          }
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          name="groupName"
                          placeholder="Напр. Профиль-11А"
                          className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none font-medium"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-[10px] rounded-lg cursor-pointer"
                        >
                          + группа
                        </button>
                      </form>
                    </div>

                    {/* Form to enroll a new student */}
                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        const sName = formData.get('studentName') as string;
                        if (sName && sName.trim() !== '') {
                          handleEnrollStudent(sName);
                          e.currentTarget.reset();
                        }
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input 
                        type="text" 
                        name="studentName"
                        placeholder="Напр. Егор Смирнов"
                        className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none font-medium"
                      />
                      <button 
                        type="submit"
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-550 text-white font-extrabold text-xs rounded-xl cursor-pointer"
                      >
                        Зачислить
                      </button>
                    </form>

                    {/* Student List Grid */}
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1 font-sans">
                      {students.length === 0 ? (
                        <p className="text-[11.5px] text-slate-400 text-center py-4">Список пуст. Добавьте своего первого ученика.</p>
                      ) : (
                        students.map(student => {
                          const pendingCt = assignments.filter(a => a.studentId === student.id && !a.completed).length;
                          const doneCt = assignments.filter(a => a.studentId === student.id && a.completed).length;
                          const creds = revealedCredentials[student.id];
                          return (
                            <div key={student.id} className="p-3 border border-slate-100 rounded-xl hover:border-slate-200 transition space-y-2 bg-slate-50/20 text-left">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="font-bold text-xs text-slate-900 font-sans">{student.name}</span>
                                  <p className="text-[9px] text-slate-400 mt-1">В процессе: {pendingCt} | Сдано: {doneCt}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <select
                                    value={student.groupId || ''}
                                    onChange={(e) => handleSetStudentGroup(student.id, e.target.value || null)}
                                    className="px-1.5 py-1 text-[10px] font-bold border border-slate-200 rounded-lg bg-white max-w-[90px]"
                                    title="Группа"
                                  >
                                    <option value="">Без группы</option>
                                    {groups.map(g => (
                                      <option key={g.id} value={g.id}>{g.name}</option>
                                    ))}
                                  </select>
                                  <button
                                    onClick={() => handleResetStudentPassword(student.id)}
                                    className="p-1 px-2 border hover:bg-slate-100 text-slate-600 font-bold text-[9.5px] rounded-lg transition"
                                    title="Сбросить пароль"
                                  >
                                    Пароль ↻
                                  </button>
                                  <button
                                    onClick={() => toggleStudentUploads(student.id)}
                                    className="p-1 px-2 border hover:bg-slate-100 text-slate-600 font-bold text-[9.5px] rounded-lg transition"
                                    title="Конспекты и домашние работы ученика"
                                  >
                                    {loadingUploadsFor === student.id ? '...' : `Файлы${student.id in expandedUploads ? ` (${expandedUploads[student.id].length})` : ''}`}
                                  </button>
                                  <button
                                    onClick={() => handleRemoveStudent(student.id)}
                                    className="p-1 text-slate-400 hover:text-rose-500 font-sans text-xs ml-1 font-bold"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                              {student.id in expandedUploads && (
                                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                                  {expandedUploads[student.id].length === 0 ? (
                                    <p className="text-[10px] text-slate-400">Ученик пока ничего не загрузил</p>
                                  ) : (
                                    expandedUploads[student.id].map(u => (
                                      <div key={u.id} className="flex items-center justify-between gap-2 bg-white border border-slate-100 rounded-lg px-2.5 py-1.5">
                                        <div className="min-w-0 flex items-center gap-1.5">
                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 text-[9px] font-bold rounded uppercase shrink-0">
                                            {UPLOAD_CATEGORY_LABEL[u.category] || u.category}
                                          </span>
                                          <span className="text-[10.5px] font-semibold text-slate-800 truncate">{u.title}</span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="text-[9px] text-slate-400">{formatUploadSize(u.size)} · {formatUploadDate(u.uploadedAt)}</span>
                                          <a
                                            href={`/api/students/${student.id}/uploads/${u.id}/download`}
                                            className="px-2 py-1 text-[9.5px] font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
                                          >
                                            Скачать
                                          </a>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                              {creds && (
                                <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                                  <p className="text-[10px] text-amber-800 font-semibold">
                                    Логин: <span className="font-mono">{creds.username}</span> · Пароль: <span className="font-mono">{creds.password}</span> — сохрани сейчас
                                  </p>
                                  <button
                                    onClick={() => setRevealedCredentials(prev => {
                                      const next = { ...prev };
                                      delete next[student.id];
                                      return next;
                                    })}
                                    className="text-amber-600 hover:text-amber-900 text-xs font-bold shrink-0"
                                  >
                                    ✕
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                {/* Assignment Constructor Form ("Выдать новую работу") */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left space-y-4">
                  <div className="border-b border-slate-150 pb-3">
                    <h3 className="font-extrabold text-slate-955 text-base flex items-center gap-1.5 font-sans font-sans">
                      <Sliders className="h-5 w-5 text-indigo-600" />
                      Выдача домашней работы или пробного варианта
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-sans">Выберите получателей, укажите срок сдачи и выберите задачи прямо из банка данных ниже</p>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const title = formData.get('title') as string;
                      const description = formData.get('description') as string;
                      const type = formData.get('type') as any;
                      const deadline = formData.get('deadline') as string;

                      // Gather values from selected students checkboxes
                      const chosenStudents: string[] = [];
                      students.forEach(s => {
                        const el = document.getElementById(`assign-student-${s.id}`) as HTMLInputElement;
                        if (el && el.checked) chosenStudents.push(s.id);
                      });

                      // Gather selected tasks checkboxes (только для режима "Задачи из банка")
                      const chosenTasks: string[] = [];
                      if (assignSubmissionMode === 'tasks') {
                        tasksList.forEach(t => {
                          const el = document.getElementById(`assign-task-${t.id}`) as HTMLInputElement;
                          if (el && el.checked) chosenTasks.push(t.id);
                        });
                      }

                      if (chosenStudents.length === 0) {
                        triggerNotification("Ошибка: Выберите по крайней мере одного ученика!");
                        return;
                      }
                      if (assignSubmissionMode === 'tasks' && chosenTasks.length === 0) {
                        triggerNotification("Ошибка: Отметьте задачи для выдачи!");
                        return;
                      }
                      if (assignSubmissionMode === 'file' && !description.trim()) {
                        triggerNotification("Ошибка: Опишите, что нужно сдать!");
                        return;
                      }

                      const ok = await handleAssignWork({
                        studentIds: chosenStudents,
                        title,
                        description,
                        type,
                        taskIds: chosenTasks,
                        deadline,
                        submissionMode: assignSubmissionMode,
                        attachment: assignAttachment,
                      });

                      if (ok) {
                        e.currentTarget.reset();
                        setAssignSubmissionMode('tasks');
                        setAssignAttachment(null);
                        // Uncheck select inputs
                        students.forEach(s => {
                          const el = document.getElementById(`assign-student-${s.id}`) as HTMLInputElement;
                          if (el) el.checked = false;
                        });
                        tasksList.forEach(t => {
                          const el = document.getElementById(`assign-task-${t.id}`) as HTMLInputElement;
                          if (el) el.checked = false;
                        });
                      }
                    }}
                    className="space-y-6 font-sans font-sans"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 block">Название работы</label>
                        <input 
                          type="text" 
                          name="title" 
                          placeholder="Домашняя работа №3: Планиметрия" 
                          required 
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 block">Тип работы</label>
                        <select name="type" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none cursor-pointer">
                          <option value="homework">Домашнее задание</option>
                          <option value="mock">Реальный пробный ЕГЭ</option>
                          <option value="practice">Тренировочная работа</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 block">Срок сдачи (Дедлайн)</label>
                        <input 
                          type="date" 
                          name="deadline" 
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none font-medium cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-slate-400 block">Способ сдачи</label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={`flex items-center gap-2 p-2.5 border rounded-xl text-xs font-bold cursor-pointer ${assignSubmissionMode === 'tasks' ? 'border-indigo-500 bg-indigo-50/50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>
                          <input
                            type="radio"
                            name="submissionModeRadio"
                            checked={assignSubmissionMode === 'tasks'}
                            onChange={() => setAssignSubmissionMode('tasks')}
                          />
                          Задачи из банка
                        </label>
                        <label className={`flex items-center gap-2 p-2.5 border rounded-xl text-xs font-bold cursor-pointer ${assignSubmissionMode === 'file' ? 'border-indigo-500 bg-indigo-50/50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>
                          <input
                            type="radio"
                            name="submissionModeRadio"
                            checked={assignSubmissionMode === 'file'}
                            onChange={() => setAssignSubmissionMode('file')}
                          />
                          Файл от ученика
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-400 block">
                        {assignSubmissionMode === 'file' ? 'Задание для ученика (что сделать и сдать файлом)' : 'Описание / Пояснения к работе'}
                      </label>
                      <input
                        type="text"
                        name="description"
                        required={assignSubmissionMode === 'file'}
                        placeholder={assignSubmissionMode === 'file'
                          ? 'Реши №5-10 из учебника на стр. 42, сфотографируй решение и загрузи сюда.'
                          : 'Все задания выполнить с кратким обоснованием на листах-черновиках.'}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none font-medium"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-400 block">Приложить файл к заданию (необязательно)</label>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/heic,image/webp,.doc,.docx"
                        onChange={(e) => setAssignAttachment(e.target.files?.[0] || null)}
                        className="w-full text-xs"
                      />
                      <p className="text-[10px] text-slate-400">Например, скан листа с условиями. PDF, фото или Word, до 50 МБ.</p>
                    </div>

                    {/* Checkbox selector column: Student Select Panel AND Task Select Panel */}
                    <div className={`grid grid-cols-1 gap-6 items-start font-sans ${assignSubmissionMode === 'tasks' ? 'lg:grid-cols-12' : ''}`}>

                      {/* Left: Students checkboxes */}
                      <div className={`${assignSubmissionMode === 'tasks' ? 'lg:col-span-4' : ''} border border-slate-150 p-4 rounded-xl bg-slate-50/20 text-left space-y-2`}>
                        <p className="text-xs font-black uppercase text-slate-400 tracking-wider">Кому выдать:</p>
                        {students.length === 0 ? (
                          <p className="text-[11px] text-slate-400 font-sans">Зачислите учеников в группу.</p>
                        ) : (
                          <div className="space-y-1 max-h-48 overflow-y-auto pt-1 pr-1">
                            {students.map(s => (
                              <label key={s.id} className="flex items-center gap-2 cursor-pointer p-1.5 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-800">
                                <input type="checkbox" id={`assign-student-${s.id}`} className="rounded border-slate-200 cursor-pointer" />
                                <span>{s.name}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right: Tasks Selector checkboxes with quick details — только в режиме "Задачи из банка" */}
                      {assignSubmissionMode === 'tasks' && (
                        <div className="lg:col-span-8 border border-slate-150 p-4 rounded-xl bg-slate-50/20 text-left space-y-2">
                          <div className="flex justify-between items-center bg-slate-100 p-2 rounded-lg mb-2">
                            <p className="text-xs font-black uppercase text-slate-400 tracking-wider leading-none">Отметьте задачи ({assignableTaskCount}):</p>
                            <span className="text-[10px] text-indigo-700 font-bold">Уровень: {user.level === 'profile' ? 'Профиль' : 'База'}</span>
                          </div>
                          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                            {assignableTaskCheckboxes}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-550 text-white font-extrabold text-[11px] tracking-wider uppercase rounded-2xl shadow transition-all cursor-pointer font-sans"
                    >
                      Назначить и отправить работы ученикам 🚀
                    </button>
                  </form>
                </div>

                {/* Tracking current active assignments list */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left space-y-4">
                  <div className="border-b border-slate-150 pb-2">
                    <h3 className="font-extrabold text-slate-955 text-sm font-sans font-sans">Выданные активные работы и статус выполнения</h3>
                    <p className="text-xs text-slate-500 font-sans">Мониторинг статуса выполнения выданных домашних работ по группе учеников</p>
                  </div>
                  <div className="space-y-2">
                    {assignments.length === 0 ? (
                      <p className="text-slate-400 text-xs py-4 text-center">Вы еще не назначали домашних работ.</p>
                    ) : (
                      <div className="overflow-x-auto font-sans">
                        <table className="w-full text-left text-xs text-slate-750 min-w-[500px]">
                          <thead>
                            <tr className="bg-slate-50 text-slate-400 font-black uppercase text-[10px] tracking-wider border-b border-slate-100">
                              <th className="py-2.5 px-3">Ученик</th>
                              <th className="py-2.5 px-2 font-sans">Работа</th>
                              <th className="py-2.5 px-2">Тип</th>
                              <th className="py-2.5 px-2 font-sans">Статус</th>
                              <th className="py-2.5 px-2 font-sans font-sans">Оценка / Баллы</th>
                              <th className="py-2.5 px-2 text-right">Управление</th>
                            </tr>
                          </thead>
                          <tbody>
                            {assignments.map(ass => {
                              const stud = students.find(s => s.id === ass.studentId);
                              const awaitingReview = ass.completed && !ass.reviewed;
                              return (
                                <React.Fragment key={ass.id}>
                                <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="py-3 px-3 font-bold text-slate-900">{stud ? stud.name : 'Исключен'}</td>
                                  <td className="py-3 px-2 font-semibold text-slate-800">
                                    {ass.title}
                                    <span className="block text-[9px] text-slate-400 font-normal uppercase">
                                      {ass.submissionMode === 'file' ? 'Файл от ученика' : 'Задачи из банка'}
                                    </span>
                                    {ass.attachmentOriginalName && (
                                      <a
                                        href={`/api/assignments/${ass.id}/attachment`}
                                        className="text-[9px] text-indigo-600 hover:text-indigo-800 font-bold"
                                      >
                                        📎 {ass.attachmentOriginalName}
                                      </a>
                                    )}
                                  </td>
                                  <td className="py-3 px-2">
                                    <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600 uppercase">
                                      {ass.type === 'homework' ? 'Домашка' : ass.type === 'mock' ? 'Пробник' : 'Тренировка'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-2">
                                    {!ass.completed ? (
                                      <span className="text-amber-600 font-bold flex items-center gap-1 font-sans">
                                        <Clock className="h-3.5 w-3.5 text-amber-500 animate-pulse" /> В процессе
                                      </span>
                                    ) : ass.reviewed ? (
                                      <span className="text-emerald-600 font-bold flex items-center gap-1 font-sans">
                                        <CheckIcon className="h-3.5 w-3.5 text-emerald-500" /> Проверено
                                      </span>
                                    ) : (
                                      <span className="text-indigo-600 font-bold flex items-center gap-1 font-sans">
                                        <Clock className="h-3.5 w-3.5 text-indigo-500" /> На проверке
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-2">
                                    {ass.completed ? (
                                      <span className="font-extrabold text-indigo-750 font-sans">
                                        {ass.score} {user.level === 'profile' ? 'б.' : 'из 5'}
                                        {ass.maxPoints > 0 && (
                                          <span className="text-[10px] text-slate-400 font-normal ml-1">({ass.pointsEarned || 0} баллов)</span>
                                        )}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-2 text-right space-x-1.5 whitespace-nowrap">
                                    {awaitingReview && (
                                      <button
                                        onClick={() => openReview(ass)}
                                        className="text-indigo-600 hover:text-indigo-800 font-bold bg-indigo-50 px-2 py-1 rounded hover:bg-indigo-100 transition text-[10px] cursor-pointer"
                                      >
                                        {reviewingAssignmentId === ass.id ? 'СВЕРНУТЬ' : 'ПРОВЕРИТЬ'}
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleRemoveAssignment(ass.id)}
                                      className="text-rose-500 hover:text-rose-700 font-bold bg-rose-50 px-2 py-1 rounded hover:bg-rose-100 transition text-[10px] cursor-pointer"
                                    >
                                      ОТОЗВАТЬ
                                    </button>
                                  </td>
                                </tr>
                                {reviewingAssignmentId === ass.id && (
                                  <tr className="bg-slate-50/60 border-b border-slate-100">
                                    <td colSpan={6} className="p-4">
                                      <div className="space-y-3">
                                        {ass.submissionMode === 'file' ? (
                                          reviewFile ? (
                                            <div className="flex items-center justify-between gap-2 bg-white border border-slate-150 rounded-lg px-3 py-2">
                                              <span className="text-xs font-semibold text-slate-800 truncate">{(reviewFile as any).title}</span>
                                              <a
                                                href={`/api/students/${ass.studentId}/uploads/${reviewFile.id}/download`}
                                                className="px-2.5 py-1 text-[10px] font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0"
                                              >
                                                Скачать файл
                                              </a>
                                            </div>
                                          ) : (
                                            <p className="text-xs text-slate-400">Загрузка файла...</p>
                                          )
                                        ) : (
                                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                            {ass.taskIds.map((taskId: string) => {
                                              const task = tasksById.get(taskId);
                                              const state = ass.taskStates[taskId];
                                              if (!task) return null;
                                              return (
                                                <div key={taskId} className="bg-white border border-slate-150 rounded-lg px-3 py-2 text-xs space-y-1">
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-slate-800">№{task.number}. {task.title}</span>
                                                    {state?.isCorrect ? (
                                                      <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">Верно</span>
                                                    ) : (
                                                      <span className="text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded text-[10px]">Неверно</span>
                                                    )}
                                                  </div>
                                                  <p className="text-slate-500">
                                                    Ответ ученика: <span className="font-mono text-slate-700">{state?.studentAnswer || '—'}</span>
                                                    {!state?.isPart2 && <span className="text-slate-400"> (правильный: <span className="font-mono">{task.correctAnswer}</span>)</span>}
                                                  </p>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}

                                        <div className="space-y-1">
                                          <label className="text-[10px] font-black uppercase text-slate-400 block">
                                            Файл с проверенной работой (необязательно)
                                          </label>
                                          <input
                                            type="file"
                                            accept="application/pdf,image/jpeg,image/png,image/heic,image/webp,.doc,.docx"
                                            onChange={(e) => setReviewAttachment(e.target.files?.[0] || null)}
                                            className="w-full text-xs"
                                          />
                                          {ass.reviewAttachmentOriginalName && !reviewAttachment && (
                                            <p className="text-[10px] text-slate-400">
                                              Уже отправлено: {ass.reviewAttachmentOriginalName} — выбери новый файл, чтобы заменить.
                                            </p>
                                          )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                                          <div className="space-y-1">
                                            <label className="text-[10px] font-black uppercase text-slate-400 block">Оценка</label>
                                            <input
                                              type="number"
                                              value={reviewScore}
                                              onChange={(e) => setReviewScore(e.target.value)}
                                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                                            />
                                          </div>
                                          <div className="sm:col-span-2 space-y-1">
                                            <label className="text-[10px] font-black uppercase text-slate-400 block">Комментарий ученику</label>
                                            <input
                                              type="text"
                                              value={reviewFeedback}
                                              onChange={(e) => setReviewFeedback(e.target.value)}
                                              placeholder="Молодец, но проверь знаки в №7"
                                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                                            />
                                          </div>
                                          <button
                                            onClick={() => submitReview(ass.id)}
                                            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[11px] rounded-lg"
                                          >
                                            Сохранить проверку
                                          </button>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </>
  );
};
