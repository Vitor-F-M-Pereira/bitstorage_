export type MensagemFeedback = { id: number; texto: string; tipo: "sucesso" | "erro" | "informacao" };
let proximo = 0;
const ouvintes = new Set<(mensagem: MensagemFeedback) => void>();
export function observarFeedback(ouvir: (mensagem: MensagemFeedback) => void) {
  ouvintes.add(ouvir); return () => { ouvintes.delete(ouvir); };
}
export const feedback = {
  sucesso(texto: string) { avisar({ id: ++proximo, texto, tipo: "sucesso" }); },
  erro(texto: string) { avisar({ id: ++proximo, texto, tipo: "erro" }); },
  informar(texto: string) { avisar({ id: ++proximo, texto, tipo: "informacao" }); },
};
function avisar(mensagem: MensagemFeedback) { ouvintes.forEach((ouvir) => ouvir(mensagem)); }
