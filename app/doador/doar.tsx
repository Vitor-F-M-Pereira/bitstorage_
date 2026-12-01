import ScrollFormulario from "../../components/ScrollFormulario";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import CampoSelecao from "../../components/CampoSelecao";
import CampoTexto from "../../components/CampoTexto";
import LabelBotao from "../../components/LabelBotao";
import PageHeader, { IconBadge } from "../../components/PageHeader";
import { infoEntrega } from "../../config/entrega";
import { useDoador } from "../../services/DoadorContext";
import {
  gruposCategoria,
  tiposQuantidade,
  useItensNecessarios,
} from "../../services/doadorService";
import { db } from "../../services/firebaseConfig";
import {
  converterDataBrasileira,
  formatarTelefone,
  mascararData,
} from "../../services/formatadores";
import { colors, metrics, styles , useThemeRevision} from "../../styles/globalStyles";

function primeiro(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] : valor;
}

export default function DoarScreen() {
  useThemeRevision();
  const { perfil } = useDoador();
  const params = useLocalSearchParams<{ item?: string; categoria?: string; unidade?: string }>();
  const { itens } = useItensNecessarios();

  const [produto, setProduto] = useState("");
  const [categoria, setCategoria] = useState("Alimentos");
  const [quantidade, setQuantidade] = useState("");
  const [unidade, setUnidade] = useState("unidades");
  const [validade, setValidade] = useState("");
  const [observacao, setObservacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [enviada, setEnviada] = useState(false);

  // Pré-preenche quando o doador chega pelo botão "Quero doar este item".
  useEffect(() => {
    const item = primeiro(params.item);
    const cat = primeiro(params.categoria);
    const uni = primeiro(params.unidade);

    if (item) setProduto(item);
    if (cat && gruposCategoria.includes(cat)) setCategoria(cat);
    if (uni && tiposQuantidade.includes(uni)) setUnidade(uni);
    setEnviada(false);
  }, [params.item, params.categoria, params.unidade]);

  const validar = () => {
    if (produto.trim().length < 2) return "Informe o que você quer doar.";

    const numero = Number(quantidade.replace(",", "."));
    if (!quantidade.trim() || isNaN(numero) || numero <= 0) {
      return "Informe uma quantidade maior que zero.";
    }

    if (validade.trim() && !converterDataBrasileira(validade.trim())) {
      return "A validade deve estar no formato DD/MM/AAAA.";
    }

    if (observacao.length > 300) return "A observação pode ter no máximo 300 caracteres.";

    return "";
  };

  const enviar = async () => {
    if (enviando) return;

    const problema = validar();
    setErro(problema);
    if (problema) return;

    try {
      setEnviando(true);

      const protocolo = `${perfil.uid.slice(0, 8)}_${Date.now()}`;
      const numero = Number(quantidade.replace(",", "."));
      const nomeProduto = produto.trim();

      await setDoc(doc(db, "intencoes_doacao", protocolo), {
        protocolo,

        nomeDoador: perfil.nome,
        contato: perfil.telefone,
        contatoOriginal: formatarTelefone(perfil.telefone),

        produto: nomeProduto,
        nomeProduto,
        item: nomeProduto,

        categoria,
        categoriaGeral: categoria,

        quantidade: numero,
        quantidadeTexto: quantidade.trim(),
        tipoQuantidade: unidade,

        validade: validade.trim(),
        validadeData: validade.trim() ? converterDataBrasileira(validade.trim()) : null,

        observacao: observacao.trim(),

        status: "pendente",
        origem: "area_doador",
        doadorUid: perfil.uid,

        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp(),
      });

      setProduto("");
      setQuantidade("");
      setValidade("");
      setObservacao("");
      setEnviada(true);
    } catch (error: any) {
      console.log(error);
      setErro(
        error?.code === "permission-denied"
          ? "Sem permissão para enviar. Confirme seu e-mail e tente novamente."
          : "Não foi possível enviar sua doação agora. Tente novamente em instantes."
      );
    } finally {
      setEnviando(false);
    }
  };

  if (enviada) {
    return (
      <ScrollFormulario
        style={styles.container}
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
      >
        <View
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.card,
            borderRadius: metrics.radiusLg,
            borderWidth: 1,
            borderColor: colors.borda,
            padding: 24,
            alignItems: "center",
          }}
        >
          <IconBadge nome="checkmark-circle" tom="sucesso" tamanho={76} />
          <Text
            accessibilityRole="header"
            style={{
              fontSize: 24,
              fontWeight: "900",
              color: colors.principalEscuro,
              marginTop: 16,
              textAlign: "center",
            }}
          >
            Doação registrada!
          </Text>
          <Text
            style={{
              fontSize: 15,
              lineHeight: 22,
              color: colors.textoMedio,
              textAlign: "center",
              marginTop: 8,
              marginBottom: 20,
            }}
          >
            Obrigado por ajudar. A equipe da Casa da Criança vai analisar e entrar
            em contato para combinar a entrega.
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver minhas doações"
            onPress={() => router.replace("/doador/historico")}
            style={({ pressed }) => [
              styles.botaoSalvar,
              { alignSelf: "stretch", marginTop: 0, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <LabelBotao icone="time" estilo={styles.textoBotao}>
              Ver minhas doações
            </LabelBotao>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fazer outra doação"
            onPress={() => setEnviada(false)}
            style={({ pressed }) => [
              styles.botaoSecundario,
              { alignSelf: "stretch", marginTop: 10, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <LabelBotao icone="add-circle" estilo={styles.textoCancelar}>
              Fazer outra doação
            </LabelBotao>
          </Pressable>
        </View>
      </ScrollFormulario>
    );
  }

  const temEntrega = !!(infoEntrega.endereco || infoEntrega.horario);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
    >
      <ScrollFormulario
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 100, maxWidth: 960, width: "100%", alignSelf: "center" }}
        keyboardShouldPersistTaps="handled"
      >
        <PageHeader
          titulo="Cadastrar doação"
          subtitulo="Preencha as informações. Campos com * são obrigatórios."
          icone="cube"
          tom="principal"
        />

        {itens.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <Text style={[styles.label, { marginTop: 0 }]}>Sugestões da Casa da Criança</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {itens.slice(0, 6).map((item) => {
                const ativo = produto.trim().toLowerCase() === item.nome.toLowerCase();

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    accessibilityLabel={`Sugestão: ${item.nome}${ativo ? ", selecionado" : ""}`}
                    onPress={() => {
                      setProduto(item.nome);
                      if (gruposCategoria.includes(item.categoriaGeral)) {
                        setCategoria(item.categoriaGeral);
                      }
                      if (tiposQuantidade.includes(item.tipoQuantidade)) {
                        setUnidade(item.tipoQuantidade);
                      }
                    }}
                    style={[
                      styles.opcao,
                      { flexDirection: "row", alignItems: "center", gap: 6 },
                      ativo && styles.opcaoSelecionada,
                    ]}
                  >
                    <Ionicons
                      name={item.nivel === "alta" ? "alert-circle" : "heart"}
                      size={16}
                      color={ativo ? colors.textoClaro : colors.principalEscuro}
                    />
                    <Text style={[styles.textoOpcao, ativo && styles.textoOpcaoSelecionada]}>
                      {item.nome}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <Text style={styles.label}>Produto *</Text>
        <CampoTexto
          icone="cube-outline"
          accessibilityLabel="Produto que você quer doar"
          placeholder="Ex.: Arroz, feijão, sabonete..."
          value={produto}
          editable={!enviando}
          onChangeText={setProduto}
          style={styles.input}
        />

        <CampoSelecao
          label="Categoria *"
          value={categoria}
          onChange={setCategoria}
          options={gruposCategoria.map((g) => ({ label: g, value: g }))}
          disabled={enviando}
        />

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Quantidade *</Text>
            <CampoTexto
              icone="calculator-outline"
              accessibilityLabel="Quantidade"
              placeholder="Ex.: 5"
              value={quantidade}
              editable={!enviando}
              onChangeText={setQuantidade}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>

          <View style={{ flex: 1 }}>
            <CampoSelecao
              label="Unidade *"
              value={unidade}
              onChange={setUnidade}
              options={tiposQuantidade.map((t) => ({ label: t, value: t }))}
              disabled={enviando}
            />
          </View>
        </View>

        <Text style={styles.label}>Validade (opcional)</Text>
        <CampoTexto
          icone="calendar-outline"
          accessibilityLabel="Validade, no formato dia, mês e ano"
          placeholder="DD/MM/AAAA"
          value={validade}
          editable={!enviando}
          onChangeText={(v) => setValidade(mascararData(v))}
          keyboardType="number-pad"
          style={styles.input}
        />

        <Text style={styles.label}>Observações (opcional)</Text>
        <CampoTexto
          icone="document-text-outline"
          accessibilityLabel="Observações"
          placeholder="Ex.: condições do produto, melhor horário..."
          value={observacao}
          editable={!enviando}
          onChangeText={setObservacao}
          multiline
          maxLength={300}
          style={[styles.input, { minHeight: 96 }]}
        />

        <View
          style={{
            backgroundColor: colors.secundarioClaro,
            borderColor: colors.secundario,
            borderWidth: 1,
            borderRadius: metrics.radiusMd,
            padding: 14,
            marginVertical: 8,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="location" size={20} color={colors.secundarioEscuro} />
            <Text
              accessibilityRole="header"
              style={{ fontSize: 16, fontWeight: "900", color: colors.secundarioEscuro }}
            >
              Como entregar
            </Text>
          </View>

          {temEntrega ? (
            <>
              {!!infoEntrega.endereco && (
                <Text style={{ color: colors.texto, lineHeight: 21 }}>
                  Endereço: {infoEntrega.endereco}
                </Text>
              )}
              {!!infoEntrega.horario && (
                <Text style={{ color: colors.texto, lineHeight: 21 }}>
                  Horário: {infoEntrega.horario}
                </Text>
              )}
              {!!infoEntrega.observacao && (
                <Text style={{ color: colors.textoMedio, lineHeight: 21 }}>
                  {infoEntrega.observacao}
                </Text>
              )}
            </>
          ) : (
            <Text style={{ color: colors.textoMedio, lineHeight: 21 }}>
              Depois de enviar, a equipe entra em contato pelo seu telefone para
              combinar o endereço e o horário da entrega.
            </Text>
          )}
        </View>

        {!!erro && (
          <View
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: "row",
              gap: 8,
              alignItems: "flex-start",
              backgroundColor: colors.perigoFundo,
              borderColor: colors.perigo,
              borderWidth: 1,
              borderRadius: 14,
              padding: 12,
              marginTop: 4,
            }}
          >
            <Ionicons name="alert-circle" size={20} color={colors.perigo} />
            <Text style={{ flex: 1, color: colors.perigo, fontWeight: "800", lineHeight: 20 }}>
              {erro}
            </Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar intenção de doação"
          disabled={enviando}
          onPress={enviar}
          style={({ pressed }) => [
            styles.botaoSalvar,
            { minHeight: 58, opacity: enviando || pressed ? 0.7 : 1 },
          ]}
        >
          {enviando ? (
            <ActivityIndicator color={colors.textoClaro} />
          ) : (
            <LabelBotao icone="checkmark-circle" estilo={styles.textoBotao}>
              Cadastrar doação
            </LabelBotao>
          )}
        </Pressable>
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}
