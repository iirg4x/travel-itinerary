'use strict';

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const worker = path.join(root, 'service-worker.js');
const generatedPattern = /\/\* BEGIN GENERATED SHELL INTEGRITY \*\/[\s\S]*?\/\* END GENERATED SHELL INTEGRITY \*\//;
const hash = value => createHash('sha256').update(value).digest('hex');

function regularFile(relative) {
  const file = path.join(root, relative);
  if (!fs.lstatSync(file).isFile() || !fs.realpathSync(file).startsWith(root + path.sep)) {
    throw new Error('Not a regular in-repository release file: ' + relative);
  }
  return file;
}
function startupModules(write) {
  const file=regularFile('index.html'),html=fs.readFileSync(file,'utf8');
  const block=/<!-- BEGIN STARTUP MODULES -->[\s\S]*?<!-- END STARTUP MODULES -->/;
  if(!block.test(html))throw Error('Missing startup module markers.');
  // Keep the static module graph discoverable in the initial HTML response.
  // Optional dynamic imports and the Firebase CDN never enter this list.
  const files=new Set(['boot.js']);
  for(const name of files){
    const code=fs.readFileSync(regularFile('assets/'+name),'utf8');
    for(const [,dep] of code.matchAll(/^import .+? from '\.\/([\w.-]+\.js)';$/gm))files.add(dep);
  }
  const hints=[...files].map(name=>'<link rel="modulepreload" href="assets/'+name+'">');
  const updated=html.replace(block,['<!-- BEGIN STARTUP MODULES -->',...hints,'<!-- END STARTUP MODULES -->'].join('\n'));
  if(updated===html)return;
  if(!write)throw Error('Startup module hints are stale. Run node scripts/release.cjs --write.');
  fs.writeFileSync(file,updated);
}
function details(source) {
  const list = /^const SHELL_ASSETS = \[([\s\S]*?)\];/m.exec(source);
  if (!list) throw new Error('Missing SHELL_ASSETS in service-worker.js');
  const literals = list[1].match(/'[^']*'/g) || [];
  if (list[1].replace(/'[^']*'|[\s,]/g, '')) throw new Error('Unexpected shell asset list format');
  const assets = literals.map(literal => literal.slice(1, -1));
  if (new Set(assets).size !== assets.length || !assets.includes('./') || !assets.includes('./index.html') ||
      !assets.includes('./manifest.json')) throw new Error('Missing or duplicate required shell paths');
  const files = new Map();
  for (const asset of assets) {
    if (!/^\.\/(?:index\.html|manifest\.json|AI_JSON_GUIDE\.md|(?:assets|icons)\/(?:[\w.-]+\/)*[\w.-]+)?$/.test(asset) ||
        asset.split('/').slice(1).some(segment => segment === '..' || segment === '.')) {
      throw new Error('Invalid shell asset path: ' + asset);
    }
    const file = asset === './' ? 'index.html' : asset.slice(2);
    files.set(asset, { file, hash: hash(fs.readFileSync(regularFile(file))) });
  }
  const html = fs.readFileSync(regularFile('index.html'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(regularFile('manifest.json'), 'utf8'));
  const localRefs = [
    ...Array.from(html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']((?:\.\/)?(?:assets\/|icons\/|manifest\.json)[^"']*)["']/gi), match => match[1]),
    ...manifest.icons.map(icon => icon.src)
  ];
  for (const ref of localRefs) {
    if (!files.has(ref.startsWith('./') ? ref : './' + ref)) throw new Error('Entrypoint asset missing from SHELL_ASSETS: ' + ref);
  }
  const integrity = Object.fromEntries([...files].map(([asset, file]) => [asset, file.hash]));
  const workerTemplate = source.replace(generatedPattern, '/* GENERATED BLOCK */');
  const releaseId = hash(JSON.stringify([workerTemplate, integrity])).slice(0, 24);
  const block = [
    '/* BEGIN GENERATED SHELL INTEGRITY */',
    'const SHELL_CACHE = \'swiss-shell-v159-' + releaseId + '\';',
    'const SHELL_INTEGRITY = Object.freeze(' + JSON.stringify(integrity, null, 2) + ');',
    '/* END GENERATED SHELL INTEGRITY */'
  ].join('\n');
  if (!generatedPattern.test(source)) throw new Error('Missing generated integrity markers');
  return { files, expected: source.replace(generatedPattern, block) };
}
function main([command, directory]) {
  startupModules(command==='--write');
  const source = fs.readFileSync(worker, 'utf8');
  const { files, expected } = details(source);
  if (command === '--write') {
    if (expected !== source) fs.writeFileSync(worker, expected);
    console.log('Updated service-worker.js release manifest (' + files.size + ' URLs)');
    return;
  }
  if (command !== '--check' && command !== '--build') throw new Error('Use --write, --check, or --build <new-output-directory>');
  if (expected !== source) throw new Error('Worker integrity manifest is stale. Run node scripts/release.cjs --write, and commit service-worker.js.');
  if (command === '--check') {
    console.log('Worker integrity manifest matches all ' + files.size + ' shell URLs.');
    return;
  }
  if (!directory) throw new Error('--build requires a new output directory');
  const output = path.resolve(directory);
  const artifact = new Set([...files.values()].map(file => file.file));
  artifact.add('service-worker.js');
  artifact.add('.nojekyll');
  artifact.add('_headers');
  fs.mkdirSync(output);
  for (const relative of artifact) {
    const target = path.join(output, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(regularFile(relative), target);
  }
  console.log('Built release artifact with ' + artifact.size + ' files in ' + output);
}
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
