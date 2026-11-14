import { getIdToken } from "firebase/auth";
import { auth } from "./firebaseConfig";

// Endpoint no mesmo Azure Functions do chatbot/K-Means; requer implantação e credencial
// administrativa segura NO SERVIDOR. Nenhuma chave privada deve entrar no aplicativo.
const URL = "https://bitstorage-kmeans-api-grupo-hne4ckahhqbmcdcn.brazilsouth-01.azurewebsites.net/api/gerenciar-doador";

/** Inativa/reativa doador preservando o Firestore e reiniciando emailVerified no Firebase Auth. */
export async function alterarStatusDoador(uid: string, ativo: boolean): Promise<void> {
  if (!auth.currentUser) throw new Error("Faça login como administrador.");
  const token = await getIdToken(auth.currentUser);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(URL, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ uid, ativo }), signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(String(data.erro || (res.status === 404
      ? "Publique a nova rota gerenciar-doador no Azure antes de alterar contas de doadores."
      : "Falha ao alterar conta no Firebase Authentication.")).slice(0, 220));
  } catch (erro) {
    if (erro instanceof Error && erro.name === "AbortError") throw new Error("O servidor demorou a responder. Confira o status da conta antes de tentar novamente.");
    if (erro instanceof TypeError) throw new Error("Não foi possível acessar a API do Azure. Verifique publicação e CORS.");
    throw erro;
  } finally { clearTimeout(timeout); }
}
