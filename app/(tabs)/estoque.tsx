import ScrollFormulario from "../../components/ScrollFormulario";
import { Alert } from "../../services/alertaUniversal";
import { Ionicons } from "@expo/vector-icons";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,

  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import CampoSelecao from "../../components/CampoSelecao";
import { auth, db } from "../../services/firebaseConfig";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";
import { pontuacaoBusca } from "../../services/buscaInteligente";
import { agruparProdutos, diasAteVencer, estoqueBaixoAgrupado, loteDescartado, ProdutoAgrupado, simularConsumoFEFO } from "../../services/lotesEstoque";
import { consumirProdutoFEFO, descartarLoteVencido } from "../../services/movimentacaoLotes";
import PageHeader from "../../components/PageHeader";
import LabelBotao from "../../components/LabelBotao";
import SecaoRecolhivel from "../../components/SecaoRecolhivel";
import ListaProgressiva from "../../components/ListaProgressiva";
import CampoTexto from "../../components/CampoTexto";
import CategoriaBadge from "../../components/CategoriaBadge";
import FiltrosRapidos from "../../components/FiltrosRapidos";
import { feedback } from "../../services/feedbackUI";

const gruposCategoria = ["Todos", "Alimentos", "Limpeza", "Higiene", "Outros"];

const categoriasPorGrupo = {
  Alimentos: [
    "Grãos e cereais",
    "Massas",
    "Enlatados e conservas",
    "Leites e derivados",
    "Carnes e proteínas",
    "Hortifruti",
    "Bebidas",
  ],
  Limpeza: ["Produtos de limpeza"],
  Higiene: ["Higiene pessoal"],
  Outros: ["Outros"],
};

const tiposQuantidade = ["unidades", "kg", "litros"];

export default function Estoque() {
  useThemeRevision();
  const [tipoUsuario, setTipoUsuario] = useState("");

  const [alimentos, setAlimentos] = useState<any[]>([]);
  const [busca, setBusca] = useState("");
  const [filtroGrupo, setFiltroGrupo] = useState("Todos");
  const [filtroCategoria, setFiltroCategoria] = useState("Todas");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroOrigem, setFiltroOrigem] = useState("Todas");

  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [modalEdicaoVisivel, setModalEdicaoVisivel] = useState(false);

  const [nome, setNome] = useState("");
  const [categoriaGeral, setCategoriaGeral] = useState("Alimentos");
  const [categoria, setCategoria] = useState("Grãos e cereais");
  const [quantidade, setQuantidade] = useState("");
  const [tipoQuantidade, setTipoQuantidade] = useState("unidades");
  const [validade, setValidade] = useState("");
  const [origem, setOrigem] = useState("Doação");
  const [origemDoacao, setOrigemDoacao] = useState("");
  const [precoCompra, setPrecoCompra] = useState("");

  const [modalVisivel, setModalVisivel] = useState(false);
  const [tipoMovimentacao, setTipoMovimentacao] = useState("");
  const [itemSelecionado, setItemSelecionado] = useState<any | null>(null);
  const [valorMovimentacao, setValorMovimentacao] = useState("");
  const [observacaoMovimentacao, setObservacaoMovimentacao] = useState("");

  const [carregandoAcao, setCarregandoAcao] = useState(false);
  const [idProcessando, setIdProcessando] = useState<string | null>(null);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [itensExpandidos, setItensExpandidos] = useState<Record<string, boolean>>({});
  const [loteParaDescarte, setLoteParaDescarte] = useState<any | null>(null);
  const [motivoDescarte, setMotivoDescarte] = useState("Produto vencido; retirado da despensa.");
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  const ehAdministrador = tipoUsuario === "administrador";
  const ehCozinheiro = tipoUsuario === "cozinheiro";
  const podeMovimentar = ehAdministrador || ehCozinheiro;
  const podeExcluir = ehAdministrador;
  const podeEditar = ehAdministrador || ehCozinheiro;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) { setTipoUsuario(""); return; }

      try {
        const usuarioRef = doc(db, "usuarios", usuario.uid);
        const usuarioSnap = await getDoc(usuarioRef);

        if (usuarioSnap.exists()) {
          const dados = usuarioSnap.data();

          setTipoUsuario(
            String(dados.tipoUsuario || "").toLowerCase()
          );
        } else {
          setTipoUsuario("");
        }
      } catch (error) {
        console.log(error);
        setTipoUsuario("");
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "alimentos"),
      (snapshot) => {
        const lista: any[] = [];

        snapshot.forEach((documento) => {
          lista.push({
            id: documento.id,
            ...documento.data(),
          });
        });

        lista.sort((a, b) => {
          const nomeA = String(a.nome || "").toLowerCase();
          const nomeB = String(b.nome || "").toLowerCase();

          return nomeA.localeCompare(nomeB);
        });

        setAlimentos(lista);
        setCarregandoLista(false);
      },
      (error) => {
        console.log(error);
        setCarregandoLista(false);
        Alert.alert("Erro", "Não foi possível atualizar os alimentos.");
      }
    );

    return () => unsubscribe();
  }, []);

  const definirCategoriaGeral = (categoriaSelecionada: string) => {
    if (
      [
        "Grãos e cereais",
        "Massas",
        "Enlatados e conservas",
        "Leites e derivados",
        "Carnes e proteínas",
        "Hortifruti",
        "Bebidas",
      ].includes(categoriaSelecionada)
    ) {
      return "Alimentos";
    }

    if (categoriaSelecionada === "Produtos de limpeza") {
      return "Limpeza";
    }

    if (categoriaSelecionada === "Higiene pessoal") {
      return "Higiene";
    }

    return "Outros";
  };

  const selecionarGrupoEdicao = (grupo: string) => {
    const categorias =
      categoriasPorGrupo[grupo as keyof typeof categoriasPorGrupo] || ["Outros"];

    setCategoriaGeral(grupo);
    setCategoria(categorias[0]);
  };

  const formatarData = (texto: string) => {
    const numeros = texto.replace(/\D/g, "");
    let dataFormatada = numeros;

    if (numeros.length > 2) {
      dataFormatada = numeros.slice(0, 2) + "/" + numeros.slice(2);
    }

    if (numeros.length > 4) {
      dataFormatada =
        numeros.slice(0, 2) +
        "/" +
        numeros.slice(2, 4) +
        "/" +
        numeros.slice(4, 8);
    }

    setValidade(dataFormatada);
  };

  const converterDataBrasileira = (data: string) => {
    if (!data) return null;

    const partes = String(data).split("/");
    if (partes.length !== 3) return null;

    const dia = Number(partes[0]);
    const mes = Number(partes[1]);
    const ano = Number(partes[2]);

    if (
      !dia ||
      !mes ||
      !ano ||
      dia < 1 ||
      dia > 31 ||
      mes < 1 ||
      mes > 12
    ) {
      return null;
    }

    const dataConvertida = new Date(ano, mes - 1, dia);

    if (
      dataConvertida.getDate() !== dia ||
      dataConvertida.getMonth() !== mes - 1 ||
      dataConvertida.getFullYear() !== ano
    ) {
      return null;
    }

    return dataConvertida;
  };

  const calcularDiasRestantes = (dataValidade: string) => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const dataConvertida = converterDataBrasileira(dataValidade);
    if (!dataConvertida) return null;

    dataConvertida.setHours(0, 0, 0, 0);

    const diferenca = dataConvertida.getTime() - hoje.getTime();

    return Math.ceil(diferenca / (1000 * 60 * 60 * 24));
  };

  const calcularStatusVencimento = (dataValidade: string) => {
    const dias = calcularDiasRestantes(dataValidade);

    if (dias === null) return "Data inválida";
    if (dias < 0) return "Vencido";
    if (dias <= 7) return "Usar em breve";

    return "Dentro do prazo";
  };

  const verificarEstoqueBaixo = (item: any) => {
    const quantidadeAtual = Number(item.quantidade || 0);
    const tipo = String(item.tipoQuantidade || "").toLowerCase();

    if (quantidadeAtual <= 0) return false;

    if (tipo === "kg" || tipo === "litros") {
      return quantidadeAtual <= 2;
    }

    return quantidadeAtual <= 5;
  };

  const converterValorMonetario = (valor: string) => {
    if (!valor) return 0;

    const valorLimpo = String(valor)
      .replace("R$", "")
      .replace(/\s/g, "")
      .replace(/\./g, "")
      .replace(",", ".");

    const valorNumerico = Number(valorLimpo);

    if (isNaN(valorNumerico)) return 0;

    return valorNumerico;
  };

  const formatarMoeda = (valor: any) => {
    const numero = Number(valor || 0);

    return numero.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  };

  const limparEdicao = () => {
    if (carregandoAcao) return;

    setIdEditando(null);
    setNome("");
    setCategoriaGeral("Alimentos");
    setCategoria("Grãos e cereais");
    setQuantidade("");
    setTipoQuantidade("unidades");
    setValidade("");
    setOrigem("Doação");
    setOrigemDoacao("");
    setPrecoCompra("");
    setModalEdicaoVisivel(false);
  };

  const editarAlimento = (item: any) => {
    if (carregandoAcao) return;

    if (!podeEditar) {
      Alert.alert(
        "Acesso negado",
        "Você não possui permissão para editar itens."
      );
      return;
    }

    const grupo = item.categoriaGeral || definirCategoriaGeral(item.categoria);

    setIdEditando(item.id);
    setNome(item.nome || "");
    setCategoriaGeral(grupo);
    setCategoria(item.categoria || "Grãos e cereais");
    setQuantidade(String(item.quantidade || ""));
    setTipoQuantidade(item.tipoQuantidade || "unidades");
    setValidade(item.validade || "");
    setOrigem(item.origem || "Doação");
    setOrigemDoacao(item.origemDoacao || item.detalheOrigem || "");
    setPrecoCompra(
      item.precoCompra ? String(item.precoCompra).replace(".", ",") : ""
    );

    setModalEdicaoVisivel(true);
  };

  const salvarEdicao = async () => {
    if (!idEditando || carregandoAcao) return;

    if (!nome.trim() || !quantidade.trim() || !validade.trim()) {
      Alert.alert("Atenção", "Preencha nome, quantidade e validade.");
      return;
    }

    if (isNaN(Number(quantidade)) || Number(quantidade) < 0) {
      Alert.alert("Atenção", "Digite uma quantidade válida.");
      return;
    }

    const dataValidade = converterDataBrasileira(validade);

    if (!dataValidade) {
      Alert.alert("Atenção", "Digite a validade no formato DD/MM/AAAA.");
      return;
    }

    const precoCompraConvertido =
      origem === "Compra" ? converterValorMonetario(precoCompra) : 0;

    if (origem === "Compra" && precoCompra.trim() && precoCompraConvertido <= 0) {
      Alert.alert("Atenção", "Digite um valor de compra válido.");
      return;
    }

    const detalheOrigem =
      origem === "Compra"
        ? "Compra realizada pela instituição"
        : origemDoacao.trim()
        ? origemDoacao.trim()
        : "Doação sem origem informada";

    try {
      setCarregandoAcao(true);
      setIdProcessando(idEditando);

      const dadosNovos = {
        nome: nome.trim(), categoria, categoriaGeral,
        quantidade: Number(quantidade), tipoQuantidade, validade,
        validadeData: dataValidade, origem, detalheOrigem,
        origemDoacao: origem === "Doação" ? detalheOrigem : "",
        precoCompra: precoCompraConvertido, atualizadoEm: serverTimestamp(),
      };
      const registroId = idEditando;
      await runTransaction(db, async (transacao) => {
        const alimentoRef = doc(db, "alimentos", registroId);
        const antigoSnap = await transacao.get(alimentoRef);
        if (!antigoSnap.exists()) throw new Error("O produto foi excluído por outro usuário.");
        const antigo = antigoSnap.data();
        const dataAgora = new Date();
        transacao.update(alimentoRef, dadosNovos);
        const logRef = doc(collection(db, "movimentacoes"));
        transacao.set(logRef, {
          produtoId: registroId, nomeProduto: dadosNovos.nome,
          tipo: "edicao", categoria, categoriaGeral,
          quantidade: Math.abs(Number(antigo.quantidade || 0) - Number(quantidade)),
          quantidadeAnterior: Number(antigo.quantidade || 0), quantidadeAtual: Number(quantidade),
          tipoQuantidade, origem, detalheOrigem, precoCompra: precoCompraConvertido,
          registradoPorTipo: tipoUsuario, registradoPorUid: auth.currentUser?.uid || "",
          data: serverTimestamp(), mes: String(dataAgora.getMonth()+1).padStart(2,"0"), ano: String(dataAgora.getFullYear()),
          observacao: "Edição dos dados do item",
          dadosAntes: { nome: String(antigo.nome || ""), categoria: String(antigo.categoria || ""), quantidade: Number(antigo.quantidade || 0), tipoQuantidade: String(antigo.tipoQuantidade || ""), validade: String(antigo.validade || "") },
          dadosDepois: { nome: dadosNovos.nome, categoria, quantidade: Number(quantidade), tipoQuantidade, validade },
        });
      });

      feedback.sucesso("Item atualizado com sucesso.");
      setModalEdicaoVisivel(false);
      setIdEditando(null);
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível atualizar o item.");
    } finally {
      setCarregandoAcao(false);
      setIdProcessando(null);
    }
  };

  const abrirModalMovimentacao = (item: any, tipo: string) => {
    if (carregandoAcao) return;

    if (!podeMovimentar) {
      Alert.alert(
        "Acesso negado",
        "Você não possui permissão para alterar a quantidade do estoque."
      );
      return;
    }

    setItemSelecionado(item);
    setTipoMovimentacao(tipo);
    setValorMovimentacao("");
    setObservacaoMovimentacao("");
    setModalVisivel(true);
  };

  const fecharModalMovimentacao = () => {
    if (carregandoAcao) return;

    setModalVisivel(false);
    setItemSelecionado(null);
    setTipoMovimentacao("");
    setValorMovimentacao("");
    setObservacaoMovimentacao("");
  };

  const registrarMovimentacao = async () => {
    try {
      if (carregandoAcao) return;

      if (!itemSelecionado) return;

      const quantidadeMovimentada = Number(valorMovimentacao.replace(",", "."));
      if (!Number.isFinite(quantidadeMovimentada) || quantidadeMovimentada <= 0) {
        Alert.alert("Atenção", "Digite uma quantidade válida.");
        return;
      }
      const observacaoFinal = observacaoMovimentacao.trim() ||
        (tipoMovimentacao === "entrada" ? "Entrada de estoque" : "Saída de estoque");
      setCarregandoAcao(true);
      setIdProcessando(itemSelecionado.id);
      const itemId = itemSelecionado.id;
      const tipoAtual = tipoMovimentacao;
      if (tipoAtual === "saida" && itemSelecionado.chave) {
        if (!auth.currentUser) throw new Error("Entre novamente na conta para registrar o consumo.");
        await consumirProdutoFEFO({
          idsLotes: itemSelecionado.lotes.map((p: any) => p.id),
          chave: itemSelecionado.chave, quantidade: quantidadeMovimentada,
          usuario: auth.currentUser, tipoUsuario, observacao: observacaoFinal,
        });
      } else {
      await runTransaction(db, async (transacao) => {
        const alimentoRef = doc(db, "alimentos", itemId);
        const snap = await transacao.get(alimentoRef);
        if (!snap.exists()) throw new Error("O item foi removido. Atualize a lista.");
        const item = snap.data();
        const anterior = Number(item.quantidade || 0);
        if (tipoAtual === "entrada" && (item.situacaoLote === "descartado" || diasAteVencer(item.validade) === null || diasAteVencer(item.validade)! < 0))
          throw new Error("Não é possível acrescentar estoque a lote descartado, vencido ou sem validade válida. Cadastre um novo lote.");
        if (!Number.isFinite(anterior)) throw new Error("Quantidade atual inválida.");
        const atual = anterior + (tipoAtual === "entrada" ? quantidadeMovimentada : -quantidadeMovimentada);
        if (atual < 0) throw new Error("Não é possível consumir mais do que há no estoque.");
        const hoje = new Date();
        transacao.update(alimentoRef, { quantidade: atual, atualizadoEm: serverTimestamp() });
        transacao.set(doc(collection(db, "movimentacoes")), {
          produtoId: itemId, nomeProduto: item.nome || "Produto",
          categoria: item.categoria || "Não informada",
          categoriaGeral: item.categoriaGeral || definirCategoriaGeral(item.categoria),
          tipo: tipoAtual, quantidade: quantidadeMovimentada,
          quantidadeAnterior: anterior, quantidadeAtual: atual,
          tipoQuantidade: item.tipoQuantidade || "unidades",
          origem: item.origem || "Não informada", detalheOrigem: item.detalheOrigem || "",
          origemDoacao: item.origemDoacao || "", precoCompra: item.precoCompra || 0,
          observacao: observacaoFinal, registradoPorTipo: tipoUsuario,
          registradoPorUid: auth.currentUser?.uid || "",
          data: serverTimestamp(), mes: String(hoje.getMonth()+1).padStart(2,"0"), ano: String(hoje.getFullYear()),
        });
      });
      }

      feedback.sucesso(tipoMovimentacao === "entrada"
        ? "Quantidade adicionada ao estoque." : "Saída registrada com sucesso.");

      setModalVisivel(false);
      setItemSelecionado(null);
      setValorMovimentacao("");
      setObservacaoMovimentacao("");
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", error instanceof Error ? error.message : "Não foi possível salvar esta alteração.");
    } finally {
      setCarregandoAcao(false);
      setIdProcessando(null);
    }
  };

  const confirmarExclusao = (item: any) => {
    if (carregandoAcao) return;

    if (!podeExcluir) {
      Alert.alert(
        "Acesso negado",
        "Somente administradores podem excluir itens do estoque."
      );
      return;
    }

    Alert.alert(
      "Confirmar exclusão",
      `Tem certeza que deseja excluir "${item.nome}" do estoque?`,
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Excluir item",
          style: "destructive",
          onPress: () => excluirAlimento(item),
        },
      ]
    );
  };

  const excluirAlimento = async (item: any) => {
    try {
      if (carregandoAcao) return;

      setCarregandoAcao(true);
      setIdProcessando(item.id);

      const lote = writeBatch(db);
      lote.set(doc(collection(db, "movimentacoes")), {
        produtoId: item.id,
        nomeProduto: item.nome,
        categoria: item.categoria || "Não informada",
        categoriaGeral: item.categoriaGeral || definirCategoriaGeral(item.categoria),
        tipo: "exclusao",
        quantidade: Number(item.quantidade || 0),
        quantidadeAnterior: Number(item.quantidade || 0),
        quantidadeAtual: 0,
        tipoQuantidade: item.tipoQuantidade || "unidades",
        origem: item.origem || "Não informada",
        detalheOrigem: item.detalheOrigem || "",
        origemDoacao: item.origemDoacao || "",
        precoCompra: item.precoCompra || 0,
        observacao: "Item excluído do estoque",
        registradoPorTipo: tipoUsuario,
        registradoPorUid: auth.currentUser?.uid || "",
        data: new Date(),
        mes: String(new Date().getMonth() + 1).padStart(2, "0"),
        ano: String(new Date().getFullYear()),
      });

      lote.delete(doc(db, "alimentos", item.id));
      await lote.commit();

      feedback.sucesso("Item excluído do estoque.");
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível excluir o item.");
    } finally {
      setCarregandoAcao(false);
      setIdProcessando(null);
    }
  };

  const alimentosComStatus = alimentos.map((item) => {
    const grupo = item.categoriaGeral || definirCategoriaGeral(item.categoria);
    const status = calcularStatusVencimento(item.validade);
    const dias = calcularDiasRestantes(item.validade);
    const quantidadeAtual = Number(item.quantidade || 0);
    const estoqueBaixo = verificarEstoqueBaixo(item);

    return {
      ...item,
      categoriaGeral: grupo,
      status,
      dias,
      quantidadeAtual,
      estoqueBaixo,
      zerado: quantidadeAtual <= 0,
    };
  });

  // Os documentos antigos continuam individuais no Firestore: cada um é um lote.
  // O agrupamento é visual e usa nome+categoria+unidade, nunca busca aproximada.
  const produtos = agruparProdutos(alimentosComStatus);
  const estoqueBaixoProduto = estoqueBaixoAgrupado;
  const produtosFiltrados = produtos.filter((p) => {
    if (pontuacaoBusca(busca, [p.nome, p.categoria, p.categoriaGeral, ...p.lotes.map((l) => l.origem)]) <= 0) return false;
    if (filtroGrupo !== "Todos" && p.categoriaGeral !== filtroGrupo) return false;
    if (filtroCategoria !== "Todas" && p.categoria !== filtroCategoria) return false;
    if (filtroOrigem !== "Todas" && !p.lotes.some((l) => l.origem === filtroOrigem)) return false;
    if (filtroStatus === "proximos") return p.qtdLotesProximos > 0;
    if (filtroStatus === "vencidos") return p.qtdLotesVencidos > 0;
    if (filtroStatus === "validos") return p.totalDisponivel > 0;
    if (filtroStatus === "baixo") return estoqueBaixoProduto(p);
    if (filtroStatus === "zerados") return p.totalDisponivel <= 0 && p.totalFisico <= 0;
    return true;
  }).sort((a, b) => busca.trim()
    ? pontuacaoBusca(busca, [b.nome, b.categoria]) - pontuacaoBusca(busca, [a.nome, a.categoria])
    : a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));

  const totalVencidos = produtos.reduce((n, p) => n + p.qtdLotesVencidos, 0);
  const totalProximos = produtos.reduce((n, p) => n + p.qtdLotesProximos, 0);
  const totalEstoqueBaixo = produtos.filter(estoqueBaixoProduto).length;
  const totalZerados = produtos.filter((p) => p.totalDisponivel <= 0 && p.totalFisico <= 0).length;
  const totalAlertas = totalVencidos + totalProximos + totalEstoqueBaixo + totalZerados;

  const abrirConsumoProduto = (p: ProdutoAgrupado) => {
    if (!podeMovimentar || carregandoAcao) return;
    if (p.totalDisponivel <= 0) {
      Alert.alert("Sem saldo para consumo", "Não há lotes com validade conferida e dentro do prazo.");
      return;
    }
    abrirModalMovimentacao(p, "saida");
  };

  const confirmarDescarteDeLote = async () => {
    if (!loteParaDescarte || carregandoAcao) return;
    if (!auth.currentUser) return;
    try {
      setCarregandoAcao(true);
      setIdProcessando(loteParaDescarte.id);
      await descartarLoteVencido({
        loteId: loteParaDescarte.id, justificativa: motivoDescarte,
        usuario: auth.currentUser, tipoUsuario,
      });
      setLoteParaDescarte(null);
      setConfirmarDescarte(false);
      feedback.sucesso("Descarte registrado no Histórico. O lote permanece para auditoria.");
    } catch (e: any) {
      Alert.alert("Não foi possível descartar", String(e?.message || "Verifique sua conexão."));
    } finally {
      setCarregandoAcao(false);
      setIdProcessando(null);
    }
  };

  const categoriasDisponiveis =
    filtroGrupo === "Todos"
      ? ["Todas"]
      : [
          "Todas",
          ...(categoriasPorGrupo[
            filtroGrupo as keyof typeof categoriasPorGrupo
          ] || []),
        ];

  const BotaoOpcao = ({
    texto,
    selecionado,
    aoPressionar,
  }: {
    texto: string;
    selecionado: boolean;
    aoPressionar: () => void;
  }) => (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${texto}${selecionado ? ", selecionado" : ""}`}
      accessibilityHint="Toque duas vezes para selecionar esta opção."
      disabled={carregandoAcao}
      onPress={aoPressionar}
      style={({ pressed }) => [
        styles.opcao,
        {
          minHeight: 46,
          justifyContent: "center",
          opacity: carregandoAcao || pressed ? 0.65 : 1,
        },
        selecionado && styles.opcaoSelecionada,
      ]}
    >
      <Text
        style={[
          styles.textoOpcao,
          { fontSize: 15 },
          selecionado && styles.textoOpcaoSelecionada,
        ]}
      >
        {texto}
      </Text>
    </Pressable>
  );

  const LinhaResumo = ({
    titulo,
    valor,
    descricao,
    tipo = "neutro",
  }: {
    titulo: string;
    valor: number | string;
    descricao: string;
    tipo?: "neutro" | "sucesso" | "alerta" | "perigo" | "info";
  }) => {
    let corFundo = colors.card;
    let corBorda = colors.borda;
    let corNumero = colors.texto;

    if (tipo === "sucesso") {
      corFundo = colors.sucessoFundo;
      corBorda = colors.sucesso;
      corNumero = colors.sucesso;
    }

    if (tipo === "alerta") {
      corFundo = colors.alertaFundo;
      corBorda = colors.alerta;
      corNumero = colors.alerta;
    }

    if (tipo === "perigo") {
      corFundo = colors.perigoFundo;
      corBorda = colors.perigo;
      corNumero = colors.perigo;
    }

    if (tipo === "info") {
      corFundo = colors.secundarioClaro;
      corBorda = colors.secundario;
      corNumero = colors.secundario;
    }

    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${titulo}. Valor: ${valor}. ${descricao}`}
        style={{
          backgroundColor: corFundo,
          borderWidth: 1,
          borderColor: corBorda,
          borderRadius: 16,
          paddingVertical: 12,
          paddingHorizontal: 14,
          marginBottom: 10,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 72,
        }}
      >
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: "900",
              color: colors.texto,
              marginBottom: 2,
            }}
          >
            {titulo}
          </Text>

          <Text
            style={{
              fontSize: 13,
              color: colors.textoSuave,
              lineHeight: 18,
            }}
          >
            {descricao}
          </Text>
        </View>

        <Text
          style={{
            fontSize: 28,
            fontWeight: "900",
            color: corNumero,
            minWidth: 44,
            textAlign: "right",
          }}
        >
          {valor}
        </Text>
      </View>
    );
  };

  const Bloco = ({
    titulo,
    descricao,
    children,
  }: {
    titulo: string;
    descricao?: string;
    children: React.ReactNode;
  }) => (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.borda,
        marginBottom: 16,
      }}
    >
      <Text accessibilityRole="header" style={styles.subtitulo}>
        {titulo}
      </Text>

      {descricao && (
        <Text
          style={{
            color: colors.textoSuave,
            lineHeight: 20,
            fontSize: 14,
            marginBottom: 12,
          }}
        >
          {descricao}
        </Text>
      )}

      {children}
    </View>
  );

  const StatusTexto = ({ item }: { item: any }) => {
    if (loteDescartado(item)) return <Text style={{ color: colors.perigo, fontWeight: "900", marginTop: 6 }}>Descarte registrado no histórico.</Text>;
    if (item.status === "Data inválida") return <Text style={{ color: colors.alerta, fontWeight: "900", marginTop: 6 }}>Validade precisa ser conferida para liberar o consumo.</Text>;
    if (item.status === "Vencido") {
      return (
        <Text style={{ color: colors.perigo, fontWeight: "900", marginTop: 6 }}>
          Vencido há {Math.abs(item.dias)} dia(s).
        </Text>
      );
    }

    if (item.status === "Usar em breve") {
      return (
        <Text style={{ color: colors.alerta, fontWeight: "900", marginTop: 6 }}>
          {item.dias === 0
            ? "Vence hoje."
            : `Vence em ${item.dias} dia(s).`}
        </Text>
      );
    }

    return (
      <Text style={{ color: colors.sucesso, fontWeight: "900", marginTop: 6 }}>
        Dentro do prazo.
      </Text>
    );
  };

  const alternarItemExpandido = (id: string) => {
    setItensExpandidos((estadoAtual) => ({
      ...estadoAtual,
      [id]: !estadoAtual[id],
    }));
  };

  const renderItem = ({ item }: { item: any }) => {
    const processandoEsteItem = carregandoAcao && idProcessando === item.id;
    const expandido = !!itensExpandidos[item.id];

    const corSituacao =
      item.status === "Vencido"
        ? colors.perigo
        : item.status === "Usar em breve" || item.status === "Data inválida" || item.estoqueBaixo || item.zerado
        ? colors.alerta
        : colors.sucesso;

    const fundoSituacao =
      item.status === "Vencido"
        ? colors.perigoFundo
        : item.status === "Usar em breve" || item.status === "Data inválida" || item.estoqueBaixo || item.zerado
        ? colors.alertaFundo
        : colors.sucessoFundo;

    const textoSituacao = loteDescartado(item)
      ? "Descartado"
      : item.zerado
      ? "Zerado"
      : item.status === "Vencido"
      ? "Vencido"
      : item.status === "Usar em breve"
      ? (item.dias === 0 ? "Vence hoje" : "Vence logo")
      : item.status === "Data inválida"
      ? "Conferir validade"
      : item.estoqueBaixo
      ? "Estoque baixo"
      : "Dentro do prazo";

    return (
      <View
        style={[
          styles.card,
          item.status === "Vencido" && styles.cardVencido,
          item.status === "Usar em breve" && styles.cardProximo,
          item.status === "Dentro do prazo" && styles.cardNormal,
          {
            marginBottom: 10,
            padding: 0,
            overflow: "hidden",
          },
        ]}
      >
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Item ${item.nome}. Quantidade ${item.quantidadeAtual} ${item.tipoQuantidade}. Situação ${textoSituacao}. ${expandido ? "Recolher detalhes" : "Expandir detalhes"}.`}
          accessibilityHint="Toque duas vezes para abrir ou fechar os detalhes deste item."
          onPress={() => alternarItemExpandido(item.id)}
          style={({ pressed }) => ({
            paddingVertical: 14,
            paddingHorizontal: 16,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "900",
                  color: colors.texto,
                  marginBottom: 4,
                }}
              >
                {item.nome}
              </Text>

              <Text
                style={{
                  color: colors.textoSuave,
                  fontSize: 13,
                  lineHeight: 18,
                }}
              >
                {item.categoria} • Validade: {item.validade || "Não informada"}
              </Text>

              <View style={{ marginTop: 6 }}>
                <CategoriaBadge grupo={item.categoriaGeral} />
              </View>
            </View>

            <View style={{ alignItems: "flex-end", minWidth: 92 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "900",
                  color: colors.texto,
                  textAlign: "right",
                }}
              >
                {item.quantidadeAtual} {item.tipoQuantidade || "un."}
              </Text>

              <View
                style={{
                  marginTop: 6,
                  alignSelf: "flex-end",
                  backgroundColor: fundoSituacao,
                  borderRadius: 999,
                  paddingVertical: 3,
                  paddingHorizontal: 9,
                }}
              >
                <Text
                  style={{
                    color: corSituacao,
                    fontWeight: "900",
                    fontSize: 12,
                  }}
                >
                  {textoSituacao}
                </Text>
              </View>
            </View>
          </View>

          <Text
            style={{
              marginTop: 8,
              color: colors.secundario,
              fontWeight: "900",
              fontSize: 13,
            }}
          >
            {expandido ? "Ocultar detalhes" : "Ver detalhes"}{"  "}
            <Ionicons
              name={expandido ? "chevron-up" : "chevron-down"}
              size={14}
              color={colors.secundario}
            />
          </Text>
        </Pressable>

        {expandido && (
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.borda,
              padding: 16,
              paddingTop: 14,
            }}
          >
            <Text style={{ color: colors.textoSuave, lineHeight: 21 }}>
              {item.categoriaGeral} • {item.categoria}
            </Text>

            <Text
              style={{
                marginTop: 6,
                color: colors.texto,
                fontWeight: "800",
              }}
            >
              Quantidade do lote: {item.quantidadeAtual} {item.tipoQuantidade || "unidades"}
            </Text>

            <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
              Origem: {item.origem || "Não informada"}
            </Text>

            <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
              Validade: {item.validade || "Não informada"}
            </Text>

            <StatusTexto item={item} />

            {loteDescartado(item) && <Text style={{ color: colors.perigo, marginTop: 7, fontWeight: "900" }}>
              Lote descartado. Saldo zerado com registro de descarte no histórico.
            </Text>}
            {item.zerado && !loteDescartado(item) && (
              <Text
                style={{
                  marginTop: 6,
                  color: colors.perigo,
                  fontWeight: "900",
                }}
              >
                Item zerado no estoque.
              </Text>
            )}

            {item.estoqueBaixo && (
              <Text
                style={{
                  marginTop: 6,
                  color: colors.alerta,
                  fontWeight: "900",
                }}
              >
                Estoque baixo.
              </Text>
            )}

            {podeMovimentar && item.status === "Vencido" && !item.zerado && !loteDescartado(item) && (
              <Pressable
                accessibilityRole="button"
                disabled={carregandoAcao}
                onPress={() => { setLoteParaDescarte(item); setMotivoDescarte("Produto vencido; retirado da despensa."); setConfirmarDescarte(false); }}
                style={{ backgroundColor: colors.perigoFundo, borderWidth: 1, borderColor: colors.perigo,
                  padding: 12, marginTop: 12, borderRadius: 12, alignItems: "center" }}>
                <Text style={{ color: colors.perigo, fontWeight: "900" }}>Descartar este lote vencido</Text>
              </Pressable>
            )}

            {item.origem === "Doação" && (
              <Text style={{ color: colors.textoSuave, marginTop: 8 }}>
                Doador: {item.nomeDoador || item.detalheOrigem || "Não informado"}
              </Text>
            )}

            {item.origem === "Compra" && (
              <Text style={{ color: colors.textoSuave, marginTop: 8 }}>
                Valor da compra: {formatarMoeda(item.precoCompra)}
              </Text>
            )}

            {processandoEsteItem && (
              <View style={{ marginTop: 10 }}>
                <ActivityIndicator size="small" color={colors.principal} />

                <Text style={{ textAlign: "center", marginTop: 5 }}>
                  Salvando alteração...
                </Text>
              </View>
            )}

            <View style={styles.areaBotoes}>
              {podeEditar && !loteDescartado(item) && (
                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${item.nome}`}
                  accessibilityHint="Abre a janela de edição do item."
                  disabled={carregandoAcao}
                  style={({ pressed }) => [
                    styles.botaoEditar,
                    {
                      minHeight: 48,
                      justifyContent: "center",
                      opacity: carregandoAcao || pressed ? 0.65 : 1,
                    },
                  ]}
                  onPress={() => editarAlimento(item)}
                >
                  <LabelBotao icone="create" estilo={styles.textoBotaoCard}>Editar</LabelBotao>
                </Pressable>
              )}

              {podeExcluir && !loteDescartado(item) && item.status !== "Vencido" && (
                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir ${item.nome}`}
                  accessibilityHint="Exclui o item do estoque após confirmação."
                  disabled={carregandoAcao}
                  style={({ pressed }) => [
                    styles.botaoExcluir,
                    {
                      minHeight: 48,
                      justifyContent: "center",
                      opacity: carregandoAcao || pressed ? 0.65 : 1,
                    },
                  ]}
                  onPress={() => confirmarExclusao(item)}
                >
                  <Text style={styles.textoBotaoCard}>
                    {processandoEsteItem ? "Excluindo..." : "Excluir"}
                  </Text>
                </Pressable>
              )}
            </View>

            {podeMovimentar && !loteDescartado(item) && item.status !== "Vencido" && (
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  marginTop: 10,
                }}
              >
                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Registrar entrada para ${item.nome}`}
                  accessibilityHint="Adiciona quantidade ao estoque deste item."
                  disabled={carregandoAcao}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: colors.sucesso,
                    padding: 14,
                    borderRadius: 12,
                    alignItems: "center",
                    minHeight: 48,
                    justifyContent: "center",
                    opacity: carregandoAcao || pressed ? 0.65 : 1,
                  })}
                  onPress={() => abrirModalMovimentacao(item, "entrada")}
                >
                  <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>
                    Entrada
                  </Text>
                </Pressable>


              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderProduto = (p: ProdutoAgrupado) => {
    const aberto = !!itensExpandidos[p.chave];
    const vencendoHoje = p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0 && diasAteVencer(l.validade) === 0).length;
    const aviso = vencendoHoje > 0
      ? `VENCE HOJE: ${vencendoHoje} lote(s) precisam de atenção`
      : p.qtdLotesVencidos > 0
      ? `${p.qtdLotesVencidos} lote(s) vencido(s)`
      : p.qtdLotesProximos > 0
      ? `${p.qtdLotesProximos} lote(s) vencem em breve`
      : p.totalDisponivel <= 0 ? "Sem lote apto para uso" : "Dentro do prazo";
    return <View key={p.chave} style={{ borderWidth: 1, borderColor: colors.borda,
      borderRadius: 18, backgroundColor: colors.card, marginBottom: 12, overflow: "hidden" }}>
      <Pressable accessibilityRole="button" onPress={() => alternarItemExpandido(p.chave)}
        style={{ padding: 16, minHeight: 86 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 19, color: colors.texto, fontWeight: "900" }}>{p.nome}</Text>
            <Text style={{ color: colors.textoSuave, marginTop: 3 }}>{p.categoria} • {p.lotes.length} lote(s)</Text>
            <Text style={{ color: vencendoHoje > 0 ? colors.alerta : p.qtdLotesVencidos ? colors.perigo : p.qtdLotesProximos ? colors.alerta : colors.sucesso,
              fontSize: 12, fontWeight: "800", marginTop: 7 }}>{aviso}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 23, fontWeight: "900", color: colors.principalEscuro }}>{p.totalDisponivel} {p.tipoQuantidade}</Text>
            <Text style={{ fontSize: 12, color: colors.textoSuave }}>Total apto para uso</Text>
            <Text style={{ fontSize: 12, color: colors.textoSuave, marginTop: 4 }}>
              Total registrado: {p.totalFisico} {p.tipoQuantidade}
            </Text>
          </View>
        </View>
        {(p.totalVencido > 0 || p.totalSemValidade > 0) &&
          <Text style={{ color: colors.textoSuave, marginTop: 8, fontSize: 12 }}>
            Separados do disponível: {p.totalVencido} vencido(s) e {p.totalSemValidade} sem validade conferida ({p.tipoQuantidade})
          </Text>}
      </Pressable>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 12, paddingBottom: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${aberto ? "Ocultar" : "Ver"} lotes de ${p.nome}`}
          onPress={() => alternarItemExpandido(p.chave)}
          style={({ pressed }) => ({ flexGrow: 1, minHeight: 48, justifyContent: "center", alignItems: "center",
            paddingHorizontal: 15, borderRadius: 12, borderWidth: 1, borderColor: colors.bordaForte,
            backgroundColor: colors.principalMuitoClaro, opacity: pressed ? .75 : 1 })}>
          <Text style={{ color: colors.principalEscuro, fontWeight: "900" }}>{aberto ? "Ocultar lotes" : "Ver lotes e editar"}</Text>
        </Pressable>
        {podeMovimentar && <Pressable accessibilityRole="button" accessibilityLabel={`Registrar consumo de ${p.nome}`}
          disabled={carregandoAcao || p.totalDisponivel <= 0} onPress={() => abrirConsumoProduto(p)}
          style={({ pressed }) => ({ flexGrow: 1, minHeight: 48, justifyContent: "center", alignItems: "center",
            paddingHorizontal: 15, borderRadius: 12, backgroundColor: colors.principal,
            opacity: carregandoAcao || p.totalDisponivel <= 0 ? .5 : pressed ? .8 : 1 })}>
          <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>Registrar consumo</Text>
        </Pressable>}
      </View>
      {aberto && <View style={{ borderTopWidth: 1, borderTopColor: colors.borda, padding: 12 }}>
        {vencendoHoje > 0 && <Text accessibilityRole="alert" style={{ color: colors.alerta, fontWeight: "900", marginBottom: 10 }}>Vence hoje: utilize primeiro apenas se estiver próprio para consumo.</Text>}
        {!!p.proximaValidade && <Text style={{ color: colors.principalEscuro, fontWeight: "800", marginBottom: 12 }}>
          Usar primeiro: lote que vence em {p.proximaValidade}
        </Text>}
        <Text style={{ color: colors.textoSuave, marginBottom: 10, fontSize: 12 }}>
          Cada cartão abaixo é um lote, com quantidade e validade próprias. Entradas no mesmo lote só se forem da mesma validade.
        </Text>
        {p.lotes.map((lote) => <React.Fragment key={lote.id}>{renderItem({ item: { ...lote, estoqueBaixo: estoqueBaixoProduto(p) } })}</React.Fragment>)}
        <Text style={{ color: colors.textoSuave, fontSize: 12, lineHeight: 19 }}>Para editar um lote específico, use a ação Editar dentro do cartão daquele lote. A retirada seguirá a ordem de validade (FEFO).</Text>
      </View>}
    </View>;
  };

  if (carregandoLista) {
    return (
      <View
        style={[
          styles.container,
          {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.principal} />

        <Text style={{ marginTop: 10, textAlign: "center" }}>
          Carregando estoque...
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollFormulario
      style={styles.container}
      contentContainerStyle={{
        paddingBottom: 120,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader titulo="Estoque por lotes" subtitulo="Veja o total de cada produto e utilize primeiro os lotes próximos do vencimento." icone="cube" tom="principal" />

      <SecaoRecolhivel
        titulo="Situação geral"
        descricao="Resumo rápido do estoque."
        icone="stats-chart"
        tom="secundario"
        contagem={totalAlertas}
      >
        <LinhaResumo
          titulo="Produtos cadastrados"
          valor={produtos.length}
          descricao={`${alimentos.length} lotes registrados na despensa`}
          tipo="info"
        />

        <LinhaResumo
          titulo="Pontos de atenção"
          valor={totalAlertas}
          descricao="Vencidos, vencendo, baixos ou zerados"
          tipo={totalAlertas > 0 ? "alerta" : "sucesso"}
        />

        <LinhaResumo
          titulo="Itens encontrados"
          valor={produtosFiltrados.length}
          descricao="Produtos agrupados encontrados"
          tipo="neutro"
        />
      </SecaoRecolhivel>

      <Text style={styles.label}>Buscar</Text>

      <CampoTexto
        accessible
        accessibilityLabel="Buscar item no estoque"
        accessibilityHint="Digite o nome, categoria ou origem do item."
        style={styles.input}
        placeholder="Digite nome, categoria ou origem"
        value={busca}
        editable={!carregandoAcao}
        onChangeText={setBusca}
      />

      <FiltrosRapidos
        label="Filtrar por situação"
        value={filtroStatus}
        onChange={setFiltroStatus}
        options={[
          { label: "Todos", value: "todos" }, { label: "Vencem logo", value: "proximos" },
          { label: "Vencidos", value: "vencidos" }, { label: "Dentro do prazo", value: "validos" },
          { label: "Baixo estoque", value: "baixo" }, { label: "Zerados", value: "zerados" },
        ]}
      />
      {(busca || filtroGrupo !== "Todos" || filtroCategoria !== "Todas" || filtroOrigem !== "Todas" || filtroStatus !== "todos") &&
        <Pressable accessibilityRole="button" accessibilityLabel="Limpar pesquisa e filtros" onPress={() => {
          setBusca(""); setFiltroGrupo("Todos"); setFiltroCategoria("Todas"); setFiltroOrigem("Todas"); setFiltroStatus("todos");
        }} style={{ alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: 4, minHeight: 44 }}>
          <Text style={{ color: colors.principal, fontWeight: "900" }}>Limpar pesquisa e filtros</Text>
        </Pressable>}
      <SecaoRecolhivel
        titulo="Filtros avançados"
        descricao="Categoria e origem do produto."
        icone="options"
        tom="principal"
      >

        <CampoSelecao
          label="Tipo do produto"
          value={filtroGrupo}
          onChange={(valor) => {
            setFiltroGrupo(valor);
            setFiltroCategoria("Todas");
          }}
          options={gruposCategoria.map((item) => ({ label: item, value: item }))}
        />

        {filtroGrupo !== "Todos" && (
          <CampoSelecao
            label="Categoria específica"
            value={filtroCategoria}
            onChange={setFiltroCategoria}
            options={categoriasDisponiveis.map((item) => ({
              label: item,
              value: item,
            }))}
          />
        )}

        <CampoSelecao
          label="Origem"
          value={filtroOrigem}
          onChange={setFiltroOrigem}
          options={[
            { label: "Todas", value: "Todas" },
            { label: "Doação", value: "Doação" },
            { label: "Compra", value: "Compra" },
          ]}
        />


      </SecaoRecolhivel>

      <Text accessibilityRole="header" style={styles.subtitulo}>Produtos do estoque</Text>

      <ListaProgressiva
        itens={produtosFiltrados}
        gradeDesktop
        passo={6}
        chaveReset={`${busca}|${filtroGrupo}|${filtroCategoria}|${filtroOrigem}|${filtroStatus}`}
        vazio="Nenhum alimento encontrado."
        renderItem={(item) => renderProduto(item)}
      />

      <Modal visible={modalEdicaoVisivel} transparent animationType="fade" onRequestClose={limparEdicao}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}>
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 20,
              padding: 20,
              maxHeight: "90%",
              width: "100%",
              maxWidth: 620,
              alignSelf: "center",
            }}
          >
            <ScrollFormulario keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}>
              <Text
                accessibilityRole="header"
                style={{
                  fontSize: 22,
                  fontWeight: "900",
                  marginBottom: 8,
                  color: colors.texto,
                }}
              >
                Editar item
              </Text>

              <Text
                style={{
                  color: colors.textoSuave,
                  lineHeight: 22,
                  marginBottom: 16,
                }}
              >
                Altere apenas as informações necessárias.
              </Text>

              <Text style={styles.label}>Nome do item</Text>

              <CampoTexto
                style={styles.input}
                placeholder="Nome do item"
                value={nome}
                editable={!carregandoAcao}
                onChangeText={setNome}
              />

              <Text style={styles.label}>Tipo do produto</Text>

              <View style={styles.opcoes}>
                {["Alimentos", "Limpeza", "Higiene", "Outros"].map((item) => (
                  <BotaoOpcao
                    key={item}
                    texto={item}
                    selecionado={categoriaGeral === item}
                    aoPressionar={() => selecionarGrupoEdicao(item)}
                  />
                ))}
              </View>

              <Text style={styles.label}>Categoria específica</Text>

              <View style={styles.opcoes}>
                {(
                  categoriasPorGrupo[
                    categoriaGeral as keyof typeof categoriasPorGrupo
                  ] || ["Outros"]
                ).map((item) => (
                  <BotaoOpcao
                    key={item}
                    texto={item}
                    selecionado={categoria === item}
                    aoPressionar={() => setCategoria(item)}
                  />
                ))}
              </View>

              <Text style={styles.label}>Quantidade disponível</Text>

              <CampoTexto
                style={styles.input}
                placeholder="Quantidade disponível"
                value={quantidade}
                editable={!carregandoAcao}
                onChangeText={setQuantidade}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Medida</Text>

              <View style={styles.opcoes}>
                {tiposQuantidade.map((item) => (
                  <BotaoOpcao
                    key={item}
                    texto={item}
                    selecionado={tipoQuantidade === item}
                    aoPressionar={() => setTipoQuantidade(item)}
                  />
                ))}
              </View>

              <Text style={styles.label}>Validade</Text>

              <CampoTexto
                style={styles.input}
                placeholder="DD/MM/AAAA"
                value={validade}
                editable={!carregandoAcao}
                onChangeText={formatarData}
                keyboardType="numeric"
                maxLength={10}
              />

              <Text style={styles.label}>Origem</Text>

              <View style={styles.opcoes}>
                <BotaoOpcao
                  texto="Doação"
                  selecionado={origem === "Doação"}
                  aoPressionar={() => {
                    setOrigem("Doação");
                    setPrecoCompra("");
                  }}
                />

                <BotaoOpcao
                  texto="Compra"
                  selecionado={origem === "Compra"}
                  aoPressionar={() => {
                    setOrigem("Compra");
                    setOrigemDoacao("");
                  }}
                />
              </View>

              {origem === "Doação" && (
                <>
                  <Text style={styles.label}>Origem da doação</Text>

                  <CampoTexto
                    style={styles.input}
                    placeholder="Ex: mercado parceiro, campanha..."
                    value={origemDoacao}
                    editable={!carregandoAcao}
                    onChangeText={setOrigemDoacao}
                  />
                </>
              )}

              {origem === "Compra" && (
                <>
                  <Text style={styles.label}>Valor da compra</Text>

                  <CampoTexto
                    style={styles.input}
                    placeholder="Ex: 25,90"
                    value={precoCompra}
                    editable={!carregandoAcao}
                    onChangeText={setPrecoCompra}
                    keyboardType="numeric"
                  />
                </>
              )}

              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  marginTop: 10,
                }}
              >
                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel="Salvar edição"
                  disabled={carregandoAcao}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: colors.principal,
                    padding: 15,
                    borderRadius: 12,
                    alignItems: "center",
                    minHeight: 50,
                    justifyContent: "center",
                    opacity: carregandoAcao || pressed ? 0.65 : 1,
                  })}
                  onPress={salvarEdicao}
                >
                  {carregandoAcao ? (
                    <ActivityIndicator color={colors.textoClaro} />
                  ) : (
                    <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>
                      Salvar
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar edição"
                  disabled={carregandoAcao}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: colors.secundarioClaro,
                    padding: 15,
                    borderRadius: 12,
                    alignItems: "center",
                    minHeight: 50,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: colors.borda,
                    opacity: carregandoAcao || pressed ? 0.65 : 1,
                  })}
                  onPress={limparEdicao}
                >
                  <Text
                    style={{
                      color: colors.secundario,
                      fontWeight: "900",
                    }}
                  >
                    Cancelar
                  </Text>
                </Pressable>
              </View>
            </ScrollFormulario>
          </View>
        </View>
              </KeyboardAvoidingView>
      </Modal>

      <Modal visible={modalVisivel} transparent animationType="fade" onRequestClose={fecharModalMovimentacao}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}>
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 20,
              padding: 20,
              maxHeight: "85%",
              width: "100%",
              maxWidth: 540,
              alignSelf: "center",
            }}
          >
            <ScrollFormulario keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 22,
                fontWeight: "900",
                marginBottom: 10,
                color: colors.texto,
              }}
            >
              {tipoMovimentacao === "entrada"
                ? "Adicionar quantidade"
                : "Registrar saída"}
            </Text>

            <Text
              style={{
                marginBottom: 15,
                color: colors.textoSuave,
                lineHeight: 22,
              }}
            >
              {tipoMovimentacao === "entrada"
                ? `Informe a quantidade que chegou para "${itemSelecionado?.nome}".`
                : `Informe a quantidade retirada ou consumida de "${itemSelecionado?.nome}".`}
            </Text>

            <CampoTexto
              accessibilityLabel="Quantidade da movimentação"
              style={styles.input}
              placeholder="Digite a quantidade"
              keyboardType="numeric"
              value={valorMovimentacao}
              editable={!carregandoAcao}
              onChangeText={setValorMovimentacao}
            />

            {tipoMovimentacao === "saida" && itemSelecionado?.lotes && (
              <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.sucessoFundo, marginBottom: 10 }}>
                <Text style={{ color: colors.principalEscuro, fontWeight: "900" }}>Distribuição sugerida por validade</Text>
                {(() => {
                  const qtd = Number(valorMovimentacao.replace(",", "."));
                  if (!Number.isFinite(qtd) || qtd <= 0) return <Text style={{ color: colors.textoSuave }}>Informe uma quantidade para visualizar os lotes.</Text>;
                  try { return simularConsumoFEFO(itemSelecionado.lotes, qtd).map((r) => <Text key={r.loteId} style={{ color: colors.texto, marginTop: 4 }}>• {r.quantidade} {itemSelecionado.tipoQuantidade} · vence em {r.validade}</Text>); }
                  catch (e: any) { return <Text style={{ color: colors.perigo, marginTop: 5 }}>{e.message}</Text>; }
                })()}
              </View>
            )}
            <CampoTexto
              accessibilityLabel="Observação da movimentação"
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
              placeholder="Observação opcional"
              value={observacaoMovimentacao}
              editable={!carregandoAcao}
              onChangeText={setObservacaoMovimentacao}
              multiline
            />

            <View
              style={{
                flexDirection: "row",
                gap: 10,
                marginTop: 10,
              }}
            >
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Confirmar movimentação"
                disabled={carregandoAcao}
                style={({ pressed }) => ({
                  flex: 1,
                  backgroundColor: colors.principal,
                  padding: 15,
                  borderRadius: 12,
                  alignItems: "center",
                  minHeight: 50,
                  justifyContent: "center",
                  opacity: carregandoAcao || pressed ? 0.65 : 1,
                })}
                onPress={registrarMovimentacao}
              >
                {carregandoAcao ? (
                  <ActivityIndicator color={colors.textoClaro} />
                ) : (
                  <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>
                    Confirmar
                  </Text>
                )}
              </Pressable>

              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Cancelar movimentação"
                disabled={carregandoAcao}
                style={({ pressed }) => ({
                  flex: 1,
                  backgroundColor: colors.secundarioClaro,
                  padding: 15,
                  borderRadius: 12,
                  alignItems: "center",
                  minHeight: 50,
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: colors.borda,
                  opacity: carregandoAcao || pressed ? 0.65 : 1,
                })}
                onPress={fecharModalMovimentacao}
              >
                <Text
                  style={{
                    color: colors.secundario,
                    fontWeight: "900",
                  }}
                >
                  Cancelar
                </Text>
              </Pressable>
            </View>
            </ScrollFormulario>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal visible={!!loteParaDescarte} transparent animationType="fade" onRequestClose={() => !carregandoAcao && setLoteParaDescarte(null)}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,.52)", padding: 18 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 20 }}>
            <Text style={{ fontSize: 20, fontWeight: "900", color: colors.perigo }}>Descartar lote vencido?</Text>
            <Text style={{ color: colors.texto, lineHeight: 22, marginVertical: 12 }}>
              {loteParaDescarte?.nome} · {loteParaDescarte?.quantidade} {loteParaDescarte?.tipoQuantidade} · vencimento {loteParaDescarte?.validade}
            </Text>
            <Text style={{ color: colors.textoSuave, marginBottom: 10 }}>A quantidade deste lote será zerada e o descarte ficará registrado no histórico. Não é uma exclusão definitiva.</Text>
            <CampoTexto style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]} multiline
              value={motivoDescarte} onChangeText={(v) => { setMotivoDescarte(v); setConfirmarDescarte(false); }} placeholder="Motivo do descarte" />
            {confirmarDescarte && <Text style={{ color: colors.perigo, marginBottom: 10, fontWeight: "800" }}>Confirme: este lote já foi separado fisicamente para descarte?</Text>}
            <Pressable accessibilityRole="button" disabled={carregandoAcao}
              onPress={() => confirmarDescarte ? confirmarDescarteDeLote() : setConfirmarDescarte(true)}
              style={{ borderRadius: 12, padding: 14, backgroundColor: colors.perigo, alignItems: "center", opacity: carregandoAcao ? .6 : 1 }}>
              <Text style={{ fontWeight: "900", color: colors.textoClaro }}>{carregandoAcao ? "Registrando..." : confirmarDescarte ? "Confirmar descarte" : "Continuar"}</Text>
            </Pressable>
            <Pressable disabled={carregandoAcao} onPress={() => setLoteParaDescarte(null)} style={{ padding: 14, alignItems: "center" }}>
              <Text style={{ color: colors.texto }}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}