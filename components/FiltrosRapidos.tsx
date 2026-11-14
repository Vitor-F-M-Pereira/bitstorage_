import React from "react";
import { View } from "react-native";
import CampoSelecao from "./CampoSelecao";
import { colors } from "../styles/globalStyles";

export type OpcaoFiltro = { label: string; value: string };
/** Um único padrão compacto de filtros no navegador e no Android. */
export default function FiltrosRapidos({ label = "Filtrar lista", value, options, onChange }: {
  label?: string; value: string; options: OpcaoFiltro[]; onChange: (valor: string) => void;
}) {
  return (
    <View style={{ backgroundColor: colors.card, borderColor: colors.borda, borderWidth: 1,
      paddingHorizontal: 14, paddingTop: 12, paddingBottom: 2, borderRadius: 18, marginVertical: 12 }}>
      <CampoSelecao label={label} value={value} options={options} onChange={onChange} />
    </View>
  );
}
