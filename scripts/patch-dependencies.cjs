// Adapt two upstream CommonJS callers to the patched dependency APIs.
// Remove these patches when Expo's dependency versions support those APIs.
const fs = require('node:fs')
const path = require('node:path')

function replaceOnce(file, before, after) {
  const contents = fs.readFileSync(file, 'utf8')
  if (contents.includes(after)) return
  if (!contents.includes(before)) throw new Error(`Dependency patch needs review: ${file}`)
  fs.writeFileSync(file, contents.replace(before, after))
}

replaceOnce(
  require.resolve('query-string'),
  "const decodeComponent = require('decode-uri-component');",
  "const decodeComponent = require('decode-uri-component').default;",
)
replaceOnce(
  path.join(path.dirname(require.resolve('metro/package.json')), 'src', 'Assets.js'),
  'var _imageSize = _interopRequireDefault(require("image-size"));',
  'var _imageSize = { default: require("image-size").imageSize };',
)
replaceOnce(
  path.join(path.dirname(require.resolve('metro/package.json')), 'src', 'Assets.js'),
  ': assetInfo.files[0];\n  const dimensions = isImage',
  ': _fs.default.readFileSync(assetInfo.files[0]);\n  const dimensions = isImage',
)
