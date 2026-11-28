import { defineConfig } from 'vitest/config';
import { releaseManifest } from './scripts/releaseManifest.ts';

export default defineConfig(({ mode }) => {
  const privateMode = mode === 'private';
  const privatePublic = process.env.BIRTHDAY_PRIVATE_PUBLIC;
  if (privateMode && !privatePublic) throw new Error('请使用 npm run dev:private 或 npm run build:private。');
  const base = process.env.BIRTHDAY_BASE ?? '/';
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base)) throw new Error('BIRTHDAY_BASE 必须以 / 开始和结束，示例 /birthday/。');
  return {
    base,
    publicDir: privateMode ? privatePublic : 'public',
    build: { outDir: privateMode ? 'dist-private' : 'dist', target: ['chrome89', 'safari15', 'firefox89'] },
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,key,pem}', '**/.git/**', '**/private/**', '**/.private-stage/**', '**/dist-private/**', '**/artifacts/**'] } },
    plugins: [{
      name: 'protect-local-project-files',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          let path: string;
          try { path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname); }
          catch { response.statusCode = 400; response.end(); return; }
          if (/(^|\/)(private|\.private-stage|dist-private(?:-[\w-]+)?|artifacts|\.git)(\/|$)/.test(path)) {
            response.statusCode = 404;
            response.end();
            return;
          }
          next();
        });
      },
    }, releaseManifest(privateMode ? 'private' : 'demo')],
    test: { include: ['tests/unit/**/*.test.ts'] },
  };
});
