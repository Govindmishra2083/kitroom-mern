import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const { output } = await build({
  configFile: false, plugins: [react()], publicDir: false,
  build: {
    write: false, assetsInlineLimit: Infinity, cssCodeSplit: false,
    rolldownOptions: { input: 'client/demo.jsx', output: { format: 'iife' } },
  },
});
const code = output.find(file => file.type === 'chunk').code;
const css = output.find(file => file.fileName.endsWith('.css')).source;
const licenses = await Promise.all([
  'react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/dm-sans', 'zod',
].map(async pkg => pkg + '\n' + await readFile('node_modules/' + pkg + '/LICENSE', 'utf8')));
const html = (await readFile('index.html', 'utf8'))
  .replace('Equipment desk', 'Interactive demo')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script .+?<\/script>/, () => '<script>' + code.replaceAll('</script', '<\\/script') + '</script>')
  .replace('</body>', () => '<!-- Bundled licenses\n' + licenses.join('\n').replaceAll('--', '- -') + '\n--></body>');
await writeFile('Kitroom-demo.html', html);
console.log('Wrote Kitroom-demo.html');
