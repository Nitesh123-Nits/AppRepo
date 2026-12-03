// Ad-hoc sign the macOS app so it runs on Apple Silicon without a paid Developer ID.
const { execSync } = require('node:child_process');
const path = require('node:path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'darwin') return;
  const appPath = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  execSync(`codesign --force --deep --sign - "${appPath}"`, { stdio: 'inherit' });
};
