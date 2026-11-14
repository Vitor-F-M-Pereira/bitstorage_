/** Leituras operacionais por demanda, sem novos campos/colecoes no Firebase.
 *  NUNCA inclui UID, nome, email, telefone ou contato de doadores/usuarios.
 *  O Firestore segue como fonte de verdade; a IA recebe somente um resumo de leitura.
 */
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "./firebaseConfig";

export type RegistroDoacaoAssistente = { produto: string; quantidade: number; unidade: string; data: string; simulado: boolean };
export type RegistroMovimentoAssistente = { produto: string; quantidade: number; unidade: string; tipo: string; data: string };
export type PlanoAssistente = { data: string; refeicao: string; ingredientes: string };
export type ContextoOperacional = {
  doacoes: RegistroDoacaoAssistente[];
  movimentacoes: RegistroMovimentoAssistente[];
  planejamento: PlanoAssistente[];
  fontes: { doacoes: boolean; movimentacoes: boolean; planejamento: boolean };
  recortes: { doacoes: boolean; movimentacoes: boolean; planejamento: boolean };
};

const limitarTexto = (v: unknown, max = 110) => typeof v === "string" ? v.trim().slice(0, max) : "";
const numero = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, 10000000) : 0;
const dataLocal = (v: Date) => `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
function converterData(v: any): string {
  if (typeof v === "string") return limitarTexto(v, 30);
  const data = v && typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : null;
  return data instanceof Date && !Number.isNaN(data.getTime()) ? data.toISOString() : "";
}

let cache: { uid: string; perfil: string; atualizado: number; dados: ContextoOperacional } | null = null;
let pendente: { uid: string; perfil: string; promise: Promise<ContextoOperacional> } | null = null;
let versao = 0;
export function limparCacheOperacional() { versao += 1; cache = null; pendente = null; }

/** Limite fixo de leituras e TTL curto; evita carregar historico inteiro a cada pergunta. */
export async function consultarContextoOperacional(uid: string, perfil: string): Promise<ContextoOperacional> {
  if (cache && cache.uid === uid && cache.perfil === perfil && Date.now() - cache.atualizado < 30_000) return cache.dados;
  if (pendente && pendente.uid === uid && pendente.perfil === perfil) return pendente.promise;
  const versaoConsulta = ++versao;
  const agora = new Date();
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 7);
  const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 21);
  const tarefa = (async () => {
    const resultados = await Promise.allSettled([
      getDocs(query(collection(db, "doacoes"), orderBy("data", "desc"), limit(40))),
      getDocs(query(collection(db, "movimentacoes"), orderBy("data", "desc"), limit(60))),
      getDocs(query(collection(db, "planejamento_cozinha"), where("data", ">=", dataLocal(inicio)), where("data", "<=", dataLocal(fim)), limit(40))),
    ]);
    const fontes = { doacoes: resultados[0].status === "fulfilled", movimentacoes: resultados[1].status === "fulfilled", planejamento: resultados[2].status === "fulfilled" };
    const dados: ContextoOperacional = { doacoes: [], movimentacoes: [], planejamento: [], fontes,
      recortes: { doacoes: false, movimentacoes: false, planejamento: false } };
    if (resultados[0].status === "fulfilled") {
      dados.recortes.doacoes = resultados[0].value.size === 40;
      dados.doacoes = resultados[0].value.docs.map((doc) => {
        const d = doc.data();
        return { produto: limitarTexto(d.produto || d.nomeProduto), quantidade: numero(d.quantidade),
          unidade: limitarTexto(d.tipoQuantidade || d.unidade, 25), data: converterData(d.data || d.criadoEm),
          simulado: d.dadoSimulado === true };
      }).filter((d) => d.produto && d.data);
    }
    if (resultados[1].status === "fulfilled") {
      dados.recortes.movimentacoes = resultados[1].value.size === 60;
      dados.movimentacoes = resultados[1].value.docs.map((doc) => {
        const d = doc.data();
        return { produto: limitarTexto(d.nomeProduto), quantidade: numero(d.quantidade),
          unidade: limitarTexto(d.tipoQuantidade, 25), tipo: limitarTexto(d.tipo, 25), data: converterData(d.data) };
      }).filter((d) => d.produto && d.data && ["entrada", "saida", "descarte"].includes(d.tipo));
      // A cozinheira pode consultar uso/consumo, mas nao recebe operacoes administrativas de auditoria.
      if (perfil !== "administrador") dados.movimentacoes = dados.movimentacoes.filter((m) => m.tipo === "saida");
    }
    if (resultados[2].status === "fulfilled") {
      dados.recortes.planejamento = resultados[2].value.size === 40;
      dados.planejamento = resultados[2].value.docs.map((doc) => {
        const d = doc.data();
        return { data: limitarTexto(d.data, 10), refeicao: limitarTexto(d.titulo, 125),
          ingredientes: limitarTexto(d.ingredientesTexto, 350) };
      }).filter((p) => p.data && p.refeicao);
    }
    // Nao publicar resultado antigo se o usuario trocou a conta enquanto consultavamos.
    if (versaoConsulta === versao) cache = { uid, perfil, dados, atualizado: Date.now() };
    return dados;
  })();
  pendente = { uid, perfil, promise: tarefa };
  try { return await tarefa; } finally {
    if (pendente?.promise === tarefa) pendente = null;
  }
}
