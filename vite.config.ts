import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: ['chrome89', 'safari15', 'firefox89'] },
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private/**', '**/.private-stage/**', '**/dist-private/**'] } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
