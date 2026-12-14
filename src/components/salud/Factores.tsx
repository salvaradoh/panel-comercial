import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';
import {
  NOTA_COLOR, ACCION, MOTIVOS_DEFAULT, useComentarios,
  type Factor, type Comentario, type ClienteComentable,
} from './saludFactores';

export function FactorCell({ f, esPeor }: { f: Factor; esPeor: boolean }) {
  if (f.nota == null) {
    return <span className="text-slate-400 text-[10px]" title={f.detalle}>— {f.corto}</span>;
  }
  const { color, bg } = NOTA_COLOR[f.nota] ?? { color: '#94a3b8', bg: '#f8fafc' };
  return (
    <span
      title={`${f.nombre} (${Math.round(f.peso * 100)}%) · nota ${f.nota}/4\n${f.detalle}`}
      className="inline-flex items-center gap-1 cursor-help whitespace-nowrap max-w-[170px]"
    >
      <span
        style={{ color, background: bg, border: `1px solid ${esPeor ? color : color + '33'}` }}
        className={`inline-block rounded px-1.5 text-[10px] font-bold tabular-nums ${esPeor ? 'ring-1 ring-offset-0' : ''}`}
      >
        {f.nota}
      </span>
      <span className={`text-[10px] truncate ${esPeor ? 'font-semibold' : 'text-slate-500'}`} style={esPeor ? { color } : undefined}>
        {f.corto}
      </span>
    </span>
  );
}

export function QueMejorar({ peor, score }: { peor: Factor | null; score: number }) {
  if (!peor || score >= 3.5) return <span className="text-emerald-600 text-[10px] font-semibold">Mantener</span>;
  return <span className="text-[10px] font-semibold text-slate-700 whitespace-nowrap">{ACCION[peor.clave]}</span>;
}

/** Encabezados de las columnas de variables, con su peso. */
export function ComentarioBoton({ cliente, previos }: { cliente: ClienteComentable; previos: Comentario[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={e => { e.stopPropagation(); setAbierto(true); }}
        aria-label={`Comentar sobre ${cliente.empresa}`}
        title={previos.length ? `${previos.length} comentario(s) · agregar otro` : 'Agregar comentario'}
        className="relative inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-[#0097A7] hover:bg-[#e0f7fa] active:scale-95 transition"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
          <path d="M2 5a3 3 0 013-3h10a3 3 0 013 3v6a3 3 0 01-3 3H9.4l-3.7 3.1A.75.75 0 014.5 16.5V14H5a3 3 0 01-3-3V5z" />
        </svg>
        {previos.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#0097A7] text-white text-[9px] font-bold leading-[14px] tabular-nums">
            {previos.length}
          </span>
        )}
      </button>
      {abierto && <ComentarioModal cliente={cliente} previos={previos} onClose={() => setAbierto(false)} />}
    </>
  );
}

function ComentarioModal({ cliente, previos, onClose }: { cliente: ClienteComentable; previos: Comentario[]; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useComentarios();
  const motivos = data?.motivos?.length ? data.motivos : MOTIVOS_DEFAULT;
  const [motivo, setMotivo] = useState(motivos[0]);
  const [texto, setTexto] = useState('');

  const guardar = useMutation({
    mutationFn: () => apiFetch<{ ok: boolean }>('/api/comentarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cliente, motivo, texto }),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comentarios-salud'] });
      onClose();
    },
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={e => { e.stopPropagation(); onClose(); }}
      role="dialog" aria-modal="true" aria-labelledby="comentario-titulo"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl p-5" onClick={e => e.stopPropagation()}>
        <h3 id="comentario-titulo" className="text-sm font-bold text-slate-800">Comentario sobre el cliente</h3>
        <p className="text-xs text-slate-500 mt-0.5 truncate">
          {cliente.empresa} · {cliente.pais} · Salud {cliente.score.toFixed(2)}
          {cliente.variable ? ` · más resta: ${cliente.variable}` : ''}
        </p>

        {previos.length > 0 && (
          <ul className="mt-3 max-h-32 overflow-y-auto space-y-1.5 rounded-lg bg-slate-50 p-2">
            {previos.slice(-3).reverse().map((c, i) => (
              <li key={i} className="text-[11px] text-slate-600">
                <span className="font-semibold text-slate-700">{c.autor || c.email}</span>
                <span className="text-slate-400"> · {c.fecha.slice(0, 10)} · {c.motivo}</span>
                <div className="text-slate-600">{c.texto}</div>
              </li>
            ))}
          </ul>
        )}

        <label className="block mt-3 text-[11px] font-semibold text-slate-600" htmlFor="comentario-motivo">Motivo</label>
        <select
          id="comentario-motivo"
          value={motivo}
          onChange={e => setMotivo(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0097A7]/40"
        >
          {motivos.map(m => <option key={m} value={m}>{m}</option>)}
        </select>

        <label className="block mt-3 text-[11px] font-semibold text-slate-600" htmlFor="comentario-texto">Comentario</label>
        <textarea
          id="comentario-texto"
          value={texto}
          onChange={e => setTexto(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Qué pasa con este cliente o qué no cuadra del puntaje"
          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-[#0097A7]/40"
        />
        <div className="text-right text-[10px] text-slate-400 tabular-nums">{texto.length}/1000</div>

        {guardar.isError && (
          <p className="mt-1 text-[11px] text-red-600" role="alert">No se pudo guardar. Intenta de nuevo.</p>
        )}

        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 active:scale-95 transition">
            Cancelar
          </button>
          <button type="button"
            disabled={!texto.trim() || guardar.isPending}
            onClick={() => guardar.mutate()}
            className="rounded-lg bg-[#0097A7] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#00838F] disabled:opacity-40 active:scale-95 transition">
            {guardar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}
