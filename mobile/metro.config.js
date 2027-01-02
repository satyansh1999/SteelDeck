const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// react-native-gifted-charts 1.4.83 names its source as "src/index", without the extension. `expo start`
// finds it, but a release build takes `dist`, which needs the package "tslib" without declaring it, and
// stops. With this both builds use the same source. Check after an update whether it can go.
const charts = path.join(__dirname, 'node_modules', 'react-native-gifted-charts', 'src', 'index.tsx');
config.resolver.resolveRequest = (context, name, platform) => (name === 'react-native-gifted-charts'
  ? { type: 'sourceFile', filePath: charts }
  : context.resolveRequest(context, name, platform));

module.exports = config;
