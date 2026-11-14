import { getIdToken } from "firebase/auth";
import { auth } from "./firebaseConfig";
import { agruparProdutos, LoteEstoque } from "./lotesEstoque";
import type { Necessidade } from "./assistenteEstoque";
import { calcularRanking } from "./assistenteRanking";
import type { ContextoOperacional } from "./contextoOperacional";

export type TurnoConversa = { papel: "usuario" | "assistente"; texto: string };
export type RespostaGemini = { texto: string; rota?: string; tituloRota?: string };

// Mesma Azure Function usada pelo K-Means; a chave GEMINI_API_KEY fica APENAS no Azure.
// Em outro ambiente, altere o endereço abaixo. Não coloque uma chave Gemini aqui.
const API_CHAT =
  "https://bitstorage-kmeans-api-grupo-hne4ckahhqbmcdcn.brazilsouth-01.azurewebsites.net/api/assistente-cozinha";

const ROTAS: Record<string, { rota: string; titulo: string }> = {
  estoque: { rota: "/(tabs)/estoque", titulo: "Abrir estoque" },
  alertas: { rota: "/(tabs)/avisos", titulo: "Ver alertas" },
  cadastro: { rota: "/(tabs)/cadastro", titulo: "Abrir cadastro" },
  planejamento: { rota: "/(tabs)/planejamento", titulo: "Abrir planejamento" },
  historico: { rota: "/(tabs)/historico", titulo: "Abrir histórico" },
  doacoes: { rota: "/(tabs)/doacoes", titulo: "Ver itens prioritários" },
  solicitacoes_doacao: { rota: "/(tabs)/solicitacoes_doacao", titulo: "Avaliar doações" },
  usuarios: { rota: "/(tabs)/usuarios", titulo: "Gerenciar usuários" },
};

/** Compartilha só inventário e necessidades, jamais nomes de doadores ou contas. */
export function montarContextoEstoque(lotes: LoteEstoque[], necessidades: Necessidade[], hoje = new Date()) {
  const agrupados = agruparProdutos(lotes, hoje);
  const selecionados = agrupados.slice(0, 200);
  return {
    dataConsulta: [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, "0"), String(hoje.getDate()).padStart(2, "0")].join("-"),
    totalProdutos: agrupados.length,
    parcial: agrupados.length > selecionados.length,
    produtos: selecionados.map((p) => ({
      nome: p.nome.slice(0, 90), categoria: p.categoria.slice(0, 70),
      unidade: p.tipoQuantidade.slice(0, 24),
      totalDisponivel: p.totalDisponivel, totalVencido: p.totalVencido,
      totalSemValidade: p.totalSemValidade,
      totalFisico: p.totalFisico,
      lotesParciais: p.lotes.length > 16,
      lotes: p.lotes.slice(0, 16).map((l) => ({
        quantidade: Math.max(0, Number(l.quantidade) || 0),
        validade: typeof l.validade === "string" ? l.validade.slice(0, 12) : "",
        descartado: l.situacaoLote === "descartado",
      })),
    })),
    rankingQuantidades: calcularRanking(agrupados, 5),
    necessidades: necessidades.slice(0, 60).map((n) => ({
      nome: String(n.nome || "").slice(0, 90),
      unidade: String(n.tipoQuantidade || "").slice(0, 24),
    })),
  };
}

export async function perguntarAoServidor(
  pergunta: string,
  historico: TurnoConversa[],
  lotes: LoteEstoque[],
  necessidades: Necessidade[],
  operacionais: ContextoOperacional,
): Promise<RespostaGemini> {
  const usuario = auth.currentUser;
  if (!usuario) throw new Error("Sua sessão expirou. Faça login novamente.");
  const token = await getIdToken(usuario);
  const controlador = new AbortController();
  const tempo = setTimeout(() => controlador.abort(), 48000);
  try {
    const resposta = await fetch(API_CHAT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      signal: controlador.signal,
      body: JSON.stringify({
        pergunta: pergunta.slice(0, 500),
        historico: historico.slice(-14).map((i) => ({
          papel: i.papel, texto: i.texto.slice(0, 650),
        })),
        estoque: montarContextoEstoque(lotes, necessidades),
        operacionais,
      }),
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      if (resposta.status === 401 || resposta.status === 403) throw new Error("Acesso ao assistente não autorizado para esta conta.");
      if (resposta.status === 429) throw new Error("O assistente recebeu muitas perguntas. Tente novamente em instantes.");
      if (resposta.status === 503) throw new Error(String(dados?.erro || "A IA ainda não está disponível no Azure.").slice(0, 180));
      if (resposta.status === 404) throw new Error("O endpoint do chat ainda não está publicado na Function App do Azure.");
      throw new Error(String(dados?.erro || "Não foi possível consultar a IA.").slice(0, 180));
    }
    const texto = String(dados?.texto || "").trim();
    if (!texto) throw new Error("O assistente recebeu uma resposta vazia.");
    const destino = typeof dados?.rota === "string" ? ROTAS[dados.rota] : undefined;
    return { texto: texto.slice(0, 2500), ...(destino ? { rota: destino.rota, tituloRota: destino.titulo } : {}) };
  } catch (erro) {
    if (erro instanceof Error && erro.name === "AbortError") throw new Error("A conexão com a IA demorou muito e foi interrompida.");
    if (erro instanceof TypeError) throw new Error("Não consegui conectar à API do Azure. Verifique a publicação, a rede e o CORS.");
    throw erro;
  } finally {
    clearTimeout(tempo);
  }
}
