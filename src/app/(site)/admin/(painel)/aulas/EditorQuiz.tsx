import { Aviso } from "@/components/Aviso";
import { BotaoRemover } from "@/components/admin/BotaoRemover";
import { botao, campo, cartao, rotulo } from "@/components/admin/estilos";
import { removerPergunta, salvarPergunta } from "./quiz-actions";

export type PerguntaAdmin = {
  id: string;
  ordem: number;
  pergunta: string;
  alternativas: string[];
  correta: number;
  explicacao: string | null;
};

/** Quiz da aula no painel: perguntas, respostas certas e o resumo dos resultados. */
export function EditorQuiz({
  aulaId,
  perguntas,
  resultados,
  ok,
  erro,
}: {
  aulaId: string;
  perguntas: PerguntaAdmin[];
  resultados: { acertos: number; total: number }[];
  ok?: string;
  erro?: string;
}) {
  const media = resultados.length ? resultados.reduce((s, r) => s + r.acertos / r.total, 0) / resultados.length : 0;
  return (
    <section id="quiz" className={`${cartao} flex scroll-mt-28 flex-col gap-5`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">Quiz da aula</h2>
          <p className="text-sm text-tinta-suave">
            Aparece no fim da página da aula. Os alunos veem a resposta certa e a explicação só depois de responder.
          </p>
        </div>
        {resultados.length > 0 && (
          <p className="rounded-full bg-white px-3 py-1 text-sm font-bold">
            {resultados.length} {resultados.length === 1 ? "aluno respondeu" : "alunos responderam"} · média {Math.round(media * 100)}%
          </p>
        )}
      </div>
      {ok && <Aviso tipo="sucesso">{ok}</Aviso>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {perguntas.map((p, i) => (
        <div key={p.id} className="rounded-2xl border border-white bg-white/60 p-4">
          <FormPergunta aulaId={aulaId} p={p} titulo={`Pergunta ${i + 1}`} />
          <div className="mt-2 flex justify-end">
            <BotaoRemover acao={removerPergunta} id={p.id} rotulo="Remover pergunta" confirmacao="Remover esta pergunta do quiz?" />
          </div>
        </div>
      ))}

      <div className="rounded-2xl border-2 border-dashed border-marca-500/40 bg-white/40 p-4">
        <FormPergunta aulaId={aulaId} titulo="Nova pergunta" ordemPadrao={perguntas.length + 1} />
      </div>
    </section>
  );
}

function FormPergunta({ aulaId, p, titulo, ordemPadrao = 1 }: { aulaId: string; p?: PerguntaAdmin; titulo: string; ordemPadrao?: number }) {
  const sufixo = p?.id ?? "nova";
  return (
    <form action={salvarPergunta} className="grid gap-3">
      <input type="hidden" name="aula_id" value={aulaId} />
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="flex items-center justify-between gap-3">
        <p className="font-extrabold">{titulo}</p>
        <label className="flex items-center gap-2 text-sm font-bold text-tinta-suave">
          Ordem
          <input name="ordem" type="number" min={0} max={99} defaultValue={p?.ordem ?? ordemPadrao} className={`${campo} !w-20 !py-1.5`} />
        </label>
      </div>
      <div>
        <label htmlFor={`pergunta-${sufixo}`} className={rotulo}>Pergunta</label>
        <input id={`pergunta-${sufixo}`} name="pergunta" required minLength={3} maxLength={300} defaultValue={p?.pergunta} className={campo} />
      </div>
      <fieldset className="grid gap-2">
        <legend className={rotulo}>Alternativas (marque a certa; deixe vazias as que não usar)</legend>
        {[0, 1, 2, 3].map((i) => (
          <label key={i} className="flex items-center gap-2">
            <input type="radio" name="correta" value={i} defaultChecked={p ? p.correta === i : i === 0} className="h-4 w-4 accent-emerald-600" aria-label={`Alternativa ${i + 1} é a certa`} />
            <input name={`alt_${i}`} maxLength={200} defaultValue={p?.alternativas[i] ?? ""} placeholder={`Alternativa ${i + 1}`} className={campo} />
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor={`explicacao-${sufixo}`} className={rotulo}>Explicação (aparece depois que o aluno responde)</label>
        <textarea id={`explicacao-${sufixo}`} name="explicacao" rows={2} maxLength={500} defaultValue={p?.explicacao ?? ""} className={campo} />
      </div>
      <button type="submit" className={`${botao} justify-self-start`}>
        {p ? "Salvar pergunta" : "Adicionar pergunta"}
      </button>
    </form>
  );
}
