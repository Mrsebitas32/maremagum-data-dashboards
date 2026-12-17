import React from 'react';
import { CalendarCheck2, Clock, Database, Info, Layers, ShieldCheck, X } from 'lucide-react';
import { formatDateFull } from '../utils/formatters';

export default function SyncModal({ open, onClose, snapshot, analytics }) {
  if (!open) return null;

  const lastClosedDay = snapshot?.last_closed_day || analytics?.maxDate || '2026-12-16';
  const extractionDate = snapshot?.generated_at;
  const coverageDays = snapshot?.coverage_days || analytics?.dayCount || 360;
  const coverageStart = snapshot?.coverage_start || analytics?.minDate;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#292035]/50 p-4 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-metodologica-title"
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E0EB] pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#682C7C]/10 text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-300">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="ficha-metodologica-title"
                className="font-display text-lg font-bold text-[#292035] dark:text-white"
              >
                Ficha metodológica y cobertura
              </h3>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Ecosistema Digital · Santa Catarina Pinula, Guatemala
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar ficha metodológica"
            className="rounded-xl p-1.5 text-[#635C72] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          {/* 3 separated metadata fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#682C7C] dark:text-purple-300">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                Último día completo
              </div>
              <p className="mt-1 font-bold text-[#292035] dark:text-white">
                {formatDateFull(lastClosedDay)}
              </p>
              <p className="text-[11px] text-[#635C72] dark:text-slate-400">Hora local (Guatemala)</p>
            </div>

            <div className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#008991] dark:text-teal-300">
                <Clock className="h-3.5 w-3.5" />
                Extracción estática
              </div>
              <p className="mt-1 font-bold text-[#292035] dark:text-white">
                {formatDateFull(extractionDate)}
              </p>
              <p className="text-[11px] text-[#635C72] dark:text-slate-400">Instantánea consolidada</p>
            </div>

            <div className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#292035] dark:text-slate-300">
                <Layers className="h-3.5 w-3.5" />
                Cobertura
              </div>
              <p className="mt-1 font-bold tabular-nums text-[#292035] dark:text-white">
                {coverageDays} días · {snapshot?.profiles?.length || 40} perfiles
              </p>
              <p className="text-[11px] text-[#635C72] dark:text-slate-400">
                Desde {formatDateFull(coverageStart)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E0EB] p-4 dark:border-slate-800">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#682C7C] dark:text-purple-300">
              <Info className="h-3.5 w-3.5" />
              Definición de métricas públicas
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#635C72] dark:text-slate-300">
              <li>
                <strong className="text-[#292035] dark:text-white">Interacciones:</strong> total informado directamente por cada plataforma sin reconstruir sumas parciales. Incluye reacciones/me gusta, comentarios y compartidos en Facebook, TikTok y X; en Instagram incluye me gusta y comentarios (compartidos no siempre públicos).
              </li>
              <li>
                <strong className="text-[#292035] dark:text-white">Seguidores sumados:</strong> suma aritmética de seguidores de las cuentas seleccionadas. Una misma persona puede seguir varios perfiles, por lo que no representa personas únicas.
              </li>
              <li>
                <strong className="text-[#292035] dark:text-white">Reproducciones de video:</strong> mostradas únicamente en plataformas donde la métrica pública está disponible (principalmente TikTok).
              </li>
              <li>
                <strong className="text-[#292035] dark:text-white">Muestra de destacadas:</strong> los análisis por tema y contenido individual cubren las {analytics?.filteredPosts?.length || 0} publicaciones destacadas disponibles en la ventana seleccionada ({analytics?.sampleCoveragePct != null ? `${analytics.sampleCoveragePct.toFixed(1).replace('.', ',')} %` : '—'} de las publicaciones totales).
              </li>
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/80 p-3.5 text-xs text-amber-950 ring-1 ring-amber-200/70 dark:bg-amber-950/30 dark:text-amber-200 dark:ring-amber-800/50">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">
              Las interacciones miden actividad registrada en perfiles públicos; no equivalen a personas únicas, intención de voto ni apoyo o rechazo político. La presencia de una cuenta en el tablero responde a criterios de monitoreo y no implica administración directa.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
