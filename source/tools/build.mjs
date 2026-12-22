// Builds dist/index.html: one self-contained file that runs from file:// (double-click).
import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', logLevel: 'warning', loader: { '.glb': 'binary' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/ui/style.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#07080a">
<title>MAHANAGAR</title><style>${css}</style></head>
<body><div id="game"></div><noscript>MAHANAGAR needs JavaScript enabled.</noscript><script>${js}</script></body></html>`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html.tmp', html); fs.renameSync('dist/index.html.tmp', 'dist/index.html');
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
