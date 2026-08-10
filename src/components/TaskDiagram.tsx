import React, { useState, useEffect } from 'react';
import { Maximize2, ExternalLink, RefreshCw, Compass, Image, Eye } from 'lucide-react';

interface TaskDiagramProps {
  taskId: string;
  taskNumber: number;
  questionText?: string;
  imageUrl?: string;
  geogebraUrl?: string;
}

export const TaskDiagram: React.FC<TaskDiagramProps> = ({ 
  taskId, 
  taskNumber, 
  questionText = "",
  imageUrl,
  geogebraUrl
}) => {
  const [isGridEnabled, setIsGridEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isGeoGebraActive, setIsGeoGebraActive] = useState(false);

  // Esc key listener to close fullscreen lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    if (isFullscreen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const getGeoGebraEmbedUrl = (url?: string) => {
    if (!url) return '';
    if (url.includes('/material/iframe/') || url.includes('/classic/iframe/')) return url;
    
    // Exact matching pattern for standard GeoGebra sharing links
    const match = url.match(/(?:\/m\/|\/classic\/|\/material\/|\/show\/id\/)([A-Za-z0-9]+)/);
    if (match && match[1]) {
      return `https://www.geogebra.org/material/iframe/id/${match[1]}/width/600/height/400/border/f1f5f9/smb/false/stb/false/stbh/false/ai/true/asb/false/sri/true/rc/false/ld/false/sdz/true/ctl/false`;
    }
    return url;
  };

  const cleanGeoGebraUrl = getGeoGebraEmbedUrl(geogebraUrl);

  // --- CUSTOM GEOGEBRA & IMAGE RENDERER ---
  if (geogebraUrl || imageUrl) {
    return (
      <div className="flex flex-col items-center justify-center my-6 bg-slate-50 p-4 rounded-3xl border border-slate-200/60 shadow-sm relative overflow-hidden max-w-full w-full">
        {/* Toggle bar / Header info */}
        <div className="flex items-center justify-between w-full mb-3 px-1">
          <div className="flex items-center gap-1.5">
            {geogebraUrl ? (
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
                <Compass className="h-3.5 w-3.5 animate-spin-slow" />
                Интерактивная 3D-модель GeoGebra
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <Image className="h-3.5 w-3.5" />
                Точный чертеж
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {geogebraUrl && imageUrl && (
              <button
                onClick={() => setIsGeoGebraActive(!isGeoGebraActive)}
                className="px-2.5 py-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg duration-150 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                {isGeoGebraActive ? "Статичный чертеж" : "Активировать 3D"}
              </button>
            )}
            <button
              onClick={() => setIsFullscreen(true)}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-150 rounded-lg duration-150 cursor-pointer"
              title="Открыть на весь экран"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            {geogebraUrl && (
              <a
                href={geogebraUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="p-1.5 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg duration-150"
                title="Открыть в GeoGebra"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        {/* Content Container */}
        <div className="relative w-full aspect-[4/3] sm:aspect-video bg-white rounded-2xl border border-slate-150 shadow-inner overflow-hidden flex items-center justify-center min-h-[220px]">
          {geogebraUrl && (!imageUrl || isGeoGebraActive) ? (
            <div className="w-full h-full relative">
              {!isGeoGebraActive && (
                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex flex-col items-center justify-center z-10 p-4 text-center">
                  <div className="bg-white p-5 rounded-2xl shadow-xl max-w-xs space-y-3">
                    <Compass className="h-8 w-8 text-indigo-500 mx-auto" />
                    <h4 className="font-extrabold text-slate-900 text-sm">Интерактивный чертеж</h4>
                    <p className="text-xs text-slate-500">Вы можете вращать 3D-чертеж, двигать точки и исследовать фигуру наглядно.</p>
                    <button
                      onClick={() => setIsGeoGebraActive(true)}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer duration-150"
                    >
                      Запустить 3D-модель
                    </button>
                  </div>
                </div>
              )}
              {isGeoGebraActive && (
                <iframe
                  src={cleanGeoGebraUrl}
                  width="100%"
                  height="100%"
                  className="border-0 w-full h-full"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                />
              )}
              {!isGeoGebraActive && imageUrl && (
                <img
                  src={imageUrl}
                  alt={`Чертеж к заданию №${taskNumber}`}
                  className="max-w-full max-h-full object-contain p-2 duration-200"
                  referrerPolicy="no-referrer"
                />
              )}
            </div>
          ) : imageUrl ? (
            <div 
              className="w-full h-full flex items-center justify-center p-2 cursor-zoom-in group"
              onClick={() => setIsFullscreen(true)}
            >
              <img
                src={imageUrl}
                alt={`Чертеж к заданию №${taskNumber}`}
                className="max-w-full max-h-full object-contain rounded-lg duration-200 group-hover:scale-[1.01]"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : null}
        </div>

        <p className="text-[10px] text-slate-400 mt-2 italic text-center leading-none">
          {geogebraUrl ? "Используйте мышь для вращения сцены и изменения масштаба." : "Кликните на чертеж, чтобы увеличить его."}
        </p>

        {/* Fullscreen Lightbox / Modal overlay */}
        {isFullscreen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[9999] flex flex-col items-center justify-center p-4">
            <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
              {geogebraUrl && (
                <a
                  href={geogebraUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="bg-white/10 hover:bg-white/20 text-white p-2 md:p-2.5 rounded-xl duration-150 flex items-center gap-1 text-xs font-bold"
                >
                  <ExternalLink className="h-4 w-4" /> Открыть GeoGebra
                </a>
              )}
              <button
                onClick={() => setIsFullscreen(false)}
                className="bg-white/10 hover:bg-white/20 text-white p-2 md:p-2.5 rounded-xl duration-150 font-bold text-xs cursor-pointer px-4"
              >
                Закрыть [ESC]
              </button>
            </div>

            <div className="w-full max-w-4xl h-[75vh] md:h-[80vh] bg-white rounded-3xl overflow-hidden p-4 md:p-6 shadow-2xl flex items-center justify-center">
              {geogebraUrl && (!imageUrl || isGeoGebraActive) ? (
                <iframe
                  src={cleanGeoGebraUrl}
                  width="100%"
                  height="100%"
                  className="border-0 w-full h-full rounded-2xl"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                />
              ) : imageUrl ? (
                <img
                  src={imageUrl}
                  alt={`Чертеж к заданию №${taskNumber}`}
                  className="max-w-full max-h-full object-contain rounded-xl"
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
            
            <p className="text-white/70 text-xs font-semibold mt-4 tracking-wider uppercase text-center">
              ЧЕРТЕЖ К ЗАДАНИЮ №{taskNumber} ({taskId.toUpperCase()})
            </p>
          </div>
        )}
      </div>
    );
  }

  // Реального imageUrl/geogebraUrl нет — ничего не рисуем.
  // (Раньше здесь была система угадывания диаграммы по ключевым словам
  // в тексте задачи — убрана: показываем только те чертежи, что были
  // явно нарисованы и привязаны через imageUrl.)
  return null;
};
