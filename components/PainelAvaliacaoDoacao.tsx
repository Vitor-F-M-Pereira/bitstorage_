import { obterRevisaoTema } from "../styles/themeRuntime";
import { useFocoFormulario } from "./ScrollFormulario";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
    Linking,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { db } from "../services/firebaseConfig";
import { colors , useThemeRevision} from "../styles/globalStyles";

type StatusDoacao =
  | "pendente"
  | "em_contato"
  | "confirmado"
  | "cancelado"
  | "recebido";

type Solicitacao = {
  id: string;
  nomeDoador: string;
  contato: string;
  contatoOriginal?: string;
  doadorUid?: string;
  emailDoador?: string;
  item: string;
  status: StatusDoacao;
  dataEntrega?: string;
  localEntrega?: string;
  comentarioAvaliacao?: string;
  motivoRecusa?: string; // Compatibilidade com recusas anteriores.
};

type Props = {
  solicitacao: Solicitacao;
  aoAtualizar: (alteracoes: Partial<Solicitacao>) => void;
  aoReceber: () => void;
};

function formatarDataDigitada(valor: string) {
  const digitos = valor.replace(/\D/g, "").slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

function dataDeEntregaValida(valor: string) {
  const grupos = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor.trim());
  if (!grupos) return false;

  const dia = Number(grupos[1]);
  const mes = Number(grupos[2]);
  const ano = Number(grupos[3]);
  const data = new Date(ano, mes - 1, dia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia &&
    data >= hoje
  );
}

export default function PainelAvaliacaoDoacao({
  solicitacao,
  aoAtualizar,
  aoReceber,
}: Props) {
  useThemeRevision();
  const aoFocarCampo = useFocoFormulario();
  const [dataEntrega, setDataEntrega] = useState("");
  const [localEntrega, setLocalEntrega] = useState("");
  const [comentario, setComentario] = useState("");
  const [email, setEmail] = useState("");
  const [mensagemEditada, setMensagemEditada] = useState("");
  const [confirmandoRecusa, setConfirmandoRecusa] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    setDataEntrega(solicitacao.dataEntrega || "");
    setLocalEntrega(solicitacao.localEntrega || "");
    setComentario(
      solicitacao.comentarioAvaliacao || solicitacao.motivoRecusa || "",
    );
    setEmail(solicitacao.emailDoador || "");
    setMensagemEditada("");
    setConfirmandoRecusa(false);
    setAviso("");

    let ativo = true;
    if (solicitacao.doadorUid) {
      getDoc(doc(db, "usuarios", solicitacao.doadorUid))
        .then((resultado) => {
          if (!ativo || !resultado.exists()) return;
          const emailCadastro = String(resultado.data()?.email || "").trim();
          if (emailCadastro) setEmail(emailCadastro);
        })
        .catch((erro) => console.log("E-mail do doador indisponível:", erro));
    }

    return () => {
      ativo = false;
    };
  }, [solicitacao.id, solicitacao.doadorUid, solicitacao.emailDoador]);

  const podeAvaliar =
    solicitacao.status === "pendente" ||
    solicitacao.status === "em_contato";

  const podeContatar =
    solicitacao.status === "confirmado" ||
    solicitacao.status === "cancelado" ||
    solicitacao.status === "recebido";

  const comentarioSalvo =
    solicitacao.comentarioAvaliacao || solicitacao.motivoRecusa || "";

  const mensagemSugerida = useMemo(() => {
    const nome = solicitacao.nomeDoador || "doador(a)";
    const item = solicitacao.item || "produtos";
    const detalhe = comentarioSalvo
      ? `\nComentário da equipe: ${comentarioSalvo}`
      : "";

    if (solicitacao.status === "cancelado") {
      return (
        `Olá, ${nome}! A Casa da Criança agradece sua oferta de ${item}. ` +
        `Infelizmente, não poderemos receber essa doação neste momento.` +
        detalhe +
        "\nAgradecemos pela compreensão!"
      );
    }

    if (solicitacao.status === "recebido") {
      return (
        `Olá, ${nome}! Confirmamos o recebimento da sua doação de ${item}. ` +
        "Muito obrigado por ajudar a Casa da Criança!" + detalhe
      );
    }

    return (
      `Olá, ${nome}! Sua doação de ${item} foi aprovada pela Casa da Criança.` +
      `\nData: ${solicitacao.dataEntrega || "A combinar"}` +
      `\nLocal: ${solicitacao.localEntrega || "A combinar"}` +
      detalhe +
      "\nAgradecemos muito sua contribuição!"
    );
  }, [
    solicitacao.nomeDoador,
    solicitacao.item,
    solicitacao.status,
    solicitacao.dataEntrega,
    solicitacao.localEntrega,
    comentarioSalvo,
  ]);

  const mensagem = mensagemEditada || mensagemSugerida;

  const aprovar = async () => {
    if (salvando) return;
    if (!dataDeEntregaValida(dataEntrega)) {
      setAviso("Informe uma data válida a partir de hoje (DD/MM/AAAA).");
      return;
    }
    if (!localEntrega.trim()) {
      setAviso("Informe o local da entrega para aprovar a doação.");
      return;
    }

    try {
      setSalvando(true);
      setAviso("");
      const alteracoes = {
        status: "confirmado" as const,
        dataEntrega: dataEntrega.trim(),
        localEntrega: localEntrega.trim(),
        comentarioAvaliacao: comentario.trim(),
      };

      await updateDoc(doc(db, "intencoes_doacao", solicitacao.id), {
        ...alteracoes,
        confirmadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp(),
      });
      aoAtualizar(alteracoes);
      setMensagemEditada("");
      setAviso(
        "Doação aprovada! Agora você pode avisar o doador por WhatsApp ou e-mail.",
      );
    } catch (erro) {
      console.error("Erro ao aprovar a doação:", erro);
      setAviso("Não foi possível aprovar. Verifique as permissões do Firebase.");
    } finally {
      setSalvando(false);
    }
  };

  const recusar = async () => {
    if (salvando) return;
    try {
      setSalvando(true);
      setAviso("");
      const textoComentario = comentario.trim();
      const alteracoes = {
        status: "cancelado" as const,
        comentarioAvaliacao: textoComentario,
        motivoRecusa: textoComentario,
      };

      await updateDoc(doc(db, "intencoes_doacao", solicitacao.id), {
        ...alteracoes,
        canceladoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp(),
      });
      aoAtualizar(alteracoes);
      setMensagemEditada("");
      setConfirmandoRecusa(false);
      setAviso("Doação recusada. Você pode enviar uma mensagem ao doador abaixo.");
    } catch (erro) {
      console.error("Erro ao recusar a doação:", erro);
      setAviso("Não foi possível recusar. Verifique as permissões do Firebase.");
    } finally {
      setSalvando(false);
    }
  };

  const enviarWhatsApp = async () => {
    const telefone = String(
      solicitacao.contatoOriginal || solicitacao.contato || "",
    ).replace(/\D/g, "");
    const numero =
      telefone.startsWith("55") && (telefone.length === 12 || telefone.length === 13)
        ? telefone
        : `55${telefone}`;

    if (!/^55\d{10,11}$/.test(numero)) {
      setAviso("Telefone inválido ou não informado. Confira os dados do doador.");
      return;
    }
    try {
      setAviso("");
      await Linking.openURL(
        `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`,
      );
    } catch {
      setAviso("Não foi possível abrir o WhatsApp neste dispositivo.");
    }
  };

  const enviarEmail = async () => {
    const destino = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) {
      setAviso("Informe um e-mail válido para abrir a mensagem.");
      return;
    }

    try {
      setAviso("");
      const assunto = encodeURIComponent("Sobre sua doação — Casa da Criança");
      await Linking.openURL(
        `mailto:${destino}?subject=${assunto}&body=${encodeURIComponent(mensagem)}`,
      );
    } catch {
      setAviso("Não foi possível abrir um aplicativo de e-mail.");
    }
  };

  return (
    <View style={styles.painel}>
      <Text style={styles.titulo}>Avaliação da doação</Text>

      {podeAvaliar ? (
        <>
          <Text style={styles.ajuda}>
            Para aprovar, informe a data e o local da entrega.
            Para recusar, basta confirmar a decisão.
          </Text>

          <Text style={styles.rotulo}>Data da entrega</Text>
          <TextInput
            onFocus={aoFocarCampo}
            style={styles.campo}
            value={dataEntrega}
            onChangeText={(valor) => setDataEntrega(formatarDataDigitada(valor))}
            placeholder="DD/MM/AAAA"
            placeholderTextColor={colors.textoSuave}
            keyboardType="numeric"
            maxLength={10}
            editable={!salvando}
          />

          <Text style={styles.rotulo}>Local da entrega</Text>
          <TextInput
            onFocus={aoFocarCampo}
            style={[styles.campo, styles.campoMultilinha]}
            value={localEntrega}
            onChangeText={setLocalEntrega}
            placeholder="Endereço ou ponto de entrega"
            placeholderTextColor={colors.textoSuave}
            multiline
            editable={!salvando}
          />

          <Text style={styles.rotulo}>Comentário (opcional)</Text>
          <TextInput
            onFocus={aoFocarCampo}
            style={[styles.campo, styles.campoMultilinha]}
            value={comentario}
            onChangeText={setComentario}
            placeholder="Informações adicionais para aprovação ou recusa"
            placeholderTextColor={colors.textoSuave}
            multiline
            editable={!salvando}
          />

          <TouchableOpacity
            onPress={aprovar}
            disabled={salvando}
            style={[styles.botao, styles.botaoAprovar, salvando && styles.desabilitado]}
          >
            <Text style={styles.textoBotao}>
              {salvando ? "Salvando..." : "Aprovar doação"}
            </Text>
          </TouchableOpacity>

          {!confirmandoRecusa ? (
            <TouchableOpacity
              onPress={() => { setConfirmandoRecusa(true); setAviso(""); }}
              disabled={salvando}
              style={[styles.botao, styles.botaoRecusar]}
            >
              <Text style={styles.textoBotao}>Recusar doação</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.confirmacaoRecusa}>
              <Text style={styles.avisoRecusa}>
                Tem certeza que deseja recusar? O comentário pode ficar em branco.
              </Text>
              <TouchableOpacity
                onPress={recusar}
                disabled={salvando}
                style={[styles.botao, styles.botaoRecusar]}
              >
                <Text style={styles.textoBotao}>
                  {salvando ? "Salvando..." : "Sim, recusar"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setConfirmandoRecusa(false)}
                disabled={salvando}
                style={[styles.botao, styles.botaoVoltar]}
              >
                <Text style={styles.textoBotaoVoltar}>Voltar</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      ) : (
        <View style={styles.resumoDecisao}>
          <Text style={styles.textoDecisao}>
            {solicitacao.status === "confirmado"
              ? "Doação aprovada"
              : solicitacao.status === "cancelado"
                ? "Doação recusada"
                : "Doação recebida"}
          </Text>
          {(solicitacao.status === "confirmado" || solicitacao.status === "recebido") && (
            <>
              {!!solicitacao.dataEntrega && (
                <Text style={styles.detalhe}>Data: {solicitacao.dataEntrega}</Text>
              )}
              {!!solicitacao.localEntrega && (
                <Text style={styles.detalhe}>Local: {solicitacao.localEntrega}</Text>
              )}
            </>
          )}
          {!!comentarioSalvo && (
            <Text style={styles.detalhe}>Comentário: {comentarioSalvo}</Text>
          )}
        </View>
      )}

      {!!aviso && <Text style={styles.mensagemAviso}>{aviso}</Text>}

      {podeContatar && (
        <View style={styles.areaMensagem}>
          <Text style={styles.tituloSecao}>Avisar o doador</Text>
          <Text style={styles.ajuda}>
            A mensagem é preparada automaticamente, mas você pode editá-la.
            O envio é confirmado no WhatsApp ou no aplicativo de e-mail.
          </Text>

          <Text style={styles.rotulo}>Mensagem</Text>
          <TextInput
            onFocus={aoFocarCampo}
            style={[styles.campo, styles.mensagemCampo]}
            multiline
            textAlignVertical="top"
            value={mensagem}
            onChangeText={setMensagemEditada}
          />

          <Text style={styles.rotulo}>E-mail do doador (se quiser usar e-mail)</Text>
          <TextInput
            onFocus={aoFocarCampo}
            style={styles.campo}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            placeholder="email@exemplo.com"
            placeholderTextColor={colors.textoSuave}
          />

          <View style={styles.acoesContato}>
            <TouchableOpacity
              onPress={enviarWhatsApp}
              style={[styles.botao, styles.botaoAprovar, styles.botaoContato]}
            >
              <Text style={styles.textoBotao}>WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={enviarEmail}
              style={[styles.botao, styles.botaoEmail, styles.botaoContato]}
            >
              <Text style={styles.textoBotao}>E-mail</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {solicitacao.status === "confirmado" && (
        <TouchableOpacity onPress={aoReceber} style={styles.botaoRecebimento}>
          <Text style={styles.textoRecebimento}>Registrar recebimento no estoque</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function criarEstilosLocais() { return StyleSheet.create({
  painel: {
    borderTopWidth: 1,
    borderTopColor: colors.borda,
    paddingTop: 18,
    paddingBottom: 16,
    marginTop: 10,
  },
  titulo: {
    color: colors.principalEscuro,
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 10,
  },
  tituloSecao: {
    color: colors.principalEscuro,
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 8,
  },
  ajuda: {
    color: colors.textoSuave,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 14,
  },
  rotulo: {
    color: colors.texto,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 6,
  },
  campo: {
    borderWidth: 1,
    borderColor: colors.bordaCampo,
    backgroundColor: colors.card,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.texto,
    fontSize: 15,
    marginBottom: 12,
  },
  campoMultilinha: { minHeight: 70, textAlignVertical: "top" },
  mensagemCampo: { minHeight: 135 },
  botao: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
  },
  desabilitado: { opacity: 0.55 },
  botaoAprovar: { backgroundColor: colors.principal },
  botaoRecusar: { backgroundColor: colors.perigo },
  botaoVoltar: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borda,
  },
  botaoEmail: { backgroundColor: colors.secundario },
  textoBotao: { color: colors.textoClaro, fontWeight: "800", fontSize: 14 },
  textoBotaoVoltar: { color: colors.texto, fontWeight: "800", fontSize: 14 },
  confirmacaoRecusa: {
    backgroundColor: colors.perigoFundo,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  avisoRecusa: { color: colors.perigo, marginBottom: 10, lineHeight: 19 },
  mensagemAviso: {
    color: colors.principalEscuro,
    backgroundColor: colors.principalMuitoClaro,
    borderRadius: 10,
    padding: 12,
    marginVertical: 8,
    fontWeight: "700",
  },
  resumoDecisao: {
    backgroundColor: colors.fundoAlternativo,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  textoDecisao: { color: colors.principalEscuro, fontWeight: "900", marginBottom: 5 },
  detalhe: { color: colors.texto, lineHeight: 21, marginTop: 3 },
  areaMensagem: { marginTop: 12 },
  acoesContato: { flexDirection: "row", gap: 10 },
  botaoContato: { flex: 1 },
  botaoRecebimento: {
    borderWidth: 1,
    borderColor: colors.principal,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    marginTop: 12,
  },
  textoRecebimento: { color: colors.principal, fontWeight: "800", textAlign: "center" },
}); }

// Os estilos são recriados ao alterar o tema, preservando as telas montadas.
let cacheEstilosLocais: ReturnType<typeof criarEstilosLocais> | null = null;
let revisaoEstilosLocais = -1;
const styles = new Proxy({} as ReturnType<typeof criarEstilosLocais>, {
  get(_obj, chave) {
    const rev = obterRevisaoTema();
    if (!cacheEstilosLocais || revisaoEstilosLocais !== rev) {
      cacheEstilosLocais = criarEstilosLocais();
      revisaoEstilosLocais = rev;
    }
    return (cacheEstilosLocais as any)[chave];
  },
});

