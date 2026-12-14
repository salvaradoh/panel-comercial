import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';

// ── Variables del score de Salud ─────────────────────────────────────────────
// Cada celda muestra la nota (1–4) y el motivo en palabras; el detalle completo
// que arma el GAS (ctx*) va en el tooltip. La idea es que el ejecutivo vea, sin
// abrir el modal de metodología, qué variable le está bajando el puntaje.

export interface Factor {
  clave: 'R' | 'V' | 'E' | 'N' | 'T';
  nombre: string;
  peso: number;
  nota: number | null;
  corto: string;
  detalle: string;
}

export const NOTA_COLOR: Record<number, { color: string; bg: string }> = {
  4: { color: '#16a34a', bg: '#f0fdf4' },
  3: { color: '#ca8a04', bg: '#fefce8' },
  2: { color: '#ea580c', bg: '#fff7ed' },
  1: { color: '#dc2626', bg: '#fef2f2' },
};

/** Primer texto entre paréntesis: "V=4 (compró en ciclo) · …" → "compró en ciclo". */
function entreParentesis(ctx?: string): string {
  const m = String(ctx || '').match(/\(([^)]+)\)/);
  return m ? m[1].trim() : '';
}

function pct(actual?: number | null, anterior?: number | null): string {
  if (actual == null || anterior == null || anterior <= 0) return '';
  const v = Math.round(((actual - anterior) / anterior) * 100);
  return `${v > 0 ? '+' : ''}${v}% vs 6m ant.`;
}

const ENG_CORTO: Record<string, string> = {
  'Abono muy atrasado': 'abono atrasado',
  'Inactividad digital > 30 días': '>30d sin login',
  'Inactividad digital > 14 días': '>14d sin login',
  '0 logins en último mes': 'sin logins',
  '1-2 logins en último mes': 'pocos logins',
};

function engCorto(fE: number | null, señales: string[], ctxE?: string): string {
  if (señales.length) {
    const s = señales[0];
    const k = Object.keys(ENG_CORTO).find(x => s.includes(x));
    return k ? ENG_CORTO[k] : s.slice(0, 22);
  }
  const p = entreParentesis(ctxE);
  if (p) return p;
  return fE == null ? 'sin datos' : fE >= 4 ? 'sin alertas' : 'con alertas';
}

export interface DatosSalud {
  tipo: 'rent' | 'vent';
  diasSinCompra?: number;
  intervalo?: number;
  fR?: number; fV?: number; fE?: number; fN?: number; fT?: number;
  ctxR?: string; ctxV?: string; ctxE?: string; ctxN?: string; ctxT?: string;
  npsRaw?: number | null;
  monto6m?: number | null; monto6mAnt?: number | null;
  señales?: string[];
}

export function factoresDe(d: DatosSalud): Factor[] {
  const nps = d.npsRaw != null ? `${d.npsRaw}/10` : 'sin respuesta';
  const fN = d.npsRaw != null && d.fN != null ? d.fN : null;
  const eng: Factor = {
    clave: 'E', nombre: 'Engagement', peso: 0.25, nota: d.fE ?? null,
    corto: engCorto(d.fE ?? null, d.señales ?? [], d.ctxE), detalle: d.ctxE || '',
  };
  const npsF: Factor = {
    clave: 'N', nombre: 'NPS', peso: 0.15, nota: fN, corto: nps,
    detalle: d.ctxN || (fN == null ? 'Sin respuesta: el peso se reparte entre las demás variables.' : ''),
  };

  if (d.tipo === 'vent') {
    const tCorto = [entreParentesis(d.ctxT), (String(d.ctxT || '').match(/YoY:\s*([-+]?\d+%)/) || [])[1]]
      .filter(Boolean).join(' · ');
    return [
      { clave: 'V', nombre: 'Vigencia', peso: 0.35, nota: d.fV ?? null,
        corto: [entreParentesis(d.ctxV), d.diasSinCompra ? `${d.diasSinCompra}d s/c` : ''].filter(Boolean).join(' · '),
        detalle: d.ctxV || '' },
      eng, npsF,
      { clave: 'T', nombre: 'Tendencia', peso: 0.25, nota: d.fT ?? null, corto: tCorto || 'sin dato', detalle: d.ctxT || '' },
    ];
  }

  const rCorto = d.diasSinCompra != null
    ? `${d.diasSinCompra}d sin compra${d.intervalo ? ` · ciclo ${Math.round(d.intervalo)}d` : ''}`
    : '';
  const tRec = pct(d.monto6m, d.monto6mAnt)
    || (String(d.ctxT || '').match(/→\s*([^→]+?)\s*→\s*T=/) || [])[1] || 'sin dato';
  return [
    { clave: 'R', nombre: 'Recencia', peso: 0.35, nota: d.fR ?? null, corto: rCorto, detalle: d.ctxR || '' },
    eng, npsF,
    { clave: 'T', nombre: 'Tendencia', peso: 0.25, nota: d.fT ?? null, corto: tRec, detalle: d.ctxT || '' },
  ];
}

/** La que más resta: la nota más baja; si empatan, la de más peso. Null si todas están en 4. */
export function peorFactor(fs: Factor[]): Factor | null {
  const conNota = fs.filter(f => f.nota != null) as (Factor & { nota: number })[];
  if (!conNota.length) return null;
  const peor = [...conNota].sort((a, b) => a.nota - b.nota || b.peso - a.peso)[0];
  return peor.nota >= 4 ? null : peor;
}

export const ACCION: Record<Factor['clave'], string> = {
  R: 'Reactivar compra',
  V: 'Reactivar compra del ciclo',
  E: 'Revisar uso y abonos',
  N: 'Atender satisfacción',
  T: 'Recuperar volumen',
};

export function factorHeaders(tipo: 'rent' | 'vent'): string[] {
  return tipo === 'vent'
    ? ['Vigencia 35%', 'Engagement 25%', 'NPS 15%', 'Tendencia 25%']
    : ['Recencia 35%', 'Engagement 25%', 'NPS 15%', 'Tendencia 25%'];
}

// ── Comentarios ──────────────────────────────────────────────────────────────

export interface Comentario {
  fecha: string; email: string; autor: string; pais: string; panelId: string;
  empresa: string; kam: string; tipo: string; score: string; variable: string;
  motivo: string; texto: string;
}

export const MOTIVOS_DEFAULT = [
  'Ya está gestionado', 'Dato incorrecto', 'Cliente en pausa',
  'Compra por otra vía', 'Necesito apoyo', 'Otro',
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const claveComentario = (pais: string, empresa: string) => `${norm(pais)}|${norm(empresa)}`;

/** Una sola lectura para toda la vista; cada fila filtra por país + empresa. */
export function useComentarios() {
  return useQuery({
    queryKey: ['comentarios-salud'],
    queryFn: () => apiFetch<{ comentarios: Comentario[]; motivos: string[] }>('/api/comentarios'),
    staleTime: 60_000,
    retry: 1,
  });
}

export interface ClienteComentable {
  pais: string;
  empresa: string;
  panelId?: string;
  kam: string;
  tipo: string;
  score: number;
  variable: string;
}

