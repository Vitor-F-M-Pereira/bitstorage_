# BitStorage — atualização de interface e Android (14/11/2026)

Esta entrega foi criada a partir do projeto enviado neste chat. Não é um APK.

## O que mudou

1. **Central de avisos unificada**: a tela Alertas deixou de aparecer no menu; atalhos, início, modo cozinha e assistente direcionam à Central de avisos. A rota antiga `/alertas` redireciona para `/avisos`, evitando links quebrados.
2. **Modo Cozinha** reorganizado com destaque para o botão Registrar consumo, números da despensa e cartões responsivos.
3. **Leitor de validade**: o botão de câmera agora aparece abaixo do campo de data e ocupa a largura disponível; a captura não abre recorte/edição da fotografia, que prejudicava a leitura de texto.
4. **Filtros**: situação do estoque, histórico, Central de avisos, usuários e solicitações administrativas usam lista suspensa, como a tela Itens prioritários.
5. **Teclado**: telas com campos passam a usar `ScrollFormulario`, que acompanha o campo focado ao abrir/mover o teclado; mantém o Android `softwareKeyboardLayoutMode: resize` e a proteção dos limites de tela com `SafeAreaView`.
6. **Barra inferior Android**: plugin nativo `plugins/withImmersiveNavigation.js` oculta a barra de navegação e permite revelá-la temporariamente com gesto, conforme suporte do Android. O sistema operacional pode impor comportamento diferente em algumas versões/dispositivos.
7. Rota antiga `quero-doar.tsx` (doação sem conta) retirada conforme decisões anteriores.
8. Nenhuma alteração nas regras do Firebase, na lógica de estoque/FEFO, na API Python ou nos endereços da nova hospedagem Azure.

## Como instalar

**Opção A — projeto completo:** faça backup do seu projeto e extraia `BitStorage_Projeto_Revisado_14_11.zip`. Use a pasta `bitstorage-main` resultante; ela não contém `node_modules`, `.expo` nem o projeto antigo aninhado. Dentro da pasta execute `npm ci` (necessita internet) e `npx expo start --web --clear`.

**Opção B — pacote de alterações:** extraia `BitStorage_Correcoes_14_11.zip`. Copie o conteúdo da pasta `bitstorage-main` para a pasta do aplicativo no computador, substituindo os arquivos correspondentes. **Exclua também o arquivo antigo `app/quero-doar.tsx`**, que não deve permanecer no projeto. Mantenha os demais arquivos. Não é preciso reinstalar dependências se estiverem atualizadas.

**Não substitua seu backend no Azure:** o backend Python neste projeto é mantido sem mudanças, mas já está publicado na Function App nova. Não é necessário fazer outro deploy para essas alterações de interface.

## Testar antes de gerar APK

Execute no diretório `bitstorage-main`:

```powershell
npm ci
npx tsc --noEmit
node tests/revisao_final_14_11.test.cjs
node tests/ui_responsiva.test.cjs
node tests/melhorias_usabilidade.test.cjs
npx expo start --web --clear
```

Para gerar o APK de teste:

```powershell
eas build -p android --profile preview --clear-cache
```

**Atenção:** a barra imersiva, a câmera/OCR e o ajuste do teclado precisam de teste presencial num APK instalado. Expo Web não simula APIs nativas nem teclados reais. O plugin Android é aplicado **somente no novo APK**. O Android poderá mostrar temporariamente a barra após o gesto; isso é esperado.

### Checklist de teste manual

- Logar como administrador e cozinheiro: sem falha de sessão.
- Menu: Central de avisos presente; Alertas não aparece; os atalhos ainda funcionam.
- Abrir filtros de Estoque, Histórico, Solicitações, Usuários e Avisos: escolher opções, reabrir e verificar seleção.
- Na tela Cadastro, testar data digitada e Ler validade pela câmera; permitir acesso, capturar foto, aceitar/corrigir resultado.
- No Modo Cozinha, usar Registrar consumo e atalho de avisos.
- Em várias telas, focar o último campo com o teclado aberto e conferir se ele permanece visível; testar alternância entre campos e modais.
- No Android, testar navegação com botões e gestos, inclusive depois de usar câmera, teclado e minimizar/voltar ao app.
- Chatbot, Análise IA e gestão de doadores: validar acesso à nova API Azure, sem regressões.

## Limites da validação neste ambiente

Passaram TypeScript, testes Node, 65 testes simulados Python e exportação web. A exportação do bundle JS Android/Hermes da versão final passou após limitar os processos do empacotador. Isso não equivale à compilação nativa de um APK; o build EAS e os testes físicos continuam pendentes. Não temos dispositivo Android nem acesso aos dados reais do Firebase para testes visuais e integrados. A etapa EAS continua necessária.
