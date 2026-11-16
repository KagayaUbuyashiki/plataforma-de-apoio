"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type Correcao = {
  acertos: number;
  total: number;
  itens: { pergunta_id: string; escolhida: number | null; correta: number; explicacao: string | null }[];
  salvo: boolean;
};

const entrada = z.object({
  aulaId: z.string().uuid(),
  respostas: z.record(z.string().uuid(), z.number().int().min(0).max(3)).refine((r) => Object.keys(r).length <= 30),
});

/** Corrige o quiz no banco (a resposta certa só sai de lá depois do envio). */
export async function corrigirQuiz(aulaId: string, respostas: Record<string, number>): Promise<Correcao | { erro: string }> {
  const ok = entrada.safeParse({ aulaId, respostas });
  if (!ok.success || !supabaseConfigurado()) return { erro: "Não foi possível corrigir. Tente de novo." };
  const supabase = await createClient();
  const [{ data, error }, { data: aluno }] = await Promise.all([
    supabase.rpc("corrigir_quiz", { p_aula: ok.data.aulaId, p_respostas: ok.data.respostas }),
    supabase.rpc("meu_aluno_id"),
  ]);
  if (error || !Array.isArray(data)) return { erro: "Não foi possível corrigir. Tente de novo." };
  const itens = data as Correcao["itens"];
  if (aluno) revalidatePath("/minha-area");
  return { acertos: itens.filter((i) => i.escolhida === i.correta).length, total: itens.length, itens, salvo: Boolean(aluno) };
}
