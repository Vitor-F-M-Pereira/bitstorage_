# Relatório de limpeza — BitStorage (01/11/2026)

## Resultado e diagnóstico

Auditoria realizada sobre o ZIP **Bitstorage_1_11_chat_certo.zip** fornecido pelo usuário, mantendo o projeto original intacto.

- Arquivo original: **139.95 MiB** (ZIP), **428.10 MiB** (conteúdo descompactado).
- `node_modules/`: **421.26 MiB**, incluídos desnecessariamente no ZIP original. São dependências que o `npm ci` recria.
- `.git/`: **1.41 MiB** (histórico e metadados locais). Não foi incluído no novo ZIP.
- `.expo/`: **0.001 MiB** (arquivos temporários). Não incluído.
- Imagens `assets/`: de **4.41 MiB** para **3.14 MiB** com otimização PNG **sem nenhuma alteração de pixels**.

**Observação:** o objetivo desta limpeza é reduzir o tamanho e a desorganização do *ZIP de código-fonte*. A pasta `node_modules/` é reconstruída ao executar `npm ci`; portanto, o tamanho da pasta local instalada continuará consideravelmente maior que o ZIP. O tamanho do **APK/AAB** não pode ser deduzido a partir do tamanho do projeto: é necessário medir uma compilação EAS real.

## Arquivos removidos e justificativa

| Arquivo | Motivo |
| --- | --- |
| `styles/estoqueStyles.js` | Módulo antigo, sem referências. Os estilos atuais usam `styles/globalStyles.js`. |
| `services/auditoriaEstoque.ts` | Implementação antiga de ajuste de quantidade, sem referências nas telas ou serviços de produção. A correção atual usa `services/movimentacaoLotes.ts`. |
| `tests/auditoria.test.cjs` | Testava apenas a implementação antiga removida. Os testes atuais de transações permanecem em `tests/transacoesLotes.test.cjs`. |
| `teste-api.json` | Exemplo manual antigo, sem referência no aplicativo, testes automatizados ou API. |

O script `npm run test:logica` foi atualizado para deixar de chamar o teste legado. `package-lock.json`, versões das bibliotecas e `eas.json` foram preservados. Nenhuma lógica de login, estoque por lotes, doações, chatbot ou K-Means foi removida.

## Arquivos mantidos deliberadamente

- Todas as **24 rotas e arquivos de layout** em `app/`, inclusive telas que não aparecem como importações diretas: o Expo Router usa convenções de nome de arquivo.
- `components/`, `services/`, `styles/globalStyles.js`, `config/` e os demais módulos ligados à interface por importações (estática ou dinâmica).
- `expo-dev-client`, `expo-status-bar`, `react-native-worklets` e demais pacotes do `package.json`: podem ser utilizados por SDK/plugins/dependências indiretas e não foram removidos sem teste nativo.
- Imagens dos ícones Android e favicon: mesmo existindo três cópias idênticas no ZIP de origem, foram **mantidas** para não alterar futuras configurações do app; os arquivos PNG foram comprimidos sem perda.
- Todos os testes atuais de busca, lotes, movimentações, conversa e backend Python, além de `firestore.rules` (sem publicar regras).

## Verificações realizadas nesta cópia

- Auditoria automática de importações dos módulos TS/TSX/JS: **sem imports relativos não resolvidos**; sem componentes de produção órfãos após a limpeza. Arquivos de ferramentas (como ESLint) são exceção intencional.
- TypeScript: `tsc --noEmit` concluído **sem erros**, após corrigir um aviso anterior de propriedade `fonte` declarada duas vezes em `services/assistenteConversacional.ts` (sem mudar o comportamento).
- `npm run test:logica`: **31 testes** aprovados (15 de busca/planejamento, 8 de lotes e 8 de transações).
- `node tests/teste_conversas.cjs`: **24 testes** aprovados.
- `python -m unittest discover -s tests -p 'test*.py' -q`: **29 testes** de backend simulados aprovados.
- `expo export --platform web`: empacotamento concluído sem erros.
- `expo export --platform android`: bundle Hermes Android concluído sem erros (bundle JS compactado de aproximadamente 6 MB; **não é um APK**).
- PNGs: comparação de pixels antes/depois da compressão sem diferença.

**Não foi executado:** instalação de APK em celular, teste visual real do chat, login real no Firebase, requisições reais ao Azure/Gemini e testes integrados de operações no Firestore. Estes continuam necessários antes de substituir a versão de produção.

## Próximas otimizações possíveis (sem aplicar mudanças arriscadas agora)

1. Medir o tamanho de um **APK preview** e de um **AAB release** para identificar bibliotecas e arquiteturas nativas que mais pesam. Não compare `node_modules/` diretamente com APK.
2. Avaliar exclusão de `expo-dev-client` **somente** se nenhum perfil de desenvolvimento o utilizar; requer revisão de `eas.json` e rebuild nativo.
3. Revisar importações de `@expo/vector-icons`: o export web incluiu fontes de várias famílias, embora o código importe sobretudo Ionicons. Uma estratégia de imports diretos pode reduzir fontes, mas deve ser testada em web e Android antes de substituir em todas as telas.
4. Revisar dimensões e uso real dos ícones PNG em uma futura mudança de visual/configuração `app.json` (esta etapa manteve todos os assets para segurança).
5. Para otimizar desempenho, observar leituras Firestore e assinaturas simultâneas por tela, e analisar perfil de carregamento com ferramentas adequadas. Não alterar consultas sem testes com dados reais.
6. Usar ZIP de código sem `.git`, `.expo`, `node_modules` e resultados de build; manter o repositório Git em separado.

## Como usar esta versão

1. Extraia `bitstorage-main/` em uma **nova pasta** e não sobrescreva a original antes de testar.
2. No terminal dessa pasta: `npm ci`.
3. Para validar: `npm run test:logica` e `npx expo start --web --clear`.
4. Para APK preview: `eas build -p android --profile preview --clear-cache`.

A versão atual mantém a mesma configuração Firebase e Azure. Os dados online **não foram alterados** durante esta limpeza.
