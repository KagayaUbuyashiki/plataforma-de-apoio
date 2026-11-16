"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirInstrutor } from "@/lib/auth";

const id = z.string().uuid();

const esquema = z.object({
  aula_id: id,
  id: z.union([id, z.literal("")]),
  ordem: z.coerce.number().int().min(0).max(99),
  pergunta: z.string().trim().min(3, "Escreva a pergunta.").max(300),
  alternativas: z.array(z.string().trim().max(200)).transform((a) => a.filter(Boolean)).pipe(z.array(z.string()).min(2, "Escreva pelo menos 2 alternativas.").max(4)),
  correta: z.coerce.number().int().min(0).max(3),
  explicacao: z.string().trim().max(500),
});

const voltar = (aula: string, params: Record<string, string>) => redirect(`/admin/aulas/${aula}?${new URLSearchParams(params)}#quiz`);

export async function salvarPergunta(formData: FormData) {
  const { supabase } = await exigirInstrutor();
  const aulaId = String(formData.get("aula_id") ?? "");
  if (!id.safeParse(aulaId).success) redirect("/admin/aulas");

  // A alternativa certa é escolhida entre as que foram preenchidas: recalcula o índice sem as vazias.
  const brutas = [0, 1, 2, 3].map((i) => String(formData.get(`alt_${i}`) ?? ""));
  const corretaBruta = Number(formData.get("correta") ?? -1);
  const preenchidas = brutas.map((t, i) => ({ t: t.trim(), i })).filter((x) => x.t);
  const correta = preenchidas.findIndex((x) => x.i === corretaBruta);

  const r = esquema.safeParse({
    aula_id: aulaId,
    id: String(formData.get("id") ?? ""),
    ordem: formData.get("ordem") ?? 0,
    pergunta: formData.get("pergunta") ?? "",
    alternativas: brutas,
    correta,
    explicacao: formData.get("explicacao") ?? "",
  });
  if (!r.success) voltar(aulaId, { erroQuiz: r.error.issues[0]?.message ?? "Confira a pergunta." });
  if (correta < 0) voltar(aulaId, { erroQuiz: "Marque qual alternativa é a certa (ela precisa estar preenchida)." });

  const d = r.data!;
  const linha = { aula_id: d.aula_id, ordem: d.ordem, pergunta: d.pergunta, alternativas: d.alternativas, correta: d.correta, explicacao: d.explicacao || null };
  const { error } = d.id ? await supabase.from("quiz_perguntas").update(linha).eq("id", d.id) : await supabase.from("quiz_perguntas").insert(linha);
  if (error) voltar(aulaId, { erroQuiz: "Não foi possível salvar a pergunta." });

  revalidatePath(`/admin/aulas/${aulaId}`);
  voltar(aulaId, { okQuiz: d.id ? "Pergunta atualizada." : "Pergunta adicionada." });
}

export async function removerPergunta(formData: FormData) {
  const { supabase } = await exigirInstrutor();
  const perguntaId = String(formData.get("id") ?? "");
  if (!id.safeParse(perguntaId).success) redirect("/admin/aulas");
  const { data } = await supabase.from("quiz_perguntas").select("aula_id").eq("id", perguntaId).maybeSingle();
  if (!data) redirect("/admin/aulas");
  const aulaId = data.aula_id as string;
  await supabase.from("quiz_perguntas").delete().eq("id", perguntaId);
  revalidatePath(`/admin/aulas/${aulaId}`);
  voltar(aulaId, { okQuiz: "Pergunta removida." });
}
