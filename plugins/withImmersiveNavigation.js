/**
 * Navegação Android em modo imersivo: barra de navegação oculta em repouso,
 * revelada temporariamente pelo gesto do sistema. Sem biblioteca nativa extra.
 * Executado no prebuild do EAS; não afeta Web/iOS.
 */
const { withMainActivity } = require('@expo/config-plugins');

module.exports = function withImmersiveNavigation(config) {
  return withMainActivity(config, (mod) => {
    const { language, contents } = mod.modResults;
    if (language !== 'kt') {
      throw new Error('A configuração de navegação imersiva requer MainActivity.kt.');
    }
    if (contents.includes('aplicarNavegacaoImersivaBitStorage')) return mod;
    const anchor = 'super.onCreate(null)';
    if (!contents.includes(anchor)) {
      throw new Error('MainActivity.kt sem o ponto de inicialização esperado; não foi possível ativar navegação imersiva com segurança.');
    }
    let result = contents.replace(anchor, `${anchor}\n    aplicarNavegacaoImersivaBitStorage()`);
    const insertAt = result.lastIndexOf('\n}');
    if (insertAt < 0) throw new Error('MainActivity.kt está em formato inesperado.');
    const methods = `
  private fun aplicarNavegacaoImersivaBitStorage() {
    // AndroidX lida com versões novas e antigas do Android.
    val controller = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(androidx.core.view.WindowInsetsCompat.Type.navigationBars())
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) aplicarNavegacaoImersivaBitStorage()
  }
`;
    result = result.slice(0, insertAt) + methods + result.slice(insertAt);
    mod.modResults.contents = result;
    return mod;
  });
};
