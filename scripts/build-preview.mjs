// 两个离线入口可直接用 file:// 打开。预览无需 Rust 和系统级键鼠监听。
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';

const folder = 'dist/preview';
await mkdir(folder, { recursive: true });

for (const entry of ['index.html', 'portraits.html']) {
  const result = await build({
    configFile: false,
    base: './',
    logLevel: 'warn',
    build: {
      write: false,
      target: 'es2022',
      assetsInlineLimit: 2 * 1024 * 1024,
      modulePreload: false,
      rollupOptions: { input: resolve(entry) },
    },
  });
  const files = result.output;
  const script = files.find(f => f.type === 'chunk' && f.isEntry);
  const css = files.find(f => f.fileName.endsWith('.css'));
  const doc = files.find(f => f.fileName === entry);
  if (!script || !doc || files.some(f => f !== script && f !== css && f !== doc)) {
    throw new Error('Unexpected Vite output for ' + entry);
  }
  let html = doc.source.replace(/<script [^>]*src="[^"]+"[^>]*><\/script>/, () =>
    '<script type="module">' + script.code.replaceAll('</script', '<\\/script') + '</script>');
  if (css) html = html.replace(/<link [^>]*href="[^"]+\.css"[^>]*>/, () => '<style>' + css.source + '</style>');
  // 仅为本机的离线预览提供对比。打包时不包含用户的参考图片。
  if (entry === 'portraits.html') {
    const names = await readdir('猪八布').catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const prefixes = { rest:'5f0179f6', seat:'e0c133dd', pout:'7db0ecd9', smile:'2c2a5967', sleep:'e691d552', happy:'313f0cea' };
    for (const [mode, prefix] of Object.entries(prefixes)) {
      const name = names.find(n => n.startsWith(prefix) && /^[a-f0-9]{32}\.jpg$/i.test(n));
      if (name) html = html.replace('data-mode="' + mode + '"', 'data-mode="' + mode + '" data-ref="../../猪八布/' + name + '"');
    }
  }
  await writeFile(resolve(folder, entry), html);
  console.log(resolve(folder, entry));
}
