"use client";

import { useState, useTransition } from "react";
import { corrigirQuiz, type Correcao } from "@/app/(site)/aulas/[slug]/quiz-actions";
import { Aviso } from "@/components/Aviso";
import { Icone } from "@/components/Icone";

export type PerguntaQuiz = { id: string; pergunta: string; alternativas: string[] };

const LETRAS = ["A", "B", "C", "D"];

export function Quiz({ aulaId, perguntas }: { aulaId: string; perguntas: PerguntaQuiz[] }) {
  const [atual, setAtual] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, number>>({});
  const [correcao, setCorrecao] = useState<Correcao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const p = perguntas[atual];
  const ultima = atual === perguntas.length - 1;
  const escolhida = p ? respostas[p.id] : undefined;

  const enviar = () =>
    iniciar(async () => {
      setErro(null);
      const r = await corrigirQuiz(aulaId, respostas);
      if ("erro" in r) setErro(r.erro);
      else setCorrecao(r);
    });

  const recomecar = () => {
    setRespostas({});
    setCorrecao(null);
    setAtual(0);
  };

  if (correcao) return <Resultado correcao={correcao} perguntas={perguntas} respostas={respostas} aoRecomecar={recomecar} />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white" aria-hidden>
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#0ea5c6,#6366f1)] transition-[width] duration-500"
            style={{ width: `${((atual + (escolhida !== undefined ? 1 : 0)) / perguntas.length) * 100}%` }}
          />
        </div>
        <span className="text-sm font-bold tabular-nums text-tinta-suave">
          {atual + 1} de {perguntas.length}
        </span>
      </div>

      <fieldset key={p.id} className="animate-surgir">
        <legend className="text-xl font-extrabold leading-snug">{p.pergunta}</legend>
        <div className="mt-4 grid gap-2.5">
          {p.alternativas.map((alt, i) => {
            const marcada = escolhida === i;
            return (
              <label
                key={i}
                className={`group flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 font-semibold transition duration-300 ${
                  marcada ? "border-tinta bg-white shadow-md" : "border-white bg-white/70 hover:-translate-y-0.5 hover:bg-white"
                }`}
              >
                <input
                  type="radio"
                  name={`q-${p.id}`}
                  className="peer sr-only"
                  checked={marcada}
                  onChange={() => setRespostas((r) => ({ ...r, [p.id]: i }))}
                />
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold transition peer-focus-visible:ring-4 peer-focus-visible:ring-marca-500/30 ${
                    marcada ? "bg-tinta text-white" : "bg-slate-100 text-tinta-suave group-hover:bg-marca-50"
                  }`}
                >
                  {LETRAS[i]}
                </span>
                {alt}
              </label>
            );
          })}
        </div>
      </fieldset>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setAtual((n) => n - 1)} disabled={atual === 0} className="btn-secundario disabled:opacity-40">
          <Icone nome="setaVoltar" tamanho={16} espessura={2.2} /> Anterior
        </button>
        {!ultima ? (
          <button type="button" onClick={() => setAtual((n) => n + 1)} disabled={escolhida === undefined} className="btn-primario group">
            Próxima <Icone nome="seta" tamanho={16} espessura={2.2} className="seta-anda" />
          </button>
        ) : (
          <button
            type="button"
            onClick={enviar}
            disabled={enviando || Object.keys(respostas).length < perguntas.length}
            className="btn-primario"
          >
            {enviando ? "Corrigindo…" : "Ver meu resultado"}
          </button>
        )}
      </div>
    </div>
  );
}

function Resultado({
  correcao,
  perguntas,
  respostas,
  aoRecomecar,
}: {
  correcao: Correcao;
  perguntas: PerguntaQuiz[];
  respostas: Record<string, number>;
  aoRecomecar: () => void;
}) {
  const pct = Math.round((correcao.acertos / correcao.total) * 100);
  const frase =
    pct === 100 ? "Gabaritou! Você mandou muito bem." : pct >= 70 ? "Muito bom! Confira abaixo o que faltou." : pct >= 40 ? "Bom começo! Leia as explicações e tente de novo." : "Tudo bem errar: é assim que se aprende. Leia as explicações e tente de novo!";
  return (
    <div className="flex flex-col gap-5" role="status">
      <div className="flex flex-col items-center gap-2 text-center">
        <div
          className="grid h-28 w-28 place-items-center rounded-full motion-safe:animate-surgir"
          style={{ background: `conic-gradient(#10b981 ${pct * 3.6}deg, rgb(255 255 255 / 0.8) 0deg)` }}
        >
          <span className="grid h-22 w-22 place-items-center rounded-full bg-white text-2xl font-extrabold tabular-nums">
            {correcao.acertos}/{correcao.total}
          </span>
        </div>
        <p className="text-xl font-extrabold">{frase}</p>
        <p className="text-sm font-medium text-tinta-suave">
          {correcao.salvo ? "Seu melhor resultado fica guardado na sua conta." : "Entre na sua conta para guardar o resultado e ganhar medalhas."}
        </p>
      </div>

      <ol className="flex flex-col gap-3">
        {perguntas.map((p, i) => {
          const c = correcao.itens.find((x) => x.pergunta_id === p.id);
          const acertou = c && c.escolhida === c.correta;
          return (
            <li key={p.id} className={`rounded-2xl border p-4 ${acertou ? "border-emerald-200 bg-emerald-50/80" : "border-red-200 bg-red-50/70"}`}>
              <p className="flex items-start gap-2 font-extrabold">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${acertou ? "bg-emerald-500" : "bg-red-500"}`}>
                  <Icone nome={acertou ? "check" : "fechar"} tamanho={13} espessura={3} />
                </span>
                {i + 1}. {p.pergunta}
              </p>
              <p className="mt-2 pl-8 text-sm font-medium">
                {!acertou && (
                  <>
                    Sua resposta: <b>{p.alternativas[respostas[p.id]]}</b>
                    <br />
                  </>
                )}
                Resposta certa: <b>{c ? p.alternativas[c.correta] : "—"}</b>
              </p>
              {c?.explicacao && <p className="mt-1.5 pl-8 text-sm font-medium text-tinta-suave">{c.explicacao}</p>}
            </li>
          );
        })}
      </ol>

      <button type="button" onClick={aoRecomecar} className="btn-secundario self-center">
        Responder de novo
      </button>
    </div>
  );
}
