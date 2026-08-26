/**
 * Вкладка ученика "Домашние задания" — заменяет собой блок, который раньше
 * жил прямо на дашборде. Ничего не исчезает после сдачи: три группы
 * (Предстоит / На проверке / Проверено) — так по списку видна динамика.
 */
import React, { useState } from 'react';
import { FileText, Clock, CheckIcon, UploadCloud } from 'lucide-react';
import { useApp } from '../state/AppContext';

export const StudentAssignmentsView: React.FC = () => {
  const {
    assignments,
    currentStudentId,
    tasksList,
    user,
    setActiveAssignmentId,
    setExamTasks,
    setCheckedAnswers,
    setPart2SelfGrades,
    setShowExamFinishSummary,
    setTempSummaryStats,
    setCurrentView,
    initiateAssignmentSimulator,
    triggerNotification,
    fetchStudentDB,
  } = useApp();

  const [uploadFiles, setUploadFiles] = useState<Record<string, File | null>>({});
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);

  const mine = assignments.filter((a: any) => a.studentId === currentStudentId);
  const pending = mine.filter((a: any) => !a.completed);
  const awaitingReview = mine.filter((a: any) => a.completed && !a.reviewed);
  const reviewed = mine.filter((a: any) => a.completed && a.reviewed);

  const submitFile = async (assignmentId: string) => {
    const file = uploadFiles[assignmentId];
    if (!file) {
      triggerNotification('Выбери файл для сдачи');
      return;
    }
    setUploadingFor(assignmentId);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'homework');
      formData.append('assignmentId', assignmentId);
      const res = await fetch('/api/student/uploads', { method: 'POST', credentials: 'include', body: formData });
      if (res.ok) {
        triggerNotification('Работа сдана, ждём проверки учителя');
        setUploadFiles(prev => ({ ...prev, [assignmentId]: null }));
        fetchStudentDB();
      } else {
        const err = await res.json();
        triggerNotification(err.error || 'Не удалось сдать работу');
      }
    } catch {
      triggerNotification('Ошибка связи с сервером при сдаче работы');
    } finally {
      setUploadingFor(null);
    }
  };

  // Открыть разбор старой (уже сданной task-режим) работы — восстанавливаем
  // per-task результаты из сохранённых assign.taskStates, а не из живой сессии
  // решения (которой для старой работы уже нет — раньше из-за этого разбор
  // всегда показывал всё красным).
  const openReview = (assign: any) => {
    const checked: Record<string, { checked: boolean; isCorrect: boolean }> = {};
    const part2Grades: Record<string, number> = {};
    Object.entries(assign.taskStates || {}).forEach(([taskId, state]: [string, any]) => {
      if (state.isPart2) part2Grades[taskId] = state.pointsEarned;
      else checked[taskId] = { checked: true, isCorrect: state.isCorrect };
    });

    const matched = tasksList.filter((t: any) => assign.taskIds.includes(t.id));
    let correctCount = 0;
    let incorrectCount = 0;
    matched.forEach((t: any) => {
      const state = assign.taskStates[t.id];
      const passed = state?.isPart2 ? (state.pointsEarned || 0) > 0 : !!state?.isCorrect;
      if (passed) correctCount++; else incorrectCount++;
    });

    setCheckedAnswers(checked);
    setPart2SelfGrades(part2Grades);
    setActiveAssignmentId(assign.id);
    setExamTasks(matched);
    setTempSummaryStats({
      score: assign.score,
      correctCount,
      incorrectCount,
      totalPoints: assign.pointsEarned,
    });
    setShowExamFinishSummary(true);
    setCurrentView('simulator');
  };

  const typeBadge = (type: string) => (
    <span className={`px-2.5 py-0.5 font-extrabold text-[10px] rounded-full uppercase border ${
      type === 'mock' ? 'bg-orange-50 text-orange-700 border-orange-100' :
      type === 'homework' ? 'bg-indigo-50 text-indigo-750 border-indigo-100' :
      'bg-emerald-50 text-emerald-700 border-emerald-100'
    }`}>
      {type === 'mock' ? 'Пробный экзамен' : type === 'homework' ? 'Домашка' : 'Тренировка'}
    </span>
  );

  return (
    <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 text-left space-y-8">
      <div className="flex items-center gap-2.5">
        <FileText className="h-6 w-6 text-indigo-500" />
        <div>
          <h1 className="text-xl font-black text-slate-900">Домашние задания</h1>
          <p className="text-xs text-slate-500">Всё, что тебе назначил учитель — от старта до проверки</p>
        </div>
      </div>

      {/* Предстоит выполнить */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider">Предстоит выполнить</h2>
        {pending.length === 0 ? (
          <div className="p-8 text-center border border-dashed rounded-2xl bg-slate-50/50">
            <p className="text-xs text-slate-500 font-semibold">Ура! На данный момент нет невыполненных домашних заданий.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pending.map((assign: any) => (
              <div key={assign.id} className="border border-slate-155 p-5 rounded-2xl bg-white hover:border-indigo-300 transition duration-150 shadow-sm flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex justify-between items-start gap-2">
                    {typeBadge(assign.type)}
                    <span className="text-[10.5px] text-slate-400 flex items-center gap-1 font-mono">
                      <Clock className="h-3.5 w-3.5 text-slate-450" />
                      До: {assign.deadline ? new Date(assign.deadline).toLocaleDateString('ru-RU') : 'Свободный'}
                    </span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-sm mt-3 leading-tight">{assign.title}</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{assign.description || 'Инструкция отсутствует'}</p>
                  {assign.attachmentOriginalName && (
                    <a
                      href={`/api/student/assignments/${assign.id}/attachment`}
                      className="inline-flex items-center gap-1 mt-2 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      📎 Скачать: {assign.attachmentOriginalName}
                    </a>
                  )}
                </div>

                {assign.submissionMode === 'file' ? (
                  <div className="border-t border-slate-50 pt-3 space-y-2">
                    <input
                      type="file"
                      onChange={(e) => setUploadFiles(prev => ({ ...prev, [assign.id]: e.target.files?.[0] || null }))}
                      className="text-[11px] w-full"
                    />
                    <button
                      onClick={() => submitFile(assign.id)}
                      disabled={uploadingFor === assign.id}
                      className="w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {uploadingFor === assign.id ? 'Загрузка...' : 'Сдать работу файлом'}
                    </button>
                  </div>
                ) : (
                  <div className="border-t border-slate-50 pt-3 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">{assign.taskIds.length} заданий</span>
                    <button
                      onClick={() => {
                        initiateAssignmentSimulator(assign);
                        triggerNotification(`Вы начали выполнять работу: "${assign.title}"`);
                      }}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition cursor-pointer"
                    >
                      Начать решение
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* На проверке */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider">На проверке у учителя</h2>
        {awaitingReview.length === 0 ? (
          <p className="text-xs text-slate-400">Пока ничего не ждёт проверки.</p>
        ) : (
          <div className="space-y-2">
            {awaitingReview.map((assign: any) => (
              <div key={assign.id} className="border border-indigo-100 p-4 rounded-xl bg-indigo-50/30 flex items-center justify-between flex-wrap gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 font-bold text-[10px] rounded-full uppercase">На проверке</span>
                    <h5 className="font-bold text-slate-900 text-xs">{assign.title}</h5>
                  </div>
                  <p className="text-[10px] text-slate-400">Сдано: {new Date(assign.completedAt).toLocaleString('ru-RU')}</p>
                </div>
                {assign.submissionMode === 'tasks' && (
                  <div className="text-right">
                    <div className="text-xs font-black text-indigo-600">Предварительно: {assign.score} {user.level === 'profile' ? 'б.' : 'из 5'}</div>
                    <p className="text-[9.5px] text-slate-400 font-bold">Учитель может изменить оценку</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Проверено */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider">Проверено</h2>
        {reviewed.length === 0 ? (
          <p className="text-xs text-slate-400">Пока нет проверенных работ.</p>
        ) : (
          <div className="space-y-2">
            {reviewed.map((assign: any) => {
              const maxPts = assign.maxPoints || assign.taskIds.length;
              const earnedPts = assign.pointsEarned || 0;
              return (
                <div key={assign.id} className="border border-slate-100 p-4 rounded-xl bg-slate-50/40 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="space-y-0.5">
                      <h5 className="font-bold text-slate-900 text-xs flex items-center gap-2">
                        <CheckIcon className="h-4 w-4 text-emerald-500" />
                        {assign.title}
                      </h5>
                      <p className="text-[10px] text-slate-400">Сдано: {new Date(assign.completedAt).toLocaleString('ru-RU')}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-xs font-black text-indigo-600">Оценка: {assign.score} {user.level === 'profile' ? 'б.' : 'из 5'}</div>
                        {assign.submissionMode === 'tasks' && maxPts > 0 && (
                          <p className="text-[9.5px] text-slate-400 font-bold">Баллы: {earnedPts} из {maxPts}</p>
                        )}
                      </div>
                      {assign.submissionMode === 'tasks' && (
                        <button
                          onClick={() => openReview(assign)}
                          className="px-3 py-1.5 bg-slate-900 text-white font-extrabold text-[10px] rounded-lg hover:bg-slate-800 transition uppercase cursor-pointer"
                        >
                          Разбор & Решения
                        </button>
                      )}
                    </div>
                  </div>
                  {assign.teacherFeedback && (
                    <div className="bg-white border border-slate-150 rounded-lg px-3 py-2 text-xs text-slate-600">
                      <span className="font-bold text-slate-800">Комментарий учителя: </span>{assign.teacherFeedback}
                    </div>
                  )}
                  {assign.reviewAttachmentOriginalName && (
                    <a
                      href={`/api/student/assignments/${assign.id}/review-attachment`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      📎 Проверенная работа от учителя: {assign.reviewAttachmentOriginalName}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
