import { Appearance, Platform } from "react-native";

const CHAVE = "bitstorage.tema.v1";
const VALORES = ["system", "light", "dark"];
let preferencia = "system";
let revisao = 0;
const ouvintes = new Set();

function valida(valor) { return VALORES.includes(valor) ? valor : "system"; }
function avisar() { revisao += 1; for (const funcao of ouvintes) funcao(); }

if (Platform.OS === "web" && typeof window !== "undefined") {
  try { preferencia = valida(window.localStorage.getItem(CHAVE)); } catch {}
}

Appearance.addChangeListener(() => { if (preferencia === "system") avisar(); });

export function observarTema(funcao) {
  ouvintes.add(funcao);
  return () => ouvintes.delete(funcao);
}
export function obterRevisaoTema() { return revisao; }
export function obterPreferenciaTema() { return preferencia; }
export function obterTemaResolvido() {
  return preferencia === "system" ? (Appearance.getColorScheme() === "dark" ? "dark" : "light") : preferencia;
}

async function arquivoTema() {
  const FS = await import("expo-file-system/legacy");
  return { FS, endereco: (FS.documentDirectory || "") + "bitstorage-tema.json" };
}

export async function iniciarPreferenciaTema() {
  if (Platform.OS === "web") return;
  try {
    const { FS, endereco } = await arquivoTema();
    if (!(await FS.getInfoAsync(endereco)).exists) return;
    const escolhido = valida(JSON.parse(await FS.readAsStringAsync(endereco)).modo);
    if (preferencia !== escolhido) { preferencia = escolhido; avisar(); }
  } catch (erro) { console.warn("Tema salvo indisponível:", erro); }
}

export function definirPreferenciaTema(modo) {
  const novo = valida(modo);
  if (preferencia !== novo) { preferencia = novo; avisar(); }
  if (Platform.OS === "web" && typeof window !== "undefined") {
    try { window.localStorage.setItem(CHAVE, novo); } catch {}
  } else {
    void arquivoTema().then(({FS,endereco}) => FS.writeAsStringAsync(endereco, JSON.stringify({modo: novo})))
      .catch((erro) => console.warn("Não foi possível salvar a preferência de tema:", erro));
  }
}
