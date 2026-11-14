import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";

import { db } from "./firebaseConfig";
import { agruparProdutos } from "./lotesEstoque";

export type StatusDoacao =
  | "pendente"
  | "em_contato"
  | "confirmado"
  | "recebido"
  | "cancelado";

export type Doacao = {
  id: string;
  produto: string;
  categoriaGeral: string;
  quantidade: number;
  tipoQuantidade: string;
  status: StatusDoacao;
  criadoEm: Date | null;
  validade: string;
  observacao: string;
  dataEntrega?: string;
  localEntrega?: string;
  comentarioAvaliacao?: string;
};

export type ItemNecessario = {
  id: string;
  nome: string;
  motivo: string;
  nivel: "alta" | "media";
  categoriaGeral: string;
  tipoQuantidade: string;
};

export const gruposCategoria = ["Alimentos", "Higiene", "Limpeza", "Outros"];
export const tiposQuantidade = ["unidades", "kg", "litros"];

export function paraData(valor: any): Date | null {
  if (!valor) return null;
  if (valor?.toDate) return valor.toDate();
  if (valor instanceof Date) return valor;

  const data = new Date(valor);
  return isNaN(data.getTime()) ? null : data;
}

/** Escuta as intenções de doação feitas por este doador. */
export function useMinhasDoacoes(uid?: string) {
  const [doacoes, setDoacoes] = useState<Doacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!uid) {
      setDoacoes([]);
      setCarregando(false);
      return;
    }

    const consulta = query(
      collection(db, "intencoes_doacao"),
      where("doadorUid", "==", uid)
    );

    const cancelar = onSnapshot(
      consulta,
      (snapshot) => {
        const lista = snapshot.docs
          .map((documento): Doacao => {
            const dados = documento.data() as any;

            return {
              id: documento.id,
              produto: String(
                dados.produto || dados.nomeProduto || dados.item || "Produto"
              ),
              categoriaGeral: String(dados.categoriaGeral || "Outros"),
              quantidade: Number(dados.quantidade || 0),
              tipoQuantidade: String(dados.tipoQuantidade || "unidades"),
              status: (dados.status || "pendente") as StatusDoacao,
              // serverTimestamp ainda pendente chega como null: usa agora.
              criadoEm: paraData(dados.criadoEm) || new Date(),
              validade: String(dados.validade || ""),
              observacao: String(dados.observacao || ""),
              dataEntrega: String(dados.dataEntrega || ""),
              localEntrega: String(dados.localEntrega || ""),
              comentarioAvaliacao: String(dados.comentarioAvaliacao || dados.motivoRecusa || ""),
            };
          })
          .sort(
            (a, b) =>
              (b.criadoEm?.getTime() || 0) - (a.criadoEm?.getTime() || 0)
          );

        setDoacoes(lista);
        setErro("");
        setCarregando(false);
      },
      (error) => {
        console.log(error);
        setErro("Não foi possível carregar suas doações agora.");
        setCarregando(false);
      }
    );

    return () => cancelar();
  }, [uid]);

  return { doacoes, carregando, erro };
}

/**
 * Itens que a Casa da Criança mais precisa: pedidos manuais da equipe
 * (itensPrioritarios) e produtos do estoque em falta ou com pouca quantidade.
 * Usa a mesma regra do formulário público "Quero doar".
 */
export function useItensNecessarios() {
  const [automaticos, setAutomaticos] = useState<ItemNecessario[]>([]);
  const [manuais, setManuais] = useState<ItemNecessario[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const cancelar = onSnapshot(
      collection(db, "alimentos"),
      (snapshot) => {
        const grupos = agruparProdutos(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        const lista: ItemNecessario[] = grupos
          .map((p): ItemNecessario | null => {
            const quantidade = p.totalDisponivel;
            const prioridade = p.lotes.some((l) => l.prioridadeDoacao === true || l.prioridade === true || l.itemPrioritario === true);
            let motivo = "";
            let nivel: "alta" | "media" = "media";
            if (quantidade <= 0) { motivo = "Em falta"; nivel = "alta"; }
            else if (quantidade < 10) motivo = "Estoque baixo";
            else if (prioridade) motivo = "Prioridade de doação";
            if (!motivo) return null;
            return { id: `estoque_${p.id}`, nome: p.nome, motivo, nivel,
              categoriaGeral: p.categoriaGeral, tipoQuantidade: p.tipoQuantidade };
          }).filter((p): p is ItemNecessario => p !== null);

        setAutomaticos(lista);
        setCarregando(false);
      },
      (error) => {
        console.log(error);
        setCarregando(false);
      }
    );

    return () => cancelar();
  }, []);

  useEffect(() => {
    const cancelar = onSnapshot(
      collection(db, "itensPrioritarios"),
      (snapshot) => {
        setManuais(
          snapshot.docs.map((documento): ItemNecessario => {
            const dados = documento.data() as any;
            const nivelBruto = String(
              dados.nivelPrioridadeDoacao || "alta"
            ).toLowerCase();

            return {
              id: `manual_${documento.id}`,
              nome: String(dados.nome || "").trim() || "Item solicitado",
              motivo:
                String(dados.motivo || "").trim() || "Pedido da cozinha",
              nivel: nivelBruto === "alta" ? "alta" : "media",
              categoriaGeral: String(dados.categoriaGeral || "Outros"),
              tipoQuantidade: String(dados.tipoQuantidade || "unidades"),
            };
          })
        );
      },
      (error) => console.log(error)
    );

    return () => cancelar();
  }, []);

  const itens = useMemo(() => {
    const todos = [...manuais, ...automaticos];
    const vistos = new Set<string>();

    return todos
      .sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "alta" ? -1 : 1))
      .filter((item) => {
        const chave = `${item.nome.toLowerCase()}|${item.tipoQuantidade.toLowerCase()}|${item.categoriaGeral.toLowerCase()}`;
        if (vistos.has(chave)) return false;
        vistos.add(chave);
        return true;
      });
  }, [manuais, automaticos]);

  return { itens, carregando };
}

export type PeriodoAnalise = "30" | "90" | "todos";

export const opcoesPeriodo: { label: string; value: PeriodoAnalise }[] = [
  { label: "Últimos 30 dias", value: "30" },
  { label: "Últimos 3 meses", value: "90" },
  { label: "Todo o período", value: "todos" },
];

export function filtrarPorPeriodo(
  doacoes: Doacao[],
  periodo: PeriodoAnalise,
  deslocamentoDias = 0
) {
  if (periodo === "todos") return deslocamentoDias === 0 ? doacoes : [];

  const dias = Number(periodo);
  const fim = Date.now() - deslocamentoDias * 86400000;
  const inicio = fim - dias * 86400000;

  return doacoes.filter((doacao) => {
    const t = doacao.criadoEm?.getTime() || 0;
    return t > inicio && t <= fim;
  });
}

export type FatiaCategoria = {
  grupo: string;
  itens: number;
  percentual: number;
};

/** Resumo do perfil de doação: não conta intenções canceladas. */
export function resumirDoacoes(doacoes: Doacao[]) {
  const validas = doacoes.filter((doacao) => doacao.status !== "cancelado");
  const totalItens = validas.reduce((soma, d) => soma + d.quantidade, 0);

  const porGrupo = new Map<string, number>();
  validas.forEach((d) =>
    porGrupo.set(d.categoriaGeral, (porGrupo.get(d.categoriaGeral) || 0) + d.quantidade)
  );

  const categorias: FatiaCategoria[] = [...porGrupo.entries()]
    .map(([grupo, itens]) => ({
      grupo,
      itens,
      percentual: totalItens > 0 ? Math.round((itens / totalItens) * 100) : 0,
    }))
    .sort((a, b) => b.itens - a.itens);

  return {
    quantidadeDoacoes: validas.length,
    totalItens,
    media: validas.length > 0 ? totalItens / validas.length : 0,
    categorias,
    predominante: categorias[0]?.grupo || "",
  };
}
