import ScrollFormulario from "../../components/ScrollFormulario";
import { Alert } from "../../services/alertaUniversal";
import { createUserWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,

  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import CampoTexto from "../../components/CampoTexto";
import LabelBotao from "../../components/LabelBotao";
import { feedback } from "../../services/feedbackUI";
import PageHeader from "../../components/PageHeader";
import FiltrosRapidos from "../../components/FiltrosRapidos";
import { auth, db, secondaryAuth } from "../../services/firebaseConfig";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";

type Usuario = {
  id: string;
  nome?: string;
  email?: string;
  tipoUsuario?: string;
  ativo?: boolean;
  [key: string]: any;
};

// Utilizado apenas para exibição e filtros. Não modifica os dados do Firestore.
function normalizarPerfil(usuario: Usuario): string {
  return String(usuario.tipoUsuario || "").trim().toLowerCase();
}

const filtrosUsuarios = [
  { label: "Todos", value: "todos" },
  { label: "Ativos", value: "ativos" },
  { label: "Inativos", value: "inativos" },
  { label: "Administradores", value: "administradores" },
  { label: "Cozinheiros", value: "cozinheiros" },
  { label: "Doadores", value: "doadores" },
];


type BotaoOpcaoProps = {
  texto: string;
  selecionado: boolean;
  aoPressionar: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
};

function BotaoOpcao({
  texto,
  selecionado,
  aoPressionar,
  disabled = false,
  accessibilityHint,
}: BotaoOpcaoProps) {
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${texto}${selecionado ? ", selecionado" : ""}`}
      accessibilityHint={accessibilityHint || "Toque duas vezes para selecionar."}
      disabled={disabled}
      onPress={aoPressionar}
      style={({ pressed }) => [
        styles.opcao,
        {
          minHeight: 46,
          justifyContent: "center",
          opacity: disabled || pressed ? 0.65 : 1,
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
}

function LinhaResumo({
  titulo,
  valor,
  descricao,
  tipo = "neutro",
}: {
  titulo: string;
  valor: number | string;
  descricao: string;
  tipo?: "neutro" | "sucesso" | "alerta" | "perigo" | "info";
}) {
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
}

function Bloco({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
}) {
  return (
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
}

export default function Usuarios() {
  useThemeRevision();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [tipoUsuarioLogado, setTipoUsuarioLogado] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const scrollRef = useRef<ScrollView | null>(null);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [tipoUsuario, setTipoUsuario] = useState("cozinheiro");

  const [modoEdicao, setModoEdicao] = useState(false);
  const [idEditando, setIdEditando] = useState<string | null>(null);

  const [filtroStatus, setFiltroStatus] = useState("todos");

  const [carregando, setCarregando] = useState(false);
  const [idProcessando, setIdProcessando] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        setTipoUsuarioLogado("");
        setCarregandoPerfil(false);
        return;
      }

      try {
        const usuarioSnap = await getDoc(doc(db, "usuarios", usuario.uid));
        const dados = usuarioSnap.exists() ? usuarioSnap.data() : null;
        setTipoUsuarioLogado(String(dados?.tipoUsuario || "").toLowerCase());
      } catch (error) {
        console.log(error);
        setTipoUsuarioLogado("");
      } finally {
        setCarregandoPerfil(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (carregandoPerfil) return;

    if (tipoUsuarioLogado !== "administrador") {
      setUsuarios([]);
      setCarregandoLista(false);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, "usuarios"),
      (snapshot) => {
        const lista: Usuario[] = [];

        snapshot.forEach((documento) => {
          const dados = documento.data();

          lista.push({
            id: documento.id,
            ativo: dados.ativo !== false,
            ...dados,
          });
        });

        lista.sort((a, b) => {
          const nomeA = String(a.nome || "").toLowerCase();
          const nomeB = String(b.nome || "").toLowerCase();

          return nomeA.localeCompare(nomeB);
        });

        setUsuarios(lista);
        setCarregandoLista(false);
      },
      (error) => {
        console.log(error);
        setCarregandoLista(false);
        Alert.alert("Erro", "Não foi possível carregar os usuários.");
      }
    );

    return () => unsubscribe();
  }, [carregandoPerfil, tipoUsuarioLogado]);

  const limparCampos = () => {
    if (carregando) return;

    setNome("");
    setEmail("");
    setSenha("");
    setTipoUsuario("cozinheiro");
    setModoEdicao(false);
    setIdEditando(null);
  };

  const validarCadastro = () => {
    if (!nome.trim() || !email.trim() || !senha.trim()) {
      Alert.alert("Atenção", "Preencha nome, e-mail e senha.");
      return false;
    }

    if (!email.includes("@")) {
      Alert.alert("Atenção", "Digite um e-mail válido.");
      return false;
    }

    if (senha.length < 6) {
      Alert.alert("Atenção", "A senha precisa ter pelo menos 6 caracteres.");
      return false;
    }

    return true;
  };

  const validarEdicao = () => {
    if (!nome.trim()) {
      Alert.alert("Atenção", "Preencha o nome do usuário.");
      return false;
    }

    return true;
  };

  const cadastrarUsuario = async () => {
    if (carregando) return;

    if (!validarCadastro()) return;

    try {
      setCarregando(true);

      const credencial = await createUserWithEmailAndPassword(
        secondaryAuth,
        email.trim(),
        senha
      );

      await setDoc(doc(db, "usuarios", credencial.user.uid), {
        nome: nome.trim(),
        email: email.trim(),
        tipoUsuario,
        ativo: true,
        criadoEm: new Date(),
        atualizadoEm: new Date(),
      });

      await signOut(secondaryAuth);

      feedback.sucesso("Usuário cadastrado.");
      limparCampos();
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível cadastrar o usuário.");
    } finally {
      setCarregando(false);
    }
  };

  const editarUsuario = (usuario: Usuario) => {
    if (carregando) return;

    setModoEdicao(true);
    setIdEditando(usuario.id);
    setNome(usuario.nome || "");
    setEmail(usuario.email || "");
    setTipoUsuario(usuario.tipoUsuario || "cozinheiro");
    setSenha("");

    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 360, animated: true });
    }, 100);
  };

  const salvarEdicao = async () => {
    if (carregando || !idEditando) return;

    if (!validarEdicao()) return;

    try {
      setCarregando(true);
      setIdProcessando(idEditando);

      await updateDoc(doc(db, "usuarios", idEditando), {
        nome: nome.trim(),
        tipoUsuario,
        atualizadoEm: new Date(),
      });

      feedback.sucesso("Usuário atualizado.");
      limparCampos();
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível atualizar o usuário.");
    } finally {
      setCarregando(false);
      setIdProcessando(null);
    }
  };

  const confirmarAlteracaoStatus = (usuario: Usuario) => {
    if (carregando) return;
    if (usuario.id === auth.currentUser?.uid) {
      Alert.alert("Operação não permitida", "Você não pode desativar sua própria conta administrativa.");
      return;
    }

    const estaAtivo = usuario.ativo !== false;

    Alert.alert(
      estaAtivo ? "Desativar usuário" : "Reativar usuário",
      estaAtivo
        ? `Deseja desativar "${usuario.nome}"? O usuário não deverá mais acessar o sistema.`
        : `Deseja reativar "${usuario.nome}"? O usuário voltará a acessar o sistema.${normalizarPerfil(usuario) === "doador" ? " O e-mail precisará ser confirmado novamente." : ""}`,
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: estaAtivo ? "Desativar" : "Reativar",
          style: estaAtivo ? "destructive" : "default",
          onPress: () => alterarStatusUsuario(usuario.id, !estaAtivo),
        },
      ]
    );
  };

  const alterarStatusUsuario = async (id: string, novoStatus: boolean) => {
    if (carregando) return;
    if (id === auth.currentUser?.uid) {
      Alert.alert("Operação não permitida", "Você não pode alterar o status da sua própria conta.");
      return;
    }
    const alvo = usuarios.find((u) => u.id === id);
    if (!alvo) return;
    try {
      setCarregando(true);
      setIdProcessando(id);

      if (normalizarPerfil(alvo) === "doador") {
        // O Firebase Auth precisa ter emailVerified redefinido de verdade no servidor.
        // Não fazemos um falso "reset" alterando somente campos do Firestore.
        const { alterarStatusDoador } = await import("../../services/administracaoContas");
        await alterarStatusDoador(id, novoStatus);
      } else {
        await updateDoc(doc(db, "usuarios", id), {
          ativo: novoStatus,
          atualizadoEm: new Date(),
        });
      }

      const mensagem = novoStatus
        ? (normalizarPerfil(alvo) === "doador" ? "Doador reativado. Na próxima entrada, precisará verificar o e-mail novamente." : "Usuário reativado!")
        : "Usuário desativado!";
      feedback.sucesso(mensagem);
    } catch (error) {
      console.log(error);
      const mensagem = error instanceof Error ? error.message : "Não foi possível alterar o status do usuário.";
      Alert.alert("Não foi possível alterar a conta", mensagem);
    } finally {
      setCarregando(false);
      setIdProcessando(null);
    }
  };

  const totalUsuarios = usuarios.length;
  const totalAtivos = usuarios.filter((usuario) => usuario.ativo !== false).length;
  const totalInativos = usuarios.filter((usuario) => usuario.ativo === false).length;

  const totalAdministradores = usuarios.filter(
    (usuario) => normalizarPerfil(usuario) === "administrador"
  ).length;

  const totalCozinheiros = usuarios.filter(
    (usuario) => normalizarPerfil(usuario) === "cozinheiro"
  ).length;

  const totalDoadores = usuarios.filter(
    (usuario) => normalizarPerfil(usuario) === "doador"
  ).length;

  const totalOutrosPerfis = totalUsuarios - totalAdministradores - totalCozinheiros - totalDoadores;

  const usuariosFiltrados = usuarios.filter((usuario) => {
    const estaAtivo = usuario.ativo !== false;
    const perfil = normalizarPerfil(usuario);

    if (filtroStatus === "ativos") return estaAtivo;
    if (filtroStatus === "inativos") return !estaAtivo;
    if (filtroStatus === "administradores") return perfil === "administrador";
    if (filtroStatus === "cozinheiros") return perfil === "cozinheiro";
    if (filtroStatus === "doadores") return perfil === "doador";

    return true;
  });

  const CardUsuario = ({ item }: { item: Usuario }) => {
    const estaAtivo = item.ativo !== false;
    const processandoEsteItem = carregando && idProcessando === item.id;
    const perfil = normalizarPerfil(item);
    const ehAdmin = perfil === "administrador";
    const ehDoador = perfil === "doador";
    const perfilTexto = ehAdmin
      ? "Administrador"
      : ehDoador
        ? "Doador"
        : perfil === "cozinheiro"
          ? "Cozinheiro"
          : "Não identificado";

    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`Usuário ${item.nome || "sem nome"}. E-mail ${
          item.email || "não informado"
        }. Tipo ${perfilTexto}. Status ${
          estaAtivo ? "ativo" : "inativo"
        }.`}
        style={{
          backgroundColor: estaAtivo ? colors.card : colors.perigoFundo,
          borderColor: estaAtivo ? colors.borda : colors.perigo,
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
              {item.nome || "Usuário sem nome"}
            </Text>

            <Text style={{ color: colors.textoSuave, lineHeight: 21 }}>
              {item.email || "E-mail não informado"}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: estaAtivo
                ? colors.sucessoFundo
                : colors.perigoFundo,
              borderColor: estaAtivo ? colors.sucesso : colors.perigo,
              borderWidth: 1,
              borderRadius: 999,
              paddingVertical: 6,
              paddingHorizontal: 12,
            }}
          >
            <Text
              style={{
                color: estaAtivo ? colors.sucesso : colors.perigo,
                fontWeight: "900",
                fontSize: 13,
              }}
            >
              {estaAtivo ? "Ativo" : "Inativo"}
            </Text>
          </View>
        </View>

        <Text
          style={{
            color: colors.texto,
            fontWeight: "800",
            marginTop: 10,
          }}
        >
          Perfil: {perfilTexto}
        </Text>

        <Text style={{ color: colors.textoSuave, marginTop: 4, lineHeight: 20 }}>
            {ehAdmin
              ? "Pode gerenciar usuários, histórico, análise e estoque."
              : ehDoador
                ? "Pode acompanhar suas doações e enviar novas solicitações."
                : "Pode cadastrar itens, consultar estoque e registrar movimentações."}
        </Text>

        {processandoEsteItem && (
          <View style={{ marginTop: 10 }}>
            <ActivityIndicator size="small" color={colors.principal} />

            <Text style={{ textAlign: "center", marginTop: 5 }}>
              Processando alteração...
            </Text>
          </View>
        )}

        <View
          style={{
            flexDirection: "row",
            gap: 10,
            marginTop: 14,
          }}
        >
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Editar usuário ${item.nome || ""}`}
            accessibilityHint="Abre o formulário para editar nome e perfil do usuário."
            disabled={carregando}
            style={({ pressed }) => [
              styles.botaoEditar,
              {
                flex: 1,
                minHeight: 50,
                justifyContent: "center",
                opacity: carregando || pressed ? 0.65 : 1,
              },
            ]}
            onPress={() => editarUsuario(item)}
          >
            <LabelBotao icone="create" estilo={styles.textoBotaoCard}>Editar</LabelBotao>
          </Pressable>

          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={
              estaAtivo
                ? `Desativar usuário ${item.nome || ""}`
                : `Reativar usuário ${item.nome || ""}`
            }
            accessibilityHint={
              estaAtivo
                ? "Impede que o usuário acesse o sistema."
                : "Permite que o usuário volte a acessar o sistema."
            }
            disabled={carregando}
            style={({ pressed }) => [
              styles.botaoExcluir,
              {
                flex: 1,
                minHeight: 50,
                justifyContent: "center",
                opacity: carregando || pressed ? 0.65 : 1,
                backgroundColor: estaAtivo ? colors.perigo : colors.sucesso,
              },
            ]}
            onPress={() => confirmarAlteracaoStatus(item)}
          >
            <Text style={styles.textoBotaoCard}>
              {processandoEsteItem
                ? "Aguarde..."
                : estaAtivo
                ? "Desativar"
                : "Reativar"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  if (carregandoPerfil || carregandoLista) {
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
          accessibilityLabel="Carregando usuários"
        />

        <Text style={{ marginTop: 10, textAlign: "center" }}>
          Carregando usuários...
        </Text>
      </View>
    );
  }

  if (tipoUsuarioLogado !== "administrador") {
    return (
      <View style={styles.container}>
        <PageHeader titulo="Acesso restrito" subtitulo="Somente administradores podem cadastrar e editar usuários." icone="lock-closed" tom="perigo" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollFormulario
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={{
        paddingBottom: 120,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader titulo="Usuários" subtitulo="Gerencie administradores, cozinheiros e doadores cadastrados." icone="people" tom="roxo" />

      <Bloco
        titulo="Resumo dos usuários"
        descricao="Visão geral das contas cadastradas no aplicativo."
      >
        <LinhaResumo
          titulo="Total de usuários"
          valor={totalUsuarios}
          descricao="Todas as contas cadastradas"
          tipo="info"
        />

        <LinhaResumo
          titulo="Usuários ativos"
          valor={totalAtivos}
          descricao="Contas com acesso liberado"
          tipo="sucesso"
        />

        <LinhaResumo
          titulo="Usuários inativos"
          valor={totalInativos}
          descricao="Contas bloqueadas no sistema"
          tipo={totalInativos > 0 ? "perigo" : "info"}
        />

        <LinhaResumo
          titulo="Administradores"
          valor={totalAdministradores}
          descricao="Usuários com acesso completo"
          tipo="alerta"
        />

        <LinhaResumo
          titulo="Cozinheiros"
          valor={totalCozinheiros}
          descricao="Usuários de operação da despensa"
          tipo="neutro"
        />

        <LinhaResumo
          titulo="Doadores"
          valor={totalDoadores}
          descricao="Contas que oferecem e acompanham doações"
          tipo="sucesso"
        />

        {totalOutrosPerfis > 0 && (
          <LinhaResumo
            titulo="Perfis não identificados"
            valor={totalOutrosPerfis}
            descricao="Confira o campo tipoUsuario desses registros no Firebase"
            tipo="alerta"
          />
        )}
      </Bloco>

      <Bloco
        titulo={modoEdicao ? "Editar usuário" : "Novo usuário"}
        descricao={
          modoEdicao
            ? "Altere o nome ou o perfil de acesso. O e-mail não é editado por segurança."
            : "Cadastre uma nova conta para acessar o sistema."
        }
      >
        <Text style={styles.label}>Nome</Text>

        <CampoTexto
          accessible
          accessibilityLabel="Nome do usuário"
          accessibilityHint="Digite o nome da pessoa que usará o sistema."
          style={styles.input}
          placeholder="Nome"
          value={nome}
          editable={!carregando}
          onChangeText={setNome}
        />

        <Text style={styles.label}>E-mail</Text>

        <CampoTexto
          accessible
          accessibilityLabel="E-mail do usuário"
          accessibilityHint={
            modoEdicao
              ? "O e-mail não pode ser alterado nesta tela."
              : "Digite o e-mail usado para login."
          }
          style={[styles.input, modoEdicao && { opacity: 0.65 }]}
          placeholder="E-mail"
          value={email}
          editable={!carregando && !modoEdicao}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        {modoEdicao && (
          <Text
            style={{
              marginTop: -6,
              marginBottom: 12,
              color: colors.textoSuave,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            O e-mail não é alterado aqui para evitar conflito com o Firebase
            Authentication.
          </Text>
        )}

        {!modoEdicao && (
          <>
            <Text style={styles.label}>Senha</Text>

            <CampoTexto
              accessible
              accessibilityLabel="Senha do usuário"
              accessibilityHint="Digite uma senha com pelo menos seis caracteres."
              style={styles.input}
              placeholder="Senha"
              value={senha}
              editable={!carregando}
              onChangeText={setSenha}
              secureTextEntry
            />
          </>
        )}

        <Text style={styles.label}>Perfil de acesso</Text>

        {modoEdicao && tipoUsuario === "doador" ? (
          <Text style={{ color: colors.textoSuave, marginVertical: 12 }}>
            Esta é uma conta de doador. O perfil de acesso será preservado.
          </Text>
        ) : (
          <View style={styles.opcoes}>
            <BotaoOpcao
              texto="Administrador"
              selecionado={tipoUsuario === "administrador"}
              accessibilityHint="Seleciona acesso completo ao sistema."
              disabled={carregando}
              aoPressionar={() => setTipoUsuario("administrador")}
            />

            <BotaoOpcao
              texto="Cozinheiro"
              selecionado={tipoUsuario === "cozinheiro"}
              accessibilityHint="Seleciona acesso para operação da despensa."
              disabled={carregando}
              aoPressionar={() => setTipoUsuario("cozinheiro")}
            />
          </View>
        )}

        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={
            modoEdicao ? "Salvar alterações do usuário" : "Cadastrar usuário"
          }
          accessibilityHint="Salva os dados da conta."
          disabled={carregando}
          style={({ pressed }) => [
            styles.botaoSalvar,
            {
              minHeight: 54,
              opacity: carregando || pressed ? 0.65 : 1,
            },
          ]}
          onPress={modoEdicao ? salvarEdicao : cadastrarUsuario}
        >
          {carregando && !idProcessando ? (
            <ActivityIndicator color={colors.textoClaro} />
          ) : (
            <LabelBotao
              icone={modoEdicao ? "save" : "person-add"}
              estilo={styles.textoBotao}
            >
              {modoEdicao ? "Salvar alterações" : "Cadastrar usuário"}
            </LabelBotao>
          )}
        </Pressable>

        {carregando && !idProcessando && (
          <Text
            accessibilityLiveRegion="polite"
            style={{ textAlign: "center", marginTop: 10 }}
          >
            {modoEdicao ? "Salvando alterações..." : "Cadastrando usuário..."}
          </Text>
        )}

        {modoEdicao && (
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Cancelar edição de usuário"
            disabled={carregando}
            style={({ pressed }) => [
              styles.botaoCancelar,
              {
                minHeight: 52,
                opacity: carregando || pressed ? 0.65 : 1,
              },
            ]}
            onPress={limparCampos}
          >
            <LabelBotao icone="close-circle" estilo={styles.textoCancelar}>Cancelar edição</LabelBotao>
          </Pressable>
        )}
      </Bloco>

      <Bloco
        titulo="Filtrar usuários"
        descricao="Selecione a situação das contas que deseja visualizar."
      >
        <FiltrosRapidos
          label="Filtrar usuários"
          value={filtroStatus}
          onChange={setFiltroStatus}
          options={filtrosUsuarios}
        />
      </Bloco>

      <Text accessibilityRole="header" style={styles.subtitulo}>
        Usuários encontrados ({usuariosFiltrados.length})
      </Text>

      <FlatList
        data={usuariosFiltrados}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CardUsuario item={item} />}
        scrollEnabled={false}
        ListEmptyComponent={
          <Text style={styles.listaVazia}>
            {filtroStatus === "doadores"
              ? "Nenhum doador com perfil 'doador' foi encontrado na coleção usuarios."
              : "Nenhum usuário encontrado para este filtro."}
          </Text>
        }
      />

      <View style={{ height: 24 }} />
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}