/** Estado da conversa mantido SOMENTE em memoria enquanto a conta esta logada.
 *  Nenhuma mensagem e persistida no Firestore/AsyncStorage.
 */
import { onAuthStateChanged } from "firebase/auth";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import type { ContextoConversa } from "./assistenteConversacional";
import { auth } from "./firebaseConfig";
import { limparCacheOperacional } from "./contextoOperacional";

export type MensagemAssistente = {
  id: number;
  autor: "usuario" | "assistente";
  texto: string;
  rota?: string;
  tituloRota?: string;
  fonte?: "estoque" | "orientacao" | "ajuda" | "ia";
};
let proximoId = 0;
const CHAVE_SESSAO_WEB = "bitstorage.assistente.sessao.v1";
export function apagarConversaWeb() {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try { window.sessionStorage.removeItem(CHAVE_SESSAO_WEB); } catch { /* bloqueio de armazenamento */ }
}
export function criarMensagem(autor: MensagemAssistente["autor"], texto: string, extra: Partial<MensagemAssistente> = {}): MensagemAssistente {
  return { id: ++proximoId, autor, texto, ...extra };
}
export function boasVindas(): MensagemAssistente {
  return criarMensagem("assistente", "Oi! Posso ajudar com o estoque, o planejamento e as funções do BitStorage. O que você precisa saber?", { fonte: "ajuda" });
}

type EstadoIA = "nao_verificada" | "conectada" | "indisponivel";
function useEstadoAssistente() {
  const [mensagens, setMensagens] = useState<MensagemAssistente[]>(() => [boasVindas()]);
  const [pergunta, setPergunta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [contexto, setContexto] = useState<ContextoConversa>({});
  const [estadoIA, setEstadoIA] = useState<EstadoIA>("nao_verificada");
  const [detalheIA, setDetalheIA] = useState("");
  const [avaliacoes, setAvaliacoes] = useState<Record<number, "util" | "melhorar">>({});
  const bloqueio = useRef(false);
  const proximaTentativaIA = useRef(0);
  const geracao = useRef(0);
  const ultimoUid = useRef<string | null>(auth.currentUser?.uid ?? null);
  const [hidratado, setHidratado] = useState(false);

  function limpar() {
    geracao.current += 1;
    bloqueio.current = false;
    proximaTentativaIA.current = 0;
    setMensagens([boasVindas()]);
    setPergunta("");
    setEnviando(false);
    setContexto({});
    setEstadoIA("nao_verificada");
    setDetalheIA("");
    setAvaliacoes({});
  }

  useEffect(() => {
    const parar = onAuthStateChanged(auth, (usuario) => {
      const atual = usuario?.uid ?? null;
      if (ultimoUid.current !== atual) {
        ultimoUid.current = atual;
        limpar();
        limparCacheOperacional();
      }
      if (!atual) apagarConversaWeb();
      else if (Platform.OS === "web" && typeof window !== "undefined") {
        try {
          const salvo = JSON.parse(window.sessionStorage.getItem(CHAVE_SESSAO_WEB) || "null");
          if (salvo?.uid === atual && Array.isArray(salvo.mensagens)) {
            const validas = salvo.mensagens.slice(-50).filter((m: any) =>
              Number.isSafeInteger(m?.id) && (m.autor === "usuario" || m.autor === "assistente") && typeof m.texto === "string"
            ).map((m: MensagemAssistente) => ({ ...m, texto: m.texto.slice(0, 2500) }));
            if (validas.length) {
              proximoId = Math.max(proximoId, ...validas.map((m: MensagemAssistente) => m.id));
              setMensagens(validas);
            }
            if (typeof salvo.pergunta === "string") setPergunta(salvo.pergunta.slice(0, 500));
            if (salvo.contexto && typeof salvo.contexto === "object") setContexto(salvo.contexto);
            if (salvo.avaliacoes && typeof salvo.avaliacoes === "object") setAvaliacoes(salvo.avaliacoes);
          }
        } catch { /* dados locais corrompidos nao impedem login */ }
      }
      setHidratado(true);
    });
    return () => { parar(); limparCacheOperacional(); };
  }, []);

  useEffect(() => {
    if (!hidratado || !ultimoUid.current || Platform.OS !== "web" || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(CHAVE_SESSAO_WEB, JSON.stringify({
        uid: ultimoUid.current, mensagens: mensagens.slice(-50), pergunta, contexto, avaliacoes,
      }));
    } catch { /* pode falhar no modo privado; o chat continua em memoria */ }
  }, [hidratado, mensagens, pergunta, contexto, avaliacoes]);

  return { mensagens, setMensagens, pergunta, setPergunta, enviando, setEnviando,
    contexto, setContexto, estadoIA, setEstadoIA, detalheIA, setDetalheIA,
    avaliacoes, setAvaliacoes, bloqueio, proximaTentativaIA, geracao, limpar };
}

type ValorSessao = ReturnType<typeof useEstadoAssistente>;
const SessaoContexto = createContext<ValorSessao | null>(null);
export function AssistenteSessaoProvider({ children }: { children: React.ReactNode }) {
  const valor = useEstadoAssistente();
  return <SessaoContexto.Provider value={valor}>{children}</SessaoContexto.Provider>;
}
export function useAssistenteSessao(): ValorSessao {
  const valor = useContext(SessaoContexto);
  if (!valor) throw new Error("AssistenteConversa precisa estar dentro do AssistenteSessaoProvider.");
  return valor;
}
