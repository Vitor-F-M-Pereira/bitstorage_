import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { auth, db } from "../services/firebaseConfig";
import { Necessidade, PERGUNTAS_RAPIDAS } from "../services/assistenteEstoque";
import { responderRanking } from "../services/assistenteRanking";
import { encontrarTutorial, formatarTutorial, type PerfilAjuda } from "../services/manualBitStorage";
import { perguntarAoServidor } from "../services/assistenteGemini";
import { agruparProdutos, LoteEstoque } from "../services/lotesEstoque";
import { localizarProdutos, responderNaturalmenteSemIA } from "../services/assistenteConversacional";
import { useAssistenteSessao, criarMensagem, boasVindas } from "../services/AssistenteSessao";
import { consultarContextoOperacional } from "../services/contextoOperacional";
import { colors , useThemeRevision} from "../styles/globalStyles";

/** Compartilhado entre a tela completa e o balão flutuante. Nenhuma escrita no banco. */
export default function AssistenteConversa({ compacto = false, onFechar }: { compacto?: boolean; onFechar?: () => void }) {
  useThemeRevision();
  const [perfil, setPerfil] = useState("");
  const [verificandoPerfil, setVerificandoPerfil] = useState(true);
  const [carregandoEstoque, setCarregandoEstoque] = useState(true);
  const [erroEstoque, setErroEstoque] = useState("");
  const [emCache, setEmCache] = useState(false);
  const [lotes, setLotes] = useState<LoteEstoque[]>([]);
  const [necessidades, setNecessidades] = useState<Necessidade[]>([]);
  const { mensagens, setMensagens, pergunta, setPergunta, enviando, setEnviando,
    contexto, setContexto, estadoIA, setEstadoIA, detalheIA, setDetalheIA,
    avaliacoes, setAvaliacoes, bloqueio, proximaTentativaIA, geracao, limpar } = useAssistenteSessao();
  const scroll = useRef<ScrollView>(null);
  const permitido = perfil === "administrador" || perfil === "cozinheiro";

  useEffect(() => {
    let montado = true;
    let pararLotes: (() => void) | undefined;
    let pararNecessidades: (() => void) | undefined;
    const pararAuth = onAuthStateChanged(auth, async (usuario) => {
      pararLotes?.(); pararLotes = undefined;
      pararNecessidades?.(); pararNecessidades = undefined;
      if (!montado) return;
      setPerfil("");
      setLotes([]);
      setNecessidades([]);
      setEmCache(false);
      setErroEstoque("");
      setVerificandoPerfil(true);
      setCarregandoEstoque(true);
      if (!usuario) { setVerificandoPerfil(false); setCarregandoEstoque(false); return; }
      try {
        const snap = await getDoc(doc(db, "usuarios", usuario.uid));
        if (!montado || auth.currentUser?.uid !== usuario.uid) return;
        const dados = snap.exists() ? snap.data() : {};
        const tipo = dados.ativo === false ? "" : String(dados.tipoUsuario || "").trim().toLowerCase();
        if (tipo !== "administrador" && tipo !== "cozinheiro") {
          setVerificandoPerfil(false);
          setCarregandoEstoque(false);
          return;
        }
        setPerfil(tipo);
        setVerificandoPerfil(false);
        pararLotes = onSnapshot(collection(db, "alimentos"), { includeMetadataChanges: true }, (s) => {
          if (!montado) return;
          setLotes(s.docs.map((d) => ({ id: d.id, ...d.data() })));
          setEmCache(s.metadata.fromCache);
          setCarregandoEstoque(false);
          setErroEstoque("");
        }, () => {
          if (!montado) return;
          setErroEstoque("Não consegui ler o estoque. Verifique sua conexão e as permissões do Firebase.");
          setCarregandoEstoque(false);
        });
        pararNecessidades = onSnapshot(collection(db, "itens_prioritarios"), (s) => {
          if (montado) setNecessidades(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        }, () => { if (montado) setNecessidades([]); });
      } catch {
        if (!montado) return;
        setErroEstoque("Não consegui validar sua conta. Entre novamente e tente abrir o assistente.");
        setCarregandoEstoque(false);
        setVerificandoPerfil(false);
      }
    });
    return () => { montado = false; pararAuth(); pararLotes?.(); pararNecessidades?.(); };
  }, []);

  const indicadores = useMemo(() => {
    const produtos = agruparProdutos(lotes);
    return {
      produtos: produtos.filter((p) => p.totalDisponivel > 0).length,
      vencendo: produtos.reduce((a, p) => a + p.qtdLotesProximos, 0),
      vencidos: produtos.reduce((a, p) => a + p.qtdLotesVencidos, 0),
    };
  }, [lotes]);

  const enviar = async (texto: string) => {
    const consulta = texto.trim().slice(0, 500);
    if (!consulta || bloqueio.current || !permitido) return;
    const usuarioInicio = auth.currentUser?.uid;
    const geracaoInicio = geracao.current;
    bloqueio.current = true;
    setEnviando(true);
    setPergunta("");
    setMensagens((antigas) => [...antigas, criarMensagem("usuario", consulta)]);
    try {
      if (carregandoEstoque || erroEstoque) {
        setMensagens((antigas) => [...antigas, criarMensagem("assistente", erroEstoque || "Estou sincronizando os dados da despensa. Tente novamente quando terminar.", { fonte: "ajuda" })]);
        return;
      }
      // O Gemini deve interpretar a frase inteira antes de qualquer regra local.
      // Ranking/tutorial local são alternativas quando a IA estiver indisponível.
      const responderAlternativa = () => {
        const produtos = agruparProdutos(lotes);
        const ranking = responderRanking(consulta, produtos);
        if (ranking) return criarMensagem("assistente", ranking, { fonte: "estoque" });
        const tutorial = encontrarTutorial(consulta, perfil as PerfilAjuda);
        if (tutorial) return criarMensagem("assistente", formatarTutorial(tutorial), {
          fonte: "orientacao", rota: tutorial.rota, tituloRota: tutorial.rota ? "Abrir a tela" : undefined,
        });
        const local = responderNaturalmenteSemIA(consulta, lotes, necessidades, new Date(), contexto);
        const referencias = localizarProdutos(consulta, produtos, contexto);
        if (referencias.length) setContexto({ produto: referencias[0].nome, produtos: referencias.map((p) => p.nome) });
        return criarMensagem("assistente", local.texto, local);
      };
      // O Gemini interpreta primeiro; após uma falha, oferecemos o modo básico
      // sem prender a cozinheira em novas tentativas de 35 segundos a cada mensagem.
      if (Date.now() < proximaTentativaIA.current) {
        setMensagens((antigas) => [...antigas, responderAlternativa()]);
        return;
      }
      try {
        const anterior = mensagens.filter((m) => m.autor === "usuario" || m.fonte === "ia")
          .slice(-14).map((m) => ({ papel: m.autor, texto: m.texto.slice(0, 650) }));
        // Consultas adicionais sem PII. A validacao de perfil e repetida no Azure.
        const operacionais = await consultarContextoOperacional(usuarioInicio || "", perfil);
        if (geracao.current !== geracaoInicio || auth.currentUser?.uid !== usuarioInicio) return;
        const resposta = await perguntarAoServidor(consulta, anterior, lotes, necessidades, operacionais);
        // Se alguém trocar de usuário enquanto a IA responde, não exibir dados da sessão anterior.
        if (auth.currentUser?.uid !== usuarioInicio || geracao.current !== geracaoInicio) return;
        setEstadoIA("conectada");
        setDetalheIA("");
        proximaTentativaIA.current = 0;
        const referencias = localizarProdutos(consulta, agruparProdutos(lotes), contexto);
        if (referencias.length) setContexto({ produto: referencias[0].nome, produtos: referencias.map((p) => p.nome) });
        setMensagens((antigas) => [...antigas, criarMensagem("assistente", resposta.texto, {
          fonte: "ia", rota: resposta.rota, tituloRota: resposta.tituloRota,
        })]);
        return;
      } catch (erro) {
        if (auth.currentUser?.uid !== usuarioInicio || geracao.current !== geracaoInicio) return;
        setEstadoIA("indisponivel");
        setDetalheIA(erro instanceof Error ? erro.message : "Não consegui acessar a IA.");
        proximaTentativaIA.current = Date.now() + 45_000;
        // A alternativa local é identificada no cabeçalho, nunca disfarçada de Gemini.
        setMensagens((antigas) => [...antigas, responderAlternativa()]);
      }
    } finally {
      if (geracao.current === geracaoInicio) {
        bloqueio.current = false;
        setEnviando(false);
      }
    }
  };

  const navegar = (rota: string) => {
    if ((rota === "/(tabs)/historico" || rota === "/(tabs)/solicitacoes_doacao" || rota === "/(tabs)/usuarios") && perfil !== "administrador") {
      setMensagens((antigas) => [...antigas, criarMensagem("assistente", "As correções de consumo no Histórico são exclusivas do administrador.", { fonte: "ajuda" })]);
      return;
    }
    onFechar?.();
    // Deixa o Modal fechar antes de navegar: reduz conflito com a árvore nativa do Drawer.
    requestAnimationFrame(() => router.push(rota as any));
  };

  if (verificandoPerfil) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.principal} /><Text style={{ color: colors.textoSuave, marginTop: 10 }}>Verificando acesso...</Text></View>;
  if (!permitido) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}><Ionicons name="lock-closed-outline" size={30} color={colors.perigo} /><Text style={{ color: colors.texto, textAlign: "center", marginTop: 12 }}>Disponível apenas para administradores e cozinheiros.</Text></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.fundo }} behavior={compacto ? undefined : Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}>
      <View style={{ backgroundColor: colors.card, padding: compacto ? 12 : 16, borderBottomWidth: 1, borderBottomColor: colors.borda }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ backgroundColor: colors.principalClaro, padding: 9, borderRadius: 14 }}><Ionicons name="chatbubbles" size={22} color={colors.principalEscuro} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: compacto ? 16 : 19, color: colors.principalEscuro, fontWeight: "900" }}>Assistente da Cozinha</Text>
            <Text style={{ fontSize: 11, color: erroEstoque ? colors.perigo : colors.textoMedio }}>
              {erroEstoque ? "Estoque indisponível" : carregandoEstoque ? "Sincronizando estoque…" : emCache ? "Dados em cache — podem estar desatualizados" : estadoIA === "conectada" ? "Estoque conectado • Gemini respondendo" : estadoIA === "indisponivel" ? "Estoque conectado • modo básico (Gemini indisponível)" : "Estoque conectado • verificando Gemini na primeira pergunta"}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar conversa" onPress={limpar} style={{ padding: 7 }}><Ionicons name="refresh-outline" color={colors.textoMedio} size={22} /></Pressable>
          {!!onFechar && <Pressable accessibilityRole="button" accessibilityLabel="Fechar assistente" onPress={onFechar} style={{ padding: 7 }}><Ionicons name="close" color={colors.texto} size={25} /></Pressable>}
        </View>
        {!compacto && <Text style={{ marginTop: 8, fontSize: 12, color: colors.textoSuave }}>{indicadores.produtos} produtos disponíveis • {indicadores.vencendo} lotes próximos do vencimento • {indicadores.vencidos} vencidos</Text>}
        {estadoIA === "indisponivel" && !!detalheIA && <Text accessibilityRole="alert" style={{ marginTop: 6, fontSize: 11, color: colors.textoMedio }} numberOfLines={2}>Modo básico ativo: {detalheIA}</Text>}
      </View>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 12, paddingBottom: 18 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {mensagens.length === 1 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {["Quais os 3 produtos com menos quantidade?", "O que vence esta semana?", "Como registro um consumo?", ...PERGUNTAS_RAPIDAS].slice(0, compacto ? 3 : 5).map((s) => (
            <Pressable key={s} accessibilityRole="button" disabled={enviando} onPress={() => enviar(s)} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.bordaForte, backgroundColor: colors.card }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.principalEscuro }}>{s}</Text>
            </Pressable>
          ))}
        </View>}
        {mensagens.map((m) => (
          <View key={m.id} style={{ maxWidth: "96%", alignSelf: m.autor === "usuario" ? "flex-end" : "flex-start", marginBottom: 10, borderRadius: 16, padding: 12, backgroundColor: m.autor === "usuario" ? colors.principalEscuro : colors.card, borderWidth: m.autor === "usuario" ? 0 : 1, borderColor: colors.borda }}>
            <Text style={{ fontWeight: "900", fontSize: 11, marginBottom: 5, color: m.autor === "usuario" ? colors.principalClaro : colors.principal }}>
              {m.autor === "usuario" ? "Você" : m.fonte === "ia" ? "Assistente • Gemini" : m.fonte === "estoque" ? "Assistente • Estoque" : "Assistente"}
            </Text>
            <Text selectable style={{ color: m.autor === "usuario" ? colors.textoClaro : colors.texto, fontSize: 14, lineHeight: 21 }}>{m.texto}</Text>
            {!!m.rota && !!m.tituloRota && <Pressable accessibilityRole="button" onPress={() => navegar(m.rota!)} style={{ marginTop: 9, borderRadius: 10, padding: 10, minHeight: 42, alignItems: "center", justifyContent: "center", backgroundColor: colors.principalClaro, flexDirection: "row", gap: 7 }}>
              <Ionicons name="open-outline" size={16} color={colors.principalEscuro} />
              <Text style={{ fontSize: 13, fontWeight: "800", color: colors.principalEscuro }}>{m.tituloRota}</Text>
            </Pressable>}
            {m.autor === "assistente" && m.fonte !== "ajuda" && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 9, flexWrap: "wrap" }}>
                <Text style={{ color: colors.textoSuave, fontSize: 11 }}>Foi útil?</Text>
                {(["util", "melhorar"] as const).map((resposta) => (
                  <Pressable key={resposta} accessibilityRole="button"
                    accessibilityLabel={resposta === "util" ? "Resposta útil" : "Resposta não ajudou"}
                    onPress={() => setAvaliacoes((anterior) => ({ ...anterior, [m.id]: resposta }))}
                    style={{ paddingVertical: 5, paddingHorizontal: 9, borderRadius: 9, minHeight: 32,
                      backgroundColor: avaliacoes[m.id] === resposta ? colors.principalClaro : colors.fundo }}>
                    <Text style={{ fontSize: 11, color: colors.principalEscuro }}>
                      {resposta === "util" ? "👍 Sim" : "👎 Não"}
                    </Text>
                  </Pressable>
                ))}
                {avaliacoes[m.id] && <Text style={{ fontSize: 10, color: colors.textoSuave }}>Avaliação nesta sessão</Text>}
              </View>
            )}
          </View>
        ))}
        {enviando && <View style={{ alignSelf: "flex-start", flexDirection: "row", gap: 7, padding: 10 }}><ActivityIndicator color={colors.principal} size="small"/><Text style={{ color: colors.textoSuave }}>Consultando e preparando a resposta...</Text></View>}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.borda, backgroundColor: colors.card, padding: 10, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <TextInput accessibilityLabel="Digite sua pergunta" value={pergunta} onChangeText={setPergunta} placeholder="Pergunte como preferir…" placeholderTextColor={colors.textoSuave} multiline maxLength={500} style={{ flex: 1, minHeight: 44, maxHeight: 95, borderWidth: 1, borderColor: colors.bordaCampo, borderRadius: 13, backgroundColor: colors.fundo, color: colors.texto, padding: 10, textAlignVertical: "top" }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Enviar pergunta" onPress={() => enviar(pergunta)} disabled={!pergunta.trim() || enviando} style={{ height: 46, width: 46, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: !pergunta.trim() || enviando ? colors.cinzaEscuro : colors.principal }}>
          {enviando ? <ActivityIndicator size="small" color={colors.card} /> : <Ionicons name="send" color={colors.card} size={20} />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
