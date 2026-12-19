import { cp, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const siteFiles = [
  'index.html',
  'styles.css',
  'app.js',
  'catalogue.js',
  'assets/catalogue',
  'assets/fonts',
  'assets/hero-confectionery.webp',
  'assets/hero-confectionery-small.webp',
  'assets/meridian-logo.svg',
  'assets/Meridian_Russian_Catalogue_Without_Prices.pdf',
];

await rm(output, { recursive: true, force: true });
for (const file of siteFiles) {
  const destination = new URL(file, output);
  await cp(new URL(file, root), destination, { recursive: true });
}
