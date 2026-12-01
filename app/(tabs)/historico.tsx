import ScrollFormulario from "../../components/ScrollFormulario";
import { Alert } from "../../services/alertaUniversal";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,

  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import CampoSelecao from "../../components/CampoSelecao";
import { auth, db } from "../../services/firebaseConfig";
import { corrigirSaida } from "../../services/movimentacaoLotes";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";
import PageHeader from "../../components/PageHeader";
import LabelBotao from "../../components/LabelBotao";
import FiltrosRapidos from "../../components/FiltrosRapidos";
import { feedback } from "../../services/feedbackUI";

type MovimentoHistorico = {
  id: string;
  tipo?: string;
  produtoId?: string;
  nomeProduto?: string;
  tipoQuantidade?: string;
  quantidade?: number;
  quantidadeCorrigida?: number;
  quantidadeSaidaAnterior?: number;
  quantidadeSaidaCorrigida?: number;
  quantidadeAnterior?: number;
  quantidadeAtual?: number;
  movimentoCorrigidoId?: string;
  justificativa?: string;
  observacao?: string;
  validade?: string;
  data?: any;
  mes?: string;
  ano?: string;
  registradoPorNome?: string;
  registradoPorUid?: string;
};

type RegistroHistorico = {
  id: string;
  tipoRegistro: "Compra" | "Doação";
  produto: string;
  categoria?: string;
  categoriaGeral?: string;
  quantidade: number;
  tipoQuantidade?: string;
  valorCompra?: number;
  nomeDoador?: string;
  tipoDoador?: string;
  origem?: string;
  data?: any;
  mes?: string;
  ano?: string;
  dadoSimulado?: boolean;
};

const meses = [
  { nome: "Janeiro", valor: "01" },
  { nome: "Fevereiro", valor: "02" },
  { nome: "Março", valor: "03" },
  { nome: "Abril", valor: "04" },
  { nome: "Maio", valor: "05" },
  { nome: "Junho", valor: "06" },
  { nome: "Julho", valor: "07" },
  { nome: "Agosto", valor: "08" },
  { nome: "Setembro", valor: "09" },
  { nome: "Outubro", valor: "10" },
  { nome: "Novembro", valor: "11" },
  { nome: "Dezembro", valor: "12" },
];

export default function Historico() {
  useThemeRevision();
  const dataAtual = new Date();

  const [tipoUsuario, setTipoUsuario] = useState("");
  const [carregandoUsuario, setCarregandoUsuario] = useState(true);
  const [carregandoCompras, setCarregandoCompras] = useState(true);
  const [carregandoDoacoes, setCarregandoDoacoes] = useState(true);

  const [compras, setCompras] = useState<RegistroHistorico[]>([]);
  const [doacoes, setDoacoes] = useState<RegistroHistorico[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentoHistorico[]>([]);
  const [movimentacoesAbertas, setMovimentacoesAbertas] = useState(false);
  const [todasMovimentacoes, setTodasMovimentacoes] = useState(false);
  const [movimentoCorrigir, setMovimentoCorrigir] = useState<MovimentoHistorico | null>(null);
  const [novaQuantidadeSaida, setNovaQuantidadeSaida] = useState("");
  const [motivoCorrecao, setMotivoCorrecao] = useState("");
  const [revisandoCorrecao, setRevisandoCorrecao] = useState(false);
  const [salvandoCorrecao, setSalvandoCorrecao] = useState(false);
  const [mensagemCorrecao, setMensagemCorrecao] = useState("");

  const [mesSelecionado, setMesSelecionado] = useState(
    String(dataAtual.getMonth() + 1).padStart(2, "0"),
  );

  const [anoSelecionado, setAnoSelecionado] = useState(
    String(dataAtual.getFullYear()),
  );

  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [buscaHistorico, setBuscaHistorico] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        setTipoUsuario("");
        setCarregandoUsuario(false);
        return;
      }

      try {
        const usuarioRef = doc(db, "usuarios", usuario.uid);
        const usuarioSnap = await getDoc(usuarioRef);

        if (usuarioSnap.exists()) {
          const dados = usuarioSnap.data();
          setTipoUsuario(String(dados.tipoUsuario || "").toLowerCase());
        } else {
          setTipoUsuario("");
        }
      } catch (error) {
        console.log(error);
        setTipoUsuario("");
      } finally {
        setCarregandoUsuario(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const consulta = query(
      collection(db, "movimentacoes"),
      orderBy("data", "desc"),
    );

    const unsubscribe = onSnapshot(
      consulta,
      (snapshot) => {
        const lista: RegistroHistorico[] = [];

        snapshot.forEach((documento) => {
          const dados = documento.data();

          if (dados.tipo === "entrada" && dados.origem === "Compra") {
            lista.push({
              id: documento.id,
              tipoRegistro: "Compra",
              produto: dados.nomeProduto || "Produto não informado",
              categoria: dados.categoria || "Não informada",
              categoriaGeral: dados.categoriaGeral || "Não informada",
              quantidade: Number(dados.quantidade || 0),
              tipoQuantidade: dados.tipoQuantidade || "unidades",
              valorCompra: Number(dados.precoCompra || 0),
              origem: "Compra",
              data: dados.data,
              mes: dados.mes,
              ano: dados.ano,
              dadoSimulado: false,
            });
          }
        });

        setCompras(lista);
        setMovimentacoes(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as MovimentoHistorico)));
        setCarregandoCompras(false);
      },
      (error) => {
        console.log(error);
        setCarregandoCompras(false);
      },
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const consulta = query(collection(db, "doacoes"), orderBy("data", "desc"));

    const unsubscribe = onSnapshot(
      consulta,
      (snapshot) => {
        const lista: RegistroHistorico[] = [];

        snapshot.forEach((documento) => {
          const dados = documento.data();

          lista.push({
            id: documento.id,
            tipoRegistro: "Doação",
            produto: dados.produto || "Produto não informado",
            categoria: dados.categoria || "Não informada",
            categoriaGeral: dados.categoriaGeral || "Não informada",
            quantidade: Number(dados.quantidade || 0),
            tipoQuantidade: dados.tipoQuantidade || "unidades",
            nomeDoador: dados.nomeDoador || "Doador não informado",
            tipoDoador: dados.tipoDoador || "Não informado",
            origem: "Doação",
            data: dados.data,
            mes: dados.mes,
            ano: dados.ano,
            dadoSimulado: dados.dadoSimulado === true,
          });
        });

        setDoacoes(lista);
        setCarregandoDoacoes(false);
      },
      (error) => {
        console.log(error);
        setCarregandoDoacoes(false);
      },
    );

    return () => unsubscribe();
  }, []);

  const converterData = (data: any) => {
    if (!data) return null;

    if (data?.toDate) {
      return data.toDate();
    }

    if (data instanceof Date) {
      return data;
    }

    const dataConvertida = new Date(data);

    if (isNaN(dataConvertida.getTime())) {
      return null;
    }

    return dataConvertida;
  };

  const obterMesAno = (item: RegistroHistorico) => {
    if (item.mes && item.ano) {
      return {
        mes: String(item.mes).padStart(2, "0"),
        ano: String(item.ano),
      };
    }

    const data = converterData(item.data);

    if (!data) {
      return {
        mes: "",
        ano: "",
      };
    }

    return {
      mes: String(data.getMonth() + 1).padStart(2, "0"),
      ano: String(data.getFullYear()),
    };
  };

  const formatarData = (data: any) => {
    const dataConvertida = converterData(data);

    if (!dataConvertida) {
      return "Data não informada";
    }

    return dataConvertida.toLocaleDateString("pt-BR");
  };

  const formatarMoeda = (valor: any) => {
    const numero = Number(valor || 0);

    return numero.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  };

  const escaparHtml = (valor: any) =>
    String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const registrosDoMes = useMemo(() => {
    const todos = [...compras, ...doacoes];

    return todos
      .filter((item) => {
        const { mes, ano } = obterMesAno(item);

        const passaMesAno =
          mes === mesSelecionado && ano === String(anoSelecionado);

        if (!passaMesAno) return false;
        if (buscaHistorico.trim()) {
          const consulta = buscaHistorico.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
          const campos = [item.produto, item.categoria, item.tipoRegistro, item.origem].join(" ")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          if (!campos.includes(consulta)) return false;
        }

        if (filtroTipo === "compras") return item.tipoRegistro === "Compra";
        if (filtroTipo === "doacoes") return item.tipoRegistro === "Doação";
        if (filtroTipo === "simulados") return item.dadoSimulado === true;

        return true;
      })
      .sort((a, b) => {
        const dataA = converterData(a.data)?.getTime() || 0;
        const dataB = converterData(b.data)?.getTime() || 0;

        return dataB - dataA;
      });
  }, [compras, doacoes, mesSelecionado, anoSelecionado, filtroTipo, buscaHistorico]);

  const anosDisponiveis = useMemo(() => {
    const anoAtual = dataAtual.getFullYear();
    const anos = new Set<string>();

    for (let ano = anoAtual + 1; ano >= anoAtual - 5; ano -= 1) {
      anos.add(String(ano));
    }

    [...compras, ...doacoes].forEach((item) => {
      const { ano } = obterMesAno(item);

      if (ano) {
        anos.add(String(ano));
      }
    });

    return Array.from(anos)
      .sort((a, b) => Number(b) - Number(a))
      .map((ano) => ({ label: ano, value: ano }));
  }, [compras, doacoes]);

  const movimentacoesDoMes = useMemo(() => movimentacoes.filter((m) => {
    const partes = obterMesAno(m as RegistroHistorico);
    return partes.mes === mesSelecionado && partes.ano === anoSelecionado;
  }), [movimentacoes, mesSelecionado, anoSelecionado]);

  const selecionarMovimento = (mov: MovimentoHistorico) => {
    setMovimentoCorrigir(mov);
    setNovaQuantidadeSaida(String(mov.quantidadeCorrigida ?? mov.quantidade ?? ""));
    setMotivoCorrecao("");
    setRevisandoCorrecao(false);
    setMensagemCorrecao("");
  };

  const concluirCorrecao = async () => {
    if (!movimentoCorrigir || salvandoCorrecao) return;
    const nova = Number(novaQuantidadeSaida.replace(",", "."));
    if (!Number.isFinite(nova) || nova < 0 || !novaQuantidadeSaida.trim()) {
      setMensagemCorrecao("Digite a quantidade que realmente foi consumida."); return;
    }
    if (motivoCorrecao.trim().length < 8) {
      setMensagemCorrecao("Informe uma justificativa com pelo menos 8 caracteres."); return;
    }
    if (!revisandoCorrecao) { setRevisandoCorrecao(true); setMensagemCorrecao(""); return; }
    const usuario = auth.currentUser;
    if (!usuario) { setMensagemCorrecao("Faça login novamente."); return; }
    try {
      setSalvandoCorrecao(true);
      await corrigirSaida({ movimentoId: movimentoCorrigir.id, quantidadeCorreta: nova,
        justificativa: motivoCorrecao, usuario });
      setMovimentoCorrigir(null);
      setRevisandoCorrecao(false);
      setMensagemCorrecao("Correção concluída! O saldo do lote e o registro de ajuste foram atualizados juntos.");
    } catch (erro: any) {
      setMensagemCorrecao(String(erro?.message || "Não foi possível registrar a correção."));
      setRevisandoCorrecao(false);
    } finally { setSalvandoCorrecao(false); }
  };

  const totalCompras = registrosDoMes.filter(
    (item) => item.tipoRegistro === "Compra",
  ).length;

  const totalDoacoes = registrosDoMes.filter(
    (item) => item.tipoRegistro === "Doação",
  ).length;

  const totalSimulados = registrosDoMes.filter(
    (item) => item.dadoSimulado === true,
  ).length;

  const valorTotalCompras = registrosDoMes.reduce((total, item) => {
    if (item.tipoRegistro === "Compra") {
      return total + Number(item.valorCompra || 0);
    }

    return total;
  }, 0);

  const quantidadeTotalDoada = registrosDoMes.reduce((total, item) => {
    if (item.tipoRegistro === "Doação") {
      return total + Number(item.quantidade || 0);
    }

    return total;
  }, 0);

  const categoriasResumo = registrosDoMes.reduce((resultado: any, item) => {
    const categoria = item.categoriaGeral || item.categoria || "Não informada";

    if (!resultado[categoria]) {
      resultado[categoria] = {
        nome: categoria,
        quantidade: 0,
        registros: 0,
      };
    }

    resultado[categoria].quantidade += Number(item.quantidade || 0);
    resultado[categoria].registros += 1;

    return resultado;
  }, {});

  const rankingCategorias = Object.values(categoriasResumo)
    .sort((a: any, b: any) => b.quantidade - a.quantidade)
    .slice(0, 3);

  const gerarPdfHistorico = async () => {
    try {
      if (registrosDoMes.length === 0) {
        Alert.alert(
          "Sem registros",
          "Não há movimentações no período selecionado para gerar o PDF.",
        );
        return;
      }

      const Print = await import("expo-print");
      const Sharing = await import("expo-sharing");

      const nomeMes =
        meses.find((mes) => mes.valor === mesSelecionado)?.nome ||
        mesSelecionado;

      const linhasTabela = registrosDoMes
        .map((item) => {
          const ehCompra = item.tipoRegistro === "Compra";
          const detalhe = ehCompra
            ? `Valor: ${formatarMoeda(item.valorCompra)}`
            : `Doador: ${item.nomeDoador || "Não informado"}`;

          return `
            <tr>
              <td>${escaparHtml(formatarData(item.data))}</td>
              <td>${escaparHtml(item.tipoRegistro)}</td>
              <td>${escaparHtml(item.produto)}</td>
              <td>${escaparHtml(
                item.categoriaGeral || item.categoria || "Não informada",
              )}</td>
              <td>${escaparHtml(
                `${item.quantidade} ${item.tipoQuantidade || "unidades"}`,
              )}</td>
              <td>${escaparHtml(detalhe)}</td>
            </tr>
          `;
        })
        .join("");

      const html = `
        <!DOCTYPE html>
        <html lang="pt-BR">
          <head>
            <meta charset="UTF-8" />
            <style>
              body {
                font-family: Arial, sans-serif;
                color: #0F2A1F;
                padding: 28px;
                background: #FFFFFF;
              }

              h1 {
                color: #064E3B;
                margin-bottom: 4px;
                font-size: 26px;
              }

              .subtitulo {
                color: #486157;
                margin-bottom: 24px;
                font-size: 14px;
              }

              .resumo {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 10px;
                margin-bottom: 22px;
              }

              .card {
                border: 1px solid #CFE8D8;
                border-radius: 12px;
                padding: 12px;
                background: #F3FBF6;
              }

              .card strong {
                display: block;
                font-size: 18px;
                color: #064E3B;
                margin-bottom: 4px;
              }

              .card span {
                color: #486157;
                font-size: 13px;
              }

              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 12px;
                font-size: 12px;
              }

              th {
                background: #D1FAE5;
                color: #0F2A1F;
                text-align: left;
                padding: 9px;
                border: 1px solid #9AD1B2;
              }

              td {
                padding: 8px;
                border: 1px solid #CFE8D8;
                vertical-align: top;
              }

              tr:nth-child(even) {
                background: #F8FDFA;
              }

              .rodape {
                margin-top: 24px;
                font-size: 11px;
                color: #486157;
              }
            </style>
          </head>
          <body>
            <h1>Relatório de Movimentações - BitStorage</h1>
            <p class="subtitulo">Período: ${escaparHtml(nomeMes)} de ${escaparHtml(
              anoSelecionado,
            )} • Gerado em ${escaparHtml(new Date().toLocaleDateString("pt-BR"))}</p>

            <section class="resumo">
              <div class="card">
                <strong>${registrosDoMes.length}</strong>
                <span>Registros encontrados</span>
              </div>
              <div class="card">
                <strong>${totalCompras}</strong>
                <span>Compras • Total gasto: ${escaparHtml(
                  formatarMoeda(valorTotalCompras),
                )}</span>
              </div>
              <div class="card">
                <strong>${totalDoacoes}</strong>
                <span>Doações • Quantidade total: ${escaparHtml(
                  quantidadeTotalDoada,
                )}</span>
              </div>
              <div class="card">
                <strong>${totalSimulados}</strong>
                <span>Registros fictícios</span>
              </div>
            </section>

            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Produto</th>
                  <th>Categoria</th>
                  <th>Quantidade</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
            </table>

            <p class="rodape">Relatório gerado automaticamente pelo sistema BitStorage.</p>
          </body>
        </html>
      `;

      // Web: download direto do PDF, sem abrir o diálogo de impressão ou WhatsApp.
      // Android: salva na pasta escolhida pela pessoa. iOS: oferece Salvar em Arquivos.
      const nomeArquivo = `BitStorage_Historico_${anoSelecionado}_${mesSelecionado}.pdf`;
      if (Platform.OS === "web") {
        const { baixarPdfHistoricoWeb } = await import("../../services/baixarPdfWeb");
        baixarPdfHistoricoWeb({
          periodo: `${nomeMes} de ${anoSelecionado}`,
          dataGeracao: new Date().toLocaleDateString("pt-BR"),
          nomeArquivo,
          linhas: registrosDoMes.map((item) => ({
            data: formatarData(item.data),
            tipo: item.tipoRegistro,
            produto: item.produto,
            categoria: item.categoriaGeral || item.categoria || "Não informada",
            quantidade: `${item.quantidade} ${item.tipoQuantidade || "unidades"}`,
            detalhes: item.tipoRegistro === "Compra"
              ? `Valor: ${formatarMoeda(item.valorCompra)}`
              : `Doador: ${item.nomeDoador || "Não informado"}`,
          })),
        });
        return;
      }

      const arquivo = await Print.printToFileAsync({ html });

      if (Platform.OS === "android") {
        const FileSystem = await import("expo-file-system/legacy");
        const permissao = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissao.granted) {
          Alert.alert("Download cancelado", "Nenhuma pasta foi selecionada. O relatório não foi salvo.");
          return;
        }
        const conteudo = await FileSystem.readAsStringAsync(arquivo.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const destino = await FileSystem.StorageAccessFramework.createFileAsync(
          permissao.directoryUri, nomeArquivo, "application/pdf",
        );
        await FileSystem.StorageAccessFramework.writeAsStringAsync(destino, conteudo, {
          encoding: FileSystem.EncodingType.Base64,
        });
        Alert.alert("PDF salvo", `O relatório ${nomeArquivo} foi salvo na pasta escolhida.`);
        return;
      }

      // No iOS, "Salvar em Arquivos" aparece na folha de compartilhamento.
      const expoSharingPdfModule = await import("expo-sharing");
      if (await expoSharingPdfModule.isAvailableAsync()) {
  await expoSharingPdfModule.shareAsync(arquivo.uri, {
    mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
          dialogTitle: "Salvar relatório em Arquivos",
        });
      } else {
        Alert.alert("PDF gerado", "Não foi possível abrir a opção de salvar. Tente novamente.");
      }
    } catch (error) {
      console.log(error);
      Alert.alert(
        "Erro ao gerar PDF",
        "Não foi possível gerar o relatório. Verifique se as dependências expo-print e expo-sharing estão instaladas.",
      );
    }
  };

  const carregandoTela =
    carregandoUsuario || carregandoCompras || carregandoDoacoes;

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
            fontSize: 26,
            fontWeight: "900",
            color: corNumero,
            minWidth: 70,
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

  const CardRegistro = ({ item }: { item: RegistroHistorico }) => {
    const ehCompra = item.tipoRegistro === "Compra";

    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${item.tipoRegistro} de ${item.produto}. Quantidade: ${item.quantidade} ${item.tipoQuantidade}. Data: ${formatarData(item.data)}.`}
        style={{
          backgroundColor: item.dadoSimulado
            ? colors.alertaFundo
            : ehCompra
              ? colors.secundarioClaro
              : colors.sucessoFundo,
          borderColor: item.dadoSimulado
            ? colors.alerta
            : ehCompra
              ? colors.secundario
              : colors.sucesso,
          borderWidth: 1,
          borderRadius: 18,
          padding: 15,
          marginBottom: 12,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 10,
            alignItems: "flex-start",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 18,
                fontWeight: "900",
                color: colors.texto,
                marginBottom: 4,
              }}
            >
              {item.produto}
            </Text>

            <Text style={{ color: colors.textoSuave, lineHeight: 21 }}>
              {item.categoriaGeral || "Categoria não informada"} •{" "}
              {item.categoria || "Não informada"}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: ehCompra ? colors.secundario : colors.sucesso,
              borderRadius: 999,
              paddingVertical: 6,
              paddingHorizontal: 12,
            }}
          >
            <Text
              style={{
                color: ehCompra ? colors.secundario : colors.sucesso,
                fontWeight: "900",
                fontSize: 13,
              }}
            >
              {item.tipoRegistro}
            </Text>
          </View>
        </View>

        <Text
          style={{
            marginTop: 8,
            color: colors.texto,
            fontWeight: "800",
          }}
        >
          Quantidade: {item.quantidade} {item.tipoQuantidade || "unidades"}
        </Text>

        <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
          Data: {formatarData(item.data)}
        </Text>

        {ehCompra ? (
          <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
            Valor da compra: {formatarMoeda(item.valorCompra)}
          </Text>
        ) : (
          <>
            <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
              Doador: {item.nomeDoador || "Não informado"}
            </Text>

            <Text style={{ color: colors.textoSuave, marginTop: 4 }}>
              Tipo do doador: {item.tipoDoador || "Não informado"}
            </Text>
          </>
        )}

        {item.dadoSimulado && (
          <Text
            style={{
              marginTop: 10,
              color: colors.alerta,
              fontWeight: "900",
              lineHeight: 20,
            }}
          >
            Dado fictício usado para teste da IA.
          </Text>
        )}
      </View>
    );
  };

  if (carregandoTela) {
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
        <ActivityIndicator
          size="large"
          color={colors.principal}
          accessibilityLabel="Carregando histórico"
        />

        <Text style={{ marginTop: 10, textAlign: "center" }}>
          Carregando histórico...
        </Text>
      </View>
    );
  }

  if (tipoUsuario !== "administrador") {
    return (
      <View style={styles.container}>
        <PageHeader titulo="Acesso restrito" subtitulo="Somente administradores podem acessar o histórico." icone="lock-closed" tom="perigo" />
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
        <PageHeader titulo="Histórico" subtitulo="Relatórios de compras e doações, movimentações e correção de saídas." icone="time" tom="secundario" />

        <Bloco
          titulo="Período do relatório"
          descricao="Escolha o mês e o ano para visualizar somente as compras e doações daquele período."
        >
          <CampoSelecao
            label="Ano"
            value={anoSelecionado}
            onChange={setAnoSelecionado}
            options={anosDisponiveis}
          />

          <CampoSelecao
            label="Mês"
            value={mesSelecionado}
            onChange={setMesSelecionado}
            options={meses.map((item) => ({
              label: item.nome,
              value: item.valor,
            }))}
          />
        </Bloco>

        <Bloco
          titulo="Filtrar registros"
          descricao="Escolha se deseja ver todos os registros, somente compras, somente doações ou apenas dados fictícios."
        >
          <FiltrosRapidos label="Tipo de registro" value={filtroTipo} onChange={setFiltroTipo}
            options={[
              { label: "Todos", value: "todos" }, { label: "Compras", value: "compras" },
              { label: "Doações", value: "doacoes" }, { label: "Fictícios", value: "simulados" },
            ]} />
          <TextInput value={buscaHistorico} onChangeText={setBuscaHistorico}
            placeholder="Buscar por produto ou categoria" placeholderTextColor={colors.textoSuave}
            accessibilityLabel="Buscar no histórico do período" style={styles.input} />
        </Bloco>

        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel="Salvar relatório PDF"
          accessibilityHint="Salva o relatório na pasta escolhida ou permite salvar como PDF no navegador."
          onPress={gerarPdfHistorico}
          style={({ pressed }) => [
            styles.botaoSalvar,
            {
              marginTop: 0,
              marginBottom: 16,
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <LabelBotao icone="document-text" estilo={styles.textoBotao}>Baixar relatório em PDF</LabelBotao>
        </Pressable>

        <Bloco
          titulo="Resumo do mês"
          descricao="Resumo apenas do mês e ano selecionados."
        >
          <LinhaResumo
            titulo="Registros encontrados"
            valor={registrosDoMes.length}
            descricao="Compras e doações do período"
            tipo="info"
          />

          <LinhaResumo
            titulo="Compras"
            valor={totalCompras}
            descricao={`Total gasto: ${formatarMoeda(valorTotalCompras)}`}
            tipo={totalCompras > 0 ? "alerta" : "info"}
          />

          <LinhaResumo
            titulo="Doações"
            valor={totalDoacoes}
            descricao={`Quantidade total doada: ${quantidadeTotalDoada}`}
            tipo={totalDoacoes > 0 ? "sucesso" : "info"}
          />

          <LinhaResumo
            titulo="Dados fictícios"
            valor={totalSimulados}
            descricao="Registros simulados usados para teste da IA"
            tipo={totalSimulados > 0 ? "alerta" : "info"}
          />
        </Bloco>

        {rankingCategorias.length > 0 && (
          <Bloco
            titulo="Categorias mais registradas"
            descricao="Categorias com maior quantidade movimentada no período."
          >
            {rankingCategorias.map((item: any) => (
              <LinhaResumo
                key={item.nome}
                titulo={item.nome}
                valor={item.quantidade}
                descricao={`${item.registros} registro(s) no período`}
                tipo="neutro"
              />
            ))}
          </Bloco>
        )}

        <Text accessibilityRole="header" style={styles.subtitulo}>
          Registros do período
        </Text>

        {registrosDoMes.length === 0 ? (
          <Text style={styles.listaVazia}>
            Nenhuma compra ou doação encontrada para o mês selecionado.
          </Text>
        ) : (
          registrosDoMes.map((item) => (
            <CardRegistro key={item.id} item={item} />
          ))
        )}

        <Bloco titulo="Movimentações e correções" descricao="Entradas, consumos, descartes e ajustes. Para corrigir um consumo errado, escolha a saída e informe a quantidade correta. O registro original será preservado.">
          <Pressable accessibilityRole="button" onPress={() => { setMovimentacoesAbertas(!movimentacoesAbertas); setMovimentoCorrigir(null); }}
            style={{ backgroundColor: colors.secundarioClaro, borderRadius: 12, padding: 14, marginBottom: 12 }}>
            <Text style={{ color: colors.secundario, fontWeight: "900" }}>
              {movimentacoesAbertas ? "Ocultar movimentações ▲" : `Ver movimentações do mês (${movimentacoesDoMes.length}) ▼`}
            </Text>
          </Pressable>
          {movimentacoesAbertas && <>
            {!!mensagemCorrecao && <Text style={{ color: colors.texto, marginBottom: 12, fontWeight: "700" }}>{mensagemCorrecao}</Text>}
            {!movimentacoesDoMes.length && <Text style={{ color: colors.textoSuave }}>Nenhuma movimentação registrada no período selecionado.</Text>}
            {movimentacoesDoMes.slice(0, todasMovimentacoes ? undefined : 20).map((m) => (
              <View key={m.id} style={{ backgroundColor: colors.fundo, borderWidth: 1, borderColor: colors.borda,
                borderRadius: 14, padding: 13, marginBottom: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <Text style={{ color: colors.texto, fontWeight: "900", flex: 1 }}>{m.nomeProduto || "Produto"}</Text>
                  <Text style={{ color: m.tipo === "descarte" ? colors.perigo : colors.secundario, fontWeight: "800" }}>
                    {m.tipo === "saida" ? "Consumo" : m.tipo === "correcao_saida" ? "Correção de consumo" : m.tipo === "descarte" ? "Descarte" : m.tipo === "entrada" ? "Entrada" : m.tipo === "edicao" ? "Edição" : m.tipo === "ajuste" ? "Ajuste" : m.tipo === "exclusao" ? "Exclusão" : m.tipo || "Registro"}
                  </Text>
                </View>
                <Text style={{ color: colors.textoSuave, marginTop: 5 }}>
                  {formatarData(m.data)} • {m.tipo === "saida" ? (m.quantidadeCorrigida ?? m.quantidade) : m.quantidade} {m.tipoQuantidade || "unidades"}
                  {m.tipo === "saida" && m.quantidadeCorrigida !== undefined ? ` (original: ${m.quantidade})` : ""}
                </Text>
                {!!m.validade && <Text style={{ color: colors.textoSuave, marginTop: 4 }}>Lote com validade: {m.validade}</Text>}
                {m.tipo === "correcao_saida" && <Text style={{ color: colors.textoMedio, marginTop: 4 }}>
                  Saída corrigida: {m.quantidadeSaidaAnterior} → {m.quantidadeSaidaCorrigida} {m.tipoQuantidade}; saldo do lote: {m.quantidadeAnterior} → {m.quantidadeAtual}
                </Text>}
                {!!m.observacao && <Text style={{ color: colors.textoSuave, marginTop: 4 }}>Observação: {m.observacao}</Text>}
                {!!m.registradoPorNome && <Text style={{ color: colors.textoSuave, fontSize: 12, marginTop: 4 }}>Responsável: {m.registradoPorNome}</Text>}
                {m.tipo === "saida" && !!m.produtoId && <Pressable accessibilityRole="button"
                  onPress={() => selecionarMovimento(m)}
                  style={{ alignSelf: "flex-start", marginTop: 12, padding: 10, paddingHorizontal: 14,
                    backgroundColor: colors.secundarioClaro, borderRadius: 10 }}>
                  <Text style={{ color: colors.secundario, fontWeight: "800" }}>Corrigir este consumo</Text>
                </Pressable>}
                {movimentoCorrigir?.id === m.id && <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: colors.borda, paddingTop: 12 }}>
                  <Text style={{ color: colors.texto, fontWeight: "800", marginBottom: 6 }}>Quantidade realmente utilizada ({m.tipoQuantidade || "unidades"})</Text>
                  <TextInput value={novaQuantidadeSaida} onChangeText={(v) => { setNovaQuantidadeSaida(v); setRevisandoCorrecao(false); }} keyboardType="decimal-pad"
                    style={{ borderWidth: 1, borderColor: colors.bordaCampo, borderRadius: 12, backgroundColor: colors.card,
                      padding: 12, color: colors.texto, marginBottom: 12 }}/>
                  <Text style={{ color: colors.texto, fontWeight: "800", marginBottom: 6 }}>Motivo da correção</Text>
                  <TextInput value={motivoCorrecao} onChangeText={(v) => { setMotivoCorrecao(v); setRevisandoCorrecao(false); }}
                    placeholder="Ex.: Foram usados 2 kg em vez de 5 kg" multiline
                    style={{ borderWidth: 1, borderColor: colors.bordaCampo, borderRadius: 12, backgroundColor: colors.card,
                      padding: 12, minHeight: 72, textAlignVertical: "top", color: colors.texto, marginBottom: 10 }}/>
                  {revisandoCorrecao && <Text style={{ color: colors.alerta, fontWeight: "800", marginBottom: 8 }}>
                    Atenção: a correção ajustará o saldo do lote correspondente e registrará a justificativa. Confirma?
                  </Text>}
                  <Pressable disabled={salvandoCorrecao} onPress={concluirCorrecao}
                    style={{ borderRadius: 12, backgroundColor: colors.principal, padding: 13, alignItems: "center" }}>
                    <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>
                      {salvandoCorrecao ? "Salvando..." : revisandoCorrecao ? "Confirmar correção" : "Revisar correção"}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => { setMovimentoCorrigir(null); setMensagemCorrecao(""); }} style={{ padding: 12, alignItems: "center" }}>
                    <Text style={{ color: colors.textoMedio }}>Cancelar</Text>
                  </Pressable>
                </View>}
              </View>
            ))}
            {movimentacoesDoMes.length > 20 && <Pressable accessibilityRole="button" onPress={() => setTodasMovimentacoes(!todasMovimentacoes)}
              style={{ alignItems: "center", padding: 14 }}>
              <Text style={{ color: colors.secundario, fontWeight: "800" }}>{todasMovimentacoes ? "Mostrar menos" : `Mostrar todas (${movimentacoesDoMes.length})`}</Text>
            </Pressable>}
          </>}
        </Bloco>

        <View style={{ height: 24 }} />
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}
