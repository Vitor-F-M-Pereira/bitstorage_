# BitStorage — Casa da Criança

Aplicativo de controle de despensa criado em React Native, Expo Router e Firebase. Inclui login por perfis (administrador, cozinheiro e doador), estoque por lotes e FEFO, validade e descarte, doações, histórico e correções, planejamento semanal e assistente da cozinha. A API Python (`bitstorage-kmeans-api-grupo/`) implementa a análise K-Means e a rota do chatbot via Gemini/Azure.

## Instalação (Windows ou macOS)

1. Instale uma versão Node.js LTS compatível com **Expo SDK 54** e abra a pasta `bitstorage-main` no VS Code.
2. No terminal da pasta, rode `npm ci` para instalar as versões do `package-lock.json`.
3. Rode `npx expo start --web --clear` para testar no navegador ou `npx expo start --clear` para testar em dispositivo.
4. Para o APK de testes, use `eas build -p android --profile preview --clear-cache` com o EAS configurado.

Não rode `npm install expo@latest` ou `expo-router@latest` neste projeto sem planejar uma atualização de SDK.

## Testes

- `npm run test:logica` — testes de busca, planejamento, lotes e movimentações, sem acesso ao Firebase.
- `node tests/teste_conversas.cjs` — testes adicionais de interpretação do assistente (se aplicáveis ao código atual).
- `python -m unittest discover -s tests -p 'test*.py'` — testes simulados da API Python (requer bibliotecas Python correspondentes).

A execução de testes simulados não comprova a conexão real com Firebase, Azure ou Gemini. Antes de publicar APK, valide login e permissões por perfil e movimentações com dados fictícios.

## Estrutura

- `app/` — telas e rotas Expo Router; **não remova arquivos só porque não são importados**: rotas podem ser acessadas por caminho.
- `components/` — componentes de interface.
- `services/` — Firebase, estoque, auditoria de movimentações e assistente.
- `styles/` e `assets/` — estilos e imagens do app.
- `bitstorage-kmeans-api-grupo/` — Azure Functions Python, clusterização e chatbot.
- `tests/` — testes locais; `firestore.rules` — regras de acesso que precisam ser revisadas antes de qualquer publicação.

## Tamanho do projeto

A pasta `node_modules/` não acompanha a distribuição em ZIP, porque pode ser reconstruída com `npm ci`. A pasta `.git/` e o cache `.expo/` também ficam fora do pacote, sem afetar o código. **A pasta `node_modules` voltará a ocupar espaço no computador após instalar as dependências; isso é normal.** A instalação em Android precisa ser medida separadamente com um APK/AAB de produção.

Veja `RELATORIO_LIMPEZA.md` para auditoria e critérios da limpeza.
