import { revalidateTag } from 'next/cache';
import { ler, receber } from '@/lib/funcionarios';
import { TAG } from '@/lib/reservas';

/** Aviso assinado do sistema de funcionários: derruba a memória, e a próxima visita já vê o horário novo. */
export const maxDuration = 30;
export const POST = (req: Request) => receber(req, {
  provar: async () => (await ler<{ horarios: unknown }>('restaurante_publico')).horarios,
  mudou: () => { revalidateTag(TAG, { expire: 0 }); return TAG; },
});
