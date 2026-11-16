import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirInstrutor } from "@/lib/auth";
import { listarAulas, listarInstrutores } from "@/lib/dados";
import { EditorQuiz, type PerguntaAdmin } from "../EditorQuiz";
import { FormAula } from "../FormAula";

export const metadata: Metadata = { title: "Editar aula", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ okQuiz?: string; erroQuiz?: string }> };

export default async function EditarAula({ params, searchParams }: Props) {
  const { id } = await params;
  const { okQuiz, erroQuiz } = await searchParams;
  const { supabase } = await exigirInstrutor();
  const [{ dados: aulas }, { dados: instrutores }] = await Promise.all([listarAulas(), listarInstrutores()]);
  const aula = aulas.find((a) => a.id === id);
  if (!aula) notFound();
  const [{ data: perguntas }, { data: resultados }] = await Promise.all([
    supabase.from("quiz_perguntas").select("id, ordem, pergunta, alternativas, correta, explicacao").eq("aula_id", id).order("ordem").order("created_at"),
    supabase.from("resultados_quiz").select("acertos, total").eq("aula_id", id),
  ]);
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Editar aula {aula.numero}</h1>
      <FormAula aula={aula} instrutores={instrutores} proximoNumero={aula.numero} />
      <EditorQuiz aulaId={id} perguntas={(perguntas ?? []) as PerguntaAdmin[]} resultados={resultados ?? []} ok={okQuiz} erro={erroQuiz} />
    </>
  );
}
