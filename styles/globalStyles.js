import { StyleSheet, Platform } from "react-native";
import { useSyncExternalStore } from "react";
import { obterTemaResolvido, observarTema, obterRevisaoTema } from "./themeRuntime";

// Paleta BitStorage — cores vivas com contraste WCAG 2.1 AA verificado:
// texto normal >= 4.5:1, componentes de interface (bordas de campos) >= 3:1.
export const coresClaras = {
  fundo: "#F3FBF6",
  fundoAlternativo: "#E4F3EA",
  menta: "#E4F3EA",
  card: "#FFFFFF",
  cardSuave: "#F8FDFA",

  principal: "#0B6B47",
  primaria: "#0B6B47",
  principalEscuro: "#0A4A33",
  principalClaro: "#D1FAE5",
  principalMuitoClaro: "#ECFDF5",

  // Faixa de destaque (topo do Início): texto branco 8.5:1, texto suave 6.9:1.
  heroFundo: "#14573A",
  heroSuave: "#CFEFDC",

  secundario: "#0369A1",
  secundarioEscuro: "#075985",
  secundarioClaro: "#E0F2FE",

  destaque: "#C2410C",
  destaqueClaro: "#FFEDD5",

  roxo: "#6D28D9",
  roxoClaro: "#EDE9FE",

  texto: "#0F2A1F",
  textoMedio: "#1F4034",
  textoSuave: "#486157",
  textoClaro: "#FFFFFF",

  borda: "#CFE8D8",
  bordaForte: "#9AD1B2",
  bordaCampo: "#6B8F7D",
  foco: "#0369A1",

  sucesso: "#15803D",
  sucessoFundo: "#DCFCE7",

  alerta: "#92400E",
  alertaFundo: "#FEF3C7",

  perigo: "#B91C1C",
  perigoFundo: "#FEE2E2",

  informacao: "#0369A1",
  informacaoFundo: "#E0F2FE",

  cinza: "#E8F1EC",
  cinzaEscuro: "#586B62",
  sombra: "#0A4A33",
};

// Mesmo conjunto de nomes semânticos: cada tela usa a paleta adequada.
export const coresEscuras = {
  fundo: "#0D1814", fundoAlternativo: "#13251D", menta: "#182E24",
  card: "#192921", cardSuave: "#21362B",
  principal: "#0C7750", primaria: "#0C7750",
  principalEscuro: "#ADECCB", principalClaro: "#234B39", principalMuitoClaro: "#1B3B2D",
  heroFundo: "#104832", heroSuave: "#CEEDD9",
  secundario: "#14688D", secundarioEscuro: "#A2DCFA", secundarioClaro: "#17394B",
  destaque: "#F5A16B", destaqueClaro: "#432C22",
  roxo: "#C4A4FA", roxoClaro: "#352649",
  texto: "#F0F8F2", textoMedio: "#D3E6D9", textoSuave: "#ABC4B5", textoClaro: "#FFFFFF",
  borda: "#355344", bordaForte: "#507864", bordaCampo: "#789E89", foco: "#84D9F5",
  sucesso: "#8DE2AA", sucessoFundo: "#1D432E",
  alerta: "#FFD28A", alertaFundo: "#42341D",
  perigo: "#FFA5A5", perigoFundo: "#48282A",
  informacao: "#9ADCFB", informacaoFundo: "#1A3B4B",
  cinza: "#253A2F", cinzaEscuro: "#ADC5B5", sombra: "#000000",
};

export const colors = new Proxy(coresClaras, {
  get(_obj, key) {
    return (obterTemaResolvido() === "dark" ? coresEscuras : coresClaras)[key];
  },
});

// Os hooks em cada tela fazem a atualização sem desmontar navegação ou formulários.
export function useThemeRevision() {
  return useSyncExternalStore(observarTema, obterRevisaoTema, () => 0);
}

export const metrics = {
  screenPadding: 20,
  radiusSm: 12,
  radiusMd: 16,
  radiusLg: 22,
  touch: 48,
};

function criarSombras() { return {
  card: {
    shadowColor: colors.sombra,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 3,
  },
  soft: {
    shadowColor: colors.sombra,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
}; }

export const shadows = new Proxy(/** @type {ReturnType<typeof criarSombras>} */ ({}), {
  get(_obj, key) { return criarSombras()[key]; },
});

function criarEstilos() { return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.fundo,
    padding: metrics.screenPadding,
    ...(Platform.OS === "web" ? { width: "100%", maxWidth: 1300, alignSelf: "center" } : {}),
  },

  pageHeader: {
    backgroundColor: colors.principalMuitoClaro,
    borderRadius: metrics.radiusLg,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.bordaForte,
  },

  titulo: {
    fontSize: 30,
    fontWeight: "900",
    color: colors.principalEscuro,
    marginBottom: 6,
    letterSpacing: -0.4,
  },

  subtituloPrincipal: {
    fontSize: 16,
    color: colors.textoSuave,
    marginBottom: 22,
    lineHeight: 23,
  },

  subtitulo: {
    fontSize: 19,
    fontWeight: "900",
    color: colors.principalEscuro,
    marginTop: 18,
    marginBottom: 10,
  },

  texto: {
    fontSize: 15,
    color: colors.texto,
    lineHeight: 22,
  },

  textoSuave: {
    fontSize: 15,
    color: colors.textoSuave,
    lineHeight: 22,
  },

  label: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.texto,
    marginTop: 12,
    marginBottom: 8,
  },

  formulario: {
    backgroundColor: colors.card,
    borderRadius: metrics.radiusLg,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.borda,
    ...shadows.card,
  },

  resumo: {
    backgroundColor: colors.principalClaro,
    borderRadius: metrics.radiusLg,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.bordaForte,
  },

  input: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.bordaCampo,
    borderRadius: metrics.radiusMd,
    paddingVertical: 14,
    paddingHorizontal: 14,
    minHeight: 52,
    fontSize: 16,
    color: colors.texto,
    marginBottom: 12,
  },

  inputFocado: {
    borderColor: colors.foco,
    borderWidth: 2,
    backgroundColor: colors.cardSuave,
  },

  grupoOpcoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },

  opcoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },

  opcao: {
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.bordaCampo,
    minHeight: metrics.touch,
    justifyContent: "center",
  },

  opcaoSelecionada: {
    backgroundColor: colors.principal,
    borderColor: colors.principalEscuro,
  },

  textoOpcao: {
    fontSize: 14,
    color: colors.texto,
    fontWeight: "700",
  },

  textoOpcaoSelecionada: {
    color: colors.textoClaro,
    fontWeight: "900",
  },

  botaoSalvar: {
    backgroundColor: colors.principal,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: metrics.radiusMd,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    marginTop: 12,
    ...shadows.soft,
  },

  botaoSecundario: {
    backgroundColor: colors.secundarioClaro,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: metrics.radiusMd,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.secundario,
  },

  textoBotao: {
    color: colors.textoClaro,
    fontSize: 16,
    fontWeight: "900",
  },

  botaoCancelar: {
    backgroundColor: colors.secundarioClaro,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: metrics.radiusMd,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.secundario,
  },

  textoCancelar: {
    color: colors.secundarioEscuro,
    fontSize: 16,
    fontWeight: "900",
  },

  card: {
    backgroundColor: colors.card,
    borderRadius: metrics.radiusLg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borda,
    ...shadows.card,
  },

  cardCompacto: {
    backgroundColor: colors.card,
    borderRadius: metrics.radiusMd,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.borda,
    ...shadows.soft,
  },

  cardNormal: {
    borderLeftWidth: 6,
    borderLeftColor: colors.sucesso,
  },

  cardProximo: {
    backgroundColor: colors.alertaFundo,
    borderLeftWidth: 6,
    borderLeftColor: colors.alerta,
  },

  cardVencido: {
    backgroundColor: colors.perigoFundo,
    borderLeftWidth: 6,
    borderLeftColor: colors.perigo,
  },

  nome: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.texto,
    marginBottom: 8,
    letterSpacing: -0.2,
  },

  status: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignSelf: "flex-start",
    fontWeight: "900",
    overflow: "hidden",
  },

  statusNormal: {
    backgroundColor: colors.sucessoFundo,
    color: colors.sucesso,
  },

  statusProximo: {
    backgroundColor: colors.alertaFundo,
    color: colors.alerta,
  },

  statusVencido: {
    backgroundColor: colors.perigoFundo,
    color: colors.perigo,
  },

  areaBotoes: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },

  botaoEditar: {
    flex: 1,
    backgroundColor: colors.secundario,
    padding: 13,
    borderRadius: metrics.radiusMd,
    alignItems: "center",
    justifyContent: "center",
    minHeight: metrics.touch,
  },

  botaoExcluir: {
    flex: 1,
    backgroundColor: colors.perigo,
    padding: 13,
    borderRadius: metrics.radiusMd,
    alignItems: "center",
    justifyContent: "center",
    minHeight: metrics.touch,
  },

  textoBotaoCard: {
    color: colors.textoClaro,
    fontWeight: "900",
    fontSize: 15,
  },

  listaVazia: {
    textAlign: "center",
    color: colors.textoSuave,
    marginTop: 18,
    marginBottom: 18,
    fontSize: 15,
    lineHeight: 22,
  },
}); }

let estilosCache = null;
let revisaoCache = -1;
function estilosAtuais() {
  const revisao = obterRevisaoTema();
  if (!estilosCache || revisaoCache !== revisao) {
    estilosCache = criarEstilos();
    revisaoCache = revisao;
  }
  return estilosCache;
}
export const styles = new Proxy(/** @type {ReturnType<typeof criarEstilos>} */ ({}), {
  get(_obj, key) { return estilosAtuais()[key]; },
});
