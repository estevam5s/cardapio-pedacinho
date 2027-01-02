import 'server-only';
import { ler, ligado } from './funcionarios';

/** Dias e horários de reserva, decididos no sistema de funcionários e lidos por MCP. O aviso em /api/atualizar traz a mudança na hora. */
export const TAG = 'restaurante';
export const RESERVAR = 'https://www.restpedacinhodoceu.com.br/reservas';
type Horarios = { reservas_abertas: boolean; dias_semana: number[]; primeira_hora: string; ultima_hora: string; aviso: string | null; fechado: { data: string; hora_inicio: string | null }[] };

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const hora = (h: string) => h.slice(0, 5).replace(':00', 'h').replace(':', 'h').replace(/^0/, '');
const juntar = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
/** "todos os dias", "de quinta a domingo" ou a lista dos dias. A semana aqui começa na segunda. */
export function dias(d: number[]) {
  const s = [1, 2, 3, 4, 5, 6, 0].filter((x) => d.includes(x));
  if (s.length === 7) return 'todos os dias';
  const ordem = s.map((x) => (x + 6) % 7), seguidos = s.length > 2 && ordem.every((x, i) => !i || x === ordem[i - 1] + 1);
  return seguidos ? `de ${DIAS[s[0]]} a ${DIAS[s[s.length - 1]]}` : juntar(s.map((x) => DIAS[x]));
}
export async function reservas(): Promise<{ texto: string; fechado: string; aviso: string } | null> {
  if (!ligado()) return null;
  try {
    const { horarios: h } = await ler<{ horarios: Horarios }>('restaurante_publico', {}, { tags: [TAG], segundos: 900 });
    if (!h.reservas_abertas || !h.dias_semana.length) return null;
    const hoje = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10), ate = new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10);
    const sem = [...new Set(h.fechado.filter((f) => !f.hora_inicio && f.data >= hoje && f.data <= ate).map((f) => f.data))].sort().slice(0, 6).map((d) => `${d.slice(8)}/${d.slice(5, 7)}`);
    return { texto: `Reservas ${dias(h.dias_semana)}, das ${hora(h.primeira_hora)} às ${hora(h.ultima_hora)}`, fechado: sem.length ? `Sem reservas em ${juntar(sem)}` : '', aviso: h.aviso ?? '' };
  } catch (e) { console.error('reservas', (e as Error).message); return null; }
}
