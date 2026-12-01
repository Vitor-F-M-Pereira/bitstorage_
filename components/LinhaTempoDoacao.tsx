import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";
import { Doacao, StatusDoacao } from "../services/doadorService";
import { colors , useThemeRevision} from "../styles/globalStyles";

const etapas: { id: StatusDoacao; texto: string }[] = [
  { id: "pendente", texto: "Solicitação enviada" },
  { id: "em_contato", texto: "Em análise pela equipe" },
  { id: "confirmado", texto: "Entrega aprovada" },
  { id: "recebido", texto: "Doação recebida" },
];
export default function LinhaTempoDoacao({ doacao }: { doacao: Doacao }) {
  useThemeRevision();
  const recusada = doacao.status === "cancelado";
  const indice = etapas.findIndex((e) => e.id === doacao.status);
  return (
    <View style={{ paddingTop: 12, marginTop: 10, borderTopWidth: 1, borderTopColor: colors.borda }}>
      <Text style={{ color: colors.texto, fontWeight: "900", marginBottom: 10 }}>Andamento da doação</Text>
      {etapas.map((etapa, i) => {
        const completa = i === 0 || (!recusada && i <= indice);
        return (
          <View key={etapa.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 11 }}>
            <Ionicons name={completa ? "checkmark-circle" : "ellipse-outline"} color={completa ? colors.sucesso : colors.textoSuave} size={20} />
            <Text style={{ color: completa ? colors.texto : colors.textoSuave, fontWeight: completa ? "800" : "400" }}>{etapa.texto}</Text>
          </View>
        );
      })}
      {recusada && <Text style={{ color: colors.perigo, fontWeight: "800", marginBottom: 8 }}>Solicitação recusada pela equipe.</Text>}
      {(doacao.status === "confirmado" || doacao.status === "recebido") && (
        <View style={{ backgroundColor: colors.fundo, padding: 12, borderRadius: 12, gap: 5 }}>
          {!!doacao.dataEntrega && <Text style={{ color: colors.texto }}>Data combinada: {doacao.dataEntrega}</Text>}
          {!!doacao.localEntrega && <Text style={{ color: colors.texto }}>Local de entrega: {doacao.localEntrega}</Text>}
        </View>
      )}
      {!!doacao.comentarioAvaliacao && <Text style={{ color: colors.textoMedio, marginTop: 8 }}>Comentário da equipe: {doacao.comentarioAvaliacao}</Text>}
      <Text style={{ fontSize: 12, color: colors.textoSuave, marginTop: 8 }}>O status é atualizado quando a equipe registra cada etapa no sistema.</Text>
    </View>
  );
}
