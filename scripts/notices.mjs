// Keep runtime notices in sync with the exact versions npm installed.
import { readFile, writeFile } from 'node:fs/promises'
const json = async (path) => JSON.parse(await readFile(path, 'utf8'))
const lock = await json('package-lock.json')
const notices = ['SignalLab · 第三方组件与字体许可 / Third-party notices']
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev || pkg.devOptional) continue
  const name = (await json(path + '/package.json')).name
  const license = await readFile(path + '/LICENSE', 'utf8')
  notices.push('─'.repeat(60), name + ' ' + pkg.version + ' (' + pkg.license + ')', license.trim())
}
await writeFile('dist/THIRD_PARTY_NOTICES.txt', notices.join('\n\n') + '\n')
