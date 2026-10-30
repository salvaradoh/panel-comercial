import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';

const SPREADSHEET_ID = import.meta.env.VITE_DASHBOARD_SPREADSHEET_ID as string;

/**
 * Una fila por (año, mes, semana, nivel, país, ejecutivo); si la hoja trae
 * repetidas, gana la de timestamp más reciente (col 17), y a igual timestamp la
 * que está más abajo. Aparecen cuando dos escritores (el GAS que recalcula los
 * últimos 3 meses y los que agregan por semana) pisan el mismo mes: sin esto el
 * Leaderboard duplica países y suma dos veces a cada ejecutivo.
 */
export function dedupCacheReporte(rows: string[][]): string[][] {
  const mejor = new Map<string, { fila: string[]; ts: string; i: number }>();
  rows.forEach((fila, i) => {
    const k = [
      Number(fila[0]), Number(fila[1]), String(fila[2] ?? '').trim(),
      String(fila[3] ?? '').trim(), String(fila[4] ?? '').trim(), String(fila[5] ?? '').trim(),
    ].join('|');
    const ts = String(fila[17] ?? '');
    const prev = mejor.get(k);
    if (!prev || ts >= prev.ts) mejor.set(k, { fila, ts, i });
  });
  return [...mejor.values()].sort((a, b) => a.i - b.i).map(e => e.fila);
}

export function useCacheReporteRows() {
  const { token } = useAuth();
  return useQuery<string[][]>({
    queryKey: ['cache-reporte-rows'],
    queryFn: async () => {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/Cache_Reporte!A2:R5000?valueRenderOption=FORMATTED_VALUE`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`Cache_Reporte ${res.status}`);
      const json = await res.json();
      return dedupCacheReporte((json.values || []) as string[][]);
    },
    enabled: !!token && !!SPREADSHEET_ID,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
  });
}
