import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = resolve(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error('发布目录不能包含符号链接');
      return entry.isDirectory() ? files(path) : [path];
    });
}

export function releaseManifest(mode: 'demo' | 'private'): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'birthday-release-manifest',
    apply: 'build',
    configResolved(resolved) { config = resolved; },
    writeBundle() {
      if (config.build.ssr) return;
      const out = resolve(config.root, config.build.outDir);
      copyFileSync(resolve(config.root, 'node_modules/three/LICENSE'), resolve(out, 'THREE-LICENSE.txt'));
      writeFileSync(resolve(out, 'birthday-release.json'), JSON.stringify({
        mode, base: config.base, testBuild: process.env.VITE_E2E === '1',
      }, null, 2) + '\n');
      const lines = files(out).map((file) => [relative(out, file).split(sep).join('/'), file]);
      const checksums = lines.filter(([name]) => name !== 'SHA256SUMS').sort(([a], [b]) => a.localeCompare(b))
        .map(([name, path]) => `${createHash('sha256').update(readFileSync(path)).digest('hex')}  ${name}`);
      writeFileSync(resolve(out, 'SHA256SUMS'), checksums.join('\n') + '\n');
    },
  };
}
