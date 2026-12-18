#!/usr/bin/env node
// Construit une version de test en UN SEUL fichier HTML, ouvrable par double-clic (file://), sans serveur ni Python.
// Usage : node tools/build-standalone.mjs [fichier-de-sortie.html]
//
// Le fichier contient tout : code (modules regroupés sans dépendance), styles, polices (base64) et banque de questions.
// Limites assumées : pas de service worker ni d'installation PWA (impossibles en file://) ; sauvegarde locale selon le
// navigateur (Chrome et Edge : oui). Outil facultatif : le jeu publié n'en a pas besoin.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const VERSION = /VERSION = '([^']+)'/.exec(read('js/config.js'))[1];
const out = process.argv[2] ?? path.join(ROOT, `quiz-party-v${VERSION}-autonome.html`);

// ---------- 1. Regroupement des modules ES ----------
const IMPORT_RE = /^import\s+(.+?)\s+from\s+['"](.+?)['"];?\s*$/gm;
const modules = new Map(); // chemin relatif → code transformé

function rel(fromFile, spec) { return path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec)); }

function load(file) {
  if (modules.has(file)) return;
  modules.set(file, null);
  let src = read(file);
  const imports = [];
  src = src.replace(IMPORT_RE, (_, what, spec) => {
    const target = rel(file, spec);
    imports.push(target);
    what = what.trim();
    if (what.startsWith('{')) {
      const names = what.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean).map(s => s.replace(/\s+as\s+/, ': '));
      return `const { ${names.join(', ')} } = __req(${JSON.stringify(target)});`;
    }
    return `const ${what} = __req(${JSON.stringify(target)}).default;`;
  });
  const exported = [], hoisted = [];
  src = src.replace(/^export default /m, '__exports.default = ');
  // Les fonctions exportées sont déclarées en tête du module (hissage) : en cas d'imports circulaires
  // (setup.js ↔ categories.js), elles sont disponibles avant l'exécution des imports, comme en ES modules.
  src = src.replace(/^export (async function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => { (kind.endsWith('function') ? hoisted : exported).push(name); return `${kind} ${name}`; });
  src = src.replace(/^export \{([^}]+)\};?\s*$/gm, (_, list) => list.split(',').map(s => s.trim()).filter(Boolean).map(n => `__exports.${n} = ${n};`).join(' '));
  if (/^\s*(import|export)\s/m.test(src)) throw new Error(`Syntaxe d'import/export non prise en charge dans ${file}`);
  src = hoisted.map(n => `__exports.${n} = ${n};`).join(' ') + '\n' + src + '\n' + exported.map(n => `__exports.${n} = ${n};`).join('\n');
  modules.set(file, src);
  imports.forEach(load);
}
load('js/main.js');

let bundle = 'const __defs = {}, __cache = {};\nfunction __req(p) { if (!__cache[p]) { __cache[p] = {}; __defs[p](__cache[p]); } return __cache[p]; }\n';
for (const [file, code] of modules) bundle += `__defs[${JSON.stringify(file)}] = function (__exports) {\n${code}\n};\n`;
bundle += '__req("js/main.js");\n';

// ---------- 2. Banque de questions ----------
const idx = JSON.parse(read('data/questions/index.json'));
const bank = {};
for (const p of idx.paquets) bank[p.fichier] = JSON.parse(read(path.posix.join('data/questions', p.fichier)));
// Catégories fines et échantillon de validation (v1.0.0-rc.1), s'ils sont fournis par la base.
const optional = (f) => { try { return JSON.parse(read(path.posix.join('data/questions', f))); } catch { return null; } };
const categories = optional('categories.json'), sample = optional('echantillon-validation.json');
const nQuestions = Object.values(bank).reduce((a, d) => a + (d.questions?.length ?? 0), 0);

// ---------- 3. Styles et polices ----------
let css = ['css/tokens.css', 'css/base.css', 'css/components.css', 'css/screens.css', 'css/print.css'].map(read).join('\n');
css = css.replace(/url\('\.\.\/assets\/fonts\/([^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'assets/fonts', f)).toString('base64')})`);
const icon = `data:image/svg+xml;base64,${fs.readFileSync(path.join(ROOT, 'assets/icons/icon.svg')).toString('base64')}`;

// ---------- 4. Assemblage ----------
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
let html = read('index.html');
html = html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '').replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '');
html = html.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icon}">`);
html = html.replace(/(\s*<link rel="stylesheet"[^>]*>)+/, `\n  <style>\n${css}\n  </style>`);
html = html.replace('<title>Quiz Party</title>', `<title>Quiz Party v${VERSION} · test</title>`);
html = html.replace(/<script type="module" src="\.\/js\/main\.js"><\/script>/, () =>
  `<script>\nwindow.__QP_STANDALONE__ = true;\nwindow.__QP_BANK__ = ${safe(JSON.stringify(bank))};\nwindow.__QP_CATEGORIES__ = ${safe(JSON.stringify(categories))};\nwindow.__QP_SAMPLE__ = ${safe(JSON.stringify(sample))};\n</script>\n  <script>\n${safe(bundle)}\n  </script>`);
fs.writeFileSync(out, html);
console.log(`${path.relative(process.cwd(), out)} : ${(fs.statSync(out).size / 1024).toFixed(0)} Ko · ${modules.size} modules · ${nQuestions} questions`);
