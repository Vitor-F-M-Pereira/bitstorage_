/** Compatibilidade com atalhos de versões anteriores. A única tela de avisos é /avisos. */
import { Redirect } from "expo-router";
export default function AlertasLegados() {
  return <Redirect href="/avisos" />;
}
