import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const siteFiles = [
  'index.html',
  'styles.css',
  'motion.js',
  'app.js',
  'catalogue.js',
  'assets/catalogue',
  'assets/fonts',
  'assets/motion',
  'assets/topas-hero',
  'assets/hero-confectionery.webp',
  'assets/hero-confectionery-small.webp',
  'assets/meridian-logo.svg',
  'assets/Meridian_Russian_Catalogue_Without_Prices.pdf',
];

// Chrome blocks URL-backed fonts and CSS masks when index.html is opened from disk.
const inlineStylesheetAssets = [
  ['assets/fonts/poppins-400.woff2', 'font/woff2'],
  ['assets/fonts/poppins-700.woff2', 'font/woff2'],
  ['assets/fonts/poppins-900.woff2', 'font/woff2'],
  ['assets/motion/chapter-seam.webp', 'image/webp'],
  ['assets/motion/range/source-400.woff2', 'font/woff2'],
  ['assets/motion/range/source-600.woff2', 'font/woff2'],
  ['assets/motion/range/source-900.woff2', 'font/woff2'],
  ['assets/motion/range/shape.svg', 'image/svg+xml'],
  ['assets/topas-hero/archivo.woff2', 'font/woff2'],
  ['assets/topas-hero/barlow.woff2', 'font/woff2'],
];
const stylesheet = new URL('styles.css', root);
const dataUrls = await Promise.all(inlineStylesheetAssets.map(async ([file, type]) => {
  const data = await readFile(new URL(file, root), 'base64');
  return [file, `data:${type};base64,${data}`];
}));
const css = dataUrls.reduce((source, [file, data]) => source.replaceAll(file, data), await readFile(stylesheet, 'utf8'));
await writeFile(stylesheet, css);

await build({
  entryPoints: [fileURLToPath(new URL('motion/index.js', root))],
  outfile: fileURLToPath(new URL('motion.js', root)),
  bundle: true,
  format: 'iife',
  loader: { '.webp': 'dataurl', '.svg': 'text' },
  minify: true,
});

await rm(output, { recursive: true, force: true });
for (const file of siteFiles) {
  const destination = new URL(file, output);
  await cp(new URL(file, root), destination, { recursive: true });
}
