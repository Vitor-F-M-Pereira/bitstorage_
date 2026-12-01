import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

import { StatusDoacao } from "../services/doadorService";
import { colors , useThemeRevision} from "../styles/globalStyles";
import { NomeIcone } from "./iconesCampo";

// Pares fundo/texto com contraste >= 4,5:1. Ícone + texto: a cor não é a única pista.
function criarStatusInfo(): Record<
  StatusDoacao,
  { label: string; descricao: string; fundo: string; texto: string; icone: NomeIcone }
> { return {
  pendente: {
    label: "Pendente",
    descricao: "Aguardando análise da equipe.",
    fundo: colors.alertaFundo,
    texto: colors.alerta,
    icone: "hourglass",
  },
  em_contato: {
    label: "Em contato",
    descricao: "A equipe já entrou em contato com você.",
    fundo: colors.secundarioClaro,
    texto: colors.secundarioEscuro,
    icone: "call",
  },
  confirmado: {
    label: "Confirmada",
    descricao: "Doação combinada. Falta entregar.",
    fundo: colors.roxoClaro,
    texto: colors.roxo,
    icone: "checkmark-circle",
  },
  recebido: {
    label: "Recebida",
    descricao: "Doação recebida. Obrigado!",
    fundo: colors.sucessoFundo,
    texto: colors.sucesso,
    icone: "heart",
  },
  cancelado: {
    label: "Cancelada",
    descricao: "A doação não foi realizada.",
    fundo: colors.perigoFundo,
    texto: colors.perigo,
    icone: "close-circle",
  },
}; }

export const statusInfo = new Proxy({} as ReturnType<typeof criarStatusInfo>, {
  get(_obj, chave: StatusDoacao) { return criarStatusInfo()[chave]; },
});

export default function StatusDoacaoBadge({ status }: { status: StatusDoacao }) {
  useThemeRevision();
  const info = statusInfo[status] || statusInfo.pendente;

  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: info.fundo,
        borderRadius: 999,
        paddingVertical: 4,
        paddingHorizontal: 10,
      }}
    >
      <Ionicons name={info.icone} size={13} color={info.texto} />
      <Text style={{ fontSize: 12, fontWeight: "900", color: info.texto }}>
        {info.label}
      </Text>
    </View>
  );
}
