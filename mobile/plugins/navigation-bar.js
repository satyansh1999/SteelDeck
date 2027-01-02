// The bar with the Back button on Android takes the color of the page below it, in light and dark.
// React Native sets it only when the app starts, so it stayed light after a change to dark.
const { withMainActivity } = require('expo/config-plugins');

const IMPORTS = `import android.content.res.Configuration
import androidx.core.view.WindowCompat
`;

const CODE = `
  override fun onResume() {
    super.onResume()
    updateNavigationBar()
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    updateNavigationBar()
  }

  private fun updateNavigationBar() {
    val dark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = !dark
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
  }
`;

const START = 'class MainActivity : ReactActivity() {\n';

module.exports = (config) => withMainActivity(config, (result) => {
  const file = result.modResults;
  if (file.contents.includes('updateNavigationBar')) return result;
  const text = file.contents.replace(/\r\n/g, '\n');
  if (!text.includes(START) || !text.includes('import android.os.Build\n')) throw new Error('navigation-bar.js: MainActivity.kt looks different, update the plugin');
  file.contents = text.replace('import android.os.Build\n', `${IMPORTS}import android.os.Build\n`).replace(START, START + CODE);
  return result;
});
