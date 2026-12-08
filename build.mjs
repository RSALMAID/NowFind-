// Monta app.js e app.css a partir de src/ e atualiza a versão no index.html.
// Uso: node build.mjs        (sem dependências; só precisa do Node)
import fs from 'fs';
import crypto from 'crypto';

const ler = (d, ext) => fs.readdirSync(d).filter(f => f.endsWith(ext) && !f.startsWith('_')).sort();
const juntar = (d, ext) => ler(d, ext).map(f => fs.readFileSync(`${d}/${f}`, 'utf8')).join('');

const cabeca = fs.readFileSync('src/js/_head.txt', 'utf8');
const cauda = fs.readFileSync('src/js/_tail.txt', 'utf8');
const js = cabeca + juntar('src/js', '.js') + cauda;
const css = juntar('src/css', '.css');

fs.writeFileSync('app.js', js);
fs.writeFileSync('app.css', css);

const v = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const versao = v(js + css);
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(/\/app\.css\?v=[A-Za-z0-9]+/, '/app.css?v=' + versao)
           .replace(/\/app\.js\?v=[A-Za-z0-9]+/, '/app.js?v=' + versao);
fs.writeFileSync('index.html', html);
console.log('ok: app.js', js.length, 'bytes, app.css', css.length, 'bytes, versão', versao);
