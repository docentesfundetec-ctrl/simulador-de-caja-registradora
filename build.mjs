import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

await mkdir('assets', { recursive: true });
await build({
  entryPoints: ['src/App.jsx'], outfile: 'assets/app.js', bundle: true,
  minify: true, target: ['es2020'], format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.svg': 'dataurl' },
  plugins: [{ name: 'local-icons', setup(builder) {
    builder.onLoad({ filter: /@phosphor-icons[\\/]web[\\/]src[\\/](bold|fill)[\\/]style\.css$/ }, async ({ path }) => {
      let contents = await readFile(path, 'utf8');
      contents = contents.replace(/src:\s*url\([^;]+;/, match => {
        const woff2 = match.match(/url\([^)]*\.woff2[^)]*\)\s*format\([^)]+\)/);
        return `src: ${woff2[0]};`;
      });
      return { contents, loader: 'css', resolveDir: path.replace(/[\\/][^\\/]+$/, '') };
    });
  } }]
});
const styles = await postcss([tailwindcss({
  content: ['./src/**/*.{js,jsx}'], theme: { extend: {} }, plugins: []
})]).process(await readFile('src/styles.css', 'utf8'), { from: 'src/styles.css' });
await writeFile('assets/app.css', (await readFile('assets/app.css', 'utf8')) + '\n' + styles.css);
console.log('Compilación completa: assets/app.js y assets/app.css (sin CDN).');
