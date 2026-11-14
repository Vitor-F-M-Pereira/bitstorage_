import { User } from "firebase/auth";
import { collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebaseConfig";
import {
  chaveDeProduto, diasAteVencer, LoteEstoque, loteConsumivel, loteDescartado,
  simularConsumoFEFO,
} from "./lotesEstoque";

function camposLog(lote: LoteEstoque, usuario: User, tipoUsuario: string, observacao: string) {
  const agora = new Date();
  return {
    produtoId: lote.id, nomeProduto: lote.nome || "Produto", categoria: lote.categoria || "Outros",
    categoriaGeral: lote.categoriaGeral || "Alimentos", tipoQuantidade: lote.tipoQuantidade || "unidades",
    validade: lote.validade || "", origem: lote.origem || "Não informada",
    registradoPorUid: usuario.uid, registradoPorTipo: tipoUsuario,
    observacao, data: serverTimestamp(),
    mes: String(agora.getMonth() + 1).padStart(2, "0"), ano: String(agora.getFullYear()),
  };
}

/** Transação única: deduz vários lotes por vencimento e grava cada retirada no histórico. */
export async function consumirProdutoFEFO(args: {
  idsLotes: string[]; chave: string; quantidade: number;
  usuario: User; tipoUsuario: string; observacao?: string;
}) {
  const { idsLotes, chave, quantidade, usuario, tipoUsuario, observacao = "Consumo por validade (FEFO)" } = args;
  if (!usuario?.uid || !["administrador", "cozinheiro"].includes(tipoUsuario)) throw new Error("Acesso não autorizado.");
  if (!idsLotes.length || idsLotes.length > 150 || idsLotes.length !== new Set(idsLotes).size) throw new Error("Lotes inválidos.");
  if (!Number.isFinite(quantidade) || quantidade <= 0) throw new Error("Quantidade inválida.");
  const refs = idsLotes.map((id) => doc(db, "alimentos", id));
  const operacaoId = doc(collection(db, "movimentacoes")).id;
  const retiradas = await runTransaction(db, async (tx) => {
    const [perfil, ...snaps] = await Promise.all([
      tx.get(doc(db, "usuarios", usuario.uid)),
      ...refs.map((ref) => tx.get(ref)),
    ]);
    if (!perfil.exists() || perfil.data().ativo === false || perfil.data().tipoUsuario !== tipoUsuario)
      throw new Error("Seu perfil não possui acesso para registrar consumo.");
    if (snaps.some((s) => !s.exists())) throw new Error("O estoque mudou. Atualize a tela e tente novamente.");
    const lotes = snaps.map((s) => ({ id: s.id, ...s.data() } as LoteEstoque));
    if (lotes.some((l) => chaveDeProduto(l) !== chave)) throw new Error("Os lotes mudaram de produto ou unidade. Atualize a tela.");
    const planejamento = simularConsumoFEFO(lotes, quantidade);
    for (const retirada of planejamento) {
      const lote = lotes.find((p) => p.id === retirada.loteId)!;
      const anterior = Number(lote.quantidade || 0);
      const atual = Math.max(0, Math.round((anterior - retirada.quantidade) * 1000000) / 1000000);
      tx.update(doc(db, "alimentos", lote.id), { quantidade: atual, atualizadoEm: serverTimestamp() });
      tx.set(doc(collection(db, "movimentacoes")), {
        ...camposLog(lote, usuario, tipoUsuario, observacao), tipo: "saida",
        operacaoGrupoId: operacaoId, metodoConsumo: "FEFO", quantidade: retirada.quantidade,
        quantidadeAnterior: anterior, quantidadeAtual: atual,
      });
    }
    return planejamento;
  });
  return retiradas;
}

/** O lote permanece no Firestore com saldo zero e status de descarte para auditoria. */
export async function descartarLoteVencido(args: {
  loteId: string; usuario: User; tipoUsuario: string; justificativa: string;
}) {
  const { loteId, usuario, tipoUsuario, justificativa } = args;
  if (!usuario?.uid || !["administrador", "cozinheiro"].includes(tipoUsuario)) throw new Error("Acesso não autorizado.");
  if (justificativa.trim().length < 5) throw new Error("Informe o motivo do descarte (mínimo de 5 caracteres).");
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "alimentos", loteId);
    const [perfil, snap] = await Promise.all([tx.get(doc(db, "usuarios", usuario.uid)), tx.get(ref)]);
    if (!perfil.exists() || perfil.data().ativo === false || perfil.data().tipoUsuario !== tipoUsuario)
      throw new Error("Seu perfil não possui acesso para registrar descarte.");
    if (!snap.exists()) throw new Error("O lote não foi encontrado.");
    const lote = { id: snap.id, ...snap.data() } as LoteEstoque;
    if (loteDescartado(lote)) throw new Error("Esse lote já foi descartado.");
    const dias = diasAteVencer(lote.validade);
    if (dias === null || dias >= 0) throw new Error("O descarte por vencimento é exclusivo para lotes com validade vencida.");
    const anterior = Number(lote.quantidade || 0);
    if (!(anterior > 0)) throw new Error("Esse lote não possui quantidade para descartar.");
    tx.update(ref, { quantidade: 0, situacaoLote: "descartado", descartadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() });
    tx.set(doc(collection(db, "movimentacoes")), {
      ...camposLog(lote, usuario, tipoUsuario, justificativa.trim()), tipo: "descarte",
      motivoDescarte: "validade_vencida", quantidade: anterior, quantidadeAnterior: anterior, quantidadeAtual: 0,
    });
  });
}

/** Corrige uma saída específica, sem reescrever a movimentação original. */
export async function corrigirSaida(args: {
  movimentoId: string; quantidadeCorreta: number; justificativa: string; usuario: User;
}) {
  const { movimentoId, quantidadeCorreta, justificativa, usuario } = args;
  if (!usuario?.uid) throw new Error("Faça login para corrigir a saída.");
  if (!Number.isFinite(quantidadeCorreta) || quantidadeCorreta < 0) throw new Error("Quantidade inválida.");
  if (justificativa.trim().length < 8) throw new Error("Explique o motivo da correção (mínimo de 8 caracteres).");
  await runTransaction(db, async (tx) => {
    const usuarioRef = doc(db, "usuarios", usuario.uid);
    const registroRef = doc(db, "movimentacoes", movimentoId);
    const [perfil, registro] = await Promise.all([tx.get(usuarioRef), tx.get(registroRef)]);
    if (!perfil.exists() || perfil.data().tipoUsuario !== "administrador" || perfil.data().ativo === false) throw new Error("Somente administradores ativos podem corrigir saídas.");
    if (!registro.exists() || registro.data().tipo !== "saida" || !registro.data().produtoId) throw new Error("Selecione um registro de saída válido.");
    const atualRegistrado = Number(registro.data().quantidadeCorrigida ?? registro.data().quantidade);
    if (!Number.isFinite(atualRegistrado) || atualRegistrado < 0) throw new Error("A saída possui uma quantidade inválida.");
    if (atualRegistrado === quantidadeCorreta) throw new Error("A quantidade já está correta.");
    const loteRef = doc(db, "alimentos", String(registro.data().produtoId));
    const snap = await tx.get(loteRef);
    if (!snap.exists()) throw new Error("O lote original não existe mais. Não é possível ajustar o saldo automaticamente.");
    const lote = { id: snap.id, ...snap.data() } as LoteEstoque;
    if (loteDescartado(lote)) throw new Error("Esse lote foi descartado. Verifique o histórico antes de corrigir a saída.");
    const antes = Number(lote.quantidade || 0);
    const depois = Math.round((antes + atualRegistrado - quantidadeCorreta) * 1000000) / 1000000;
    if (depois < 0) throw new Error("A correção retiraria mais do que existe no lote atualmente.");
    tx.update(loteRef, { quantidade: depois, atualizadoEm: serverTimestamp() });
    tx.update(registroRef, { quantidadeCorrigida: quantidadeCorreta, corrigidoEm: serverTimestamp() });
    const agora = new Date();
    tx.set(doc(collection(db, "movimentacoes")), {
      ...camposLog(lote, usuario, "administrador", justificativa.trim()),
      registradoPorNome: String(perfil.data().nome || usuario.email || "Administrador"),
      tipo: "correcao_saida", movimentoCorrigidoId: movimentoId,
      quantidade: Math.abs(atualRegistrado - quantidadeCorreta),
      quantidadeSaidaAnterior: atualRegistrado, quantidadeSaidaCorrigida: quantidadeCorreta,
      quantidadeAnterior: antes, quantidadeAtual: depois,
      justificativa: justificativa.trim(),
      mes: String(agora.getMonth() + 1).padStart(2, "0"), ano: String(agora.getFullYear()),
    });
  });
}
