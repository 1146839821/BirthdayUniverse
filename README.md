# 穿越星海，只为你而来

从同一个星空进入六幕生日故事。体验在浏览器运行，正式产物由自有 Nginx 提供静态文件。

```sh
npm ci
npm run dev
```

```sh
npm run typecheck
npm run lint
npm run test:unit
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview -- --host 127.0.0.1
```

生产 demo 输出为 `dist/`。`reference/birthday-stars.html` 保存认可的原型。私有素材准备在本地 `private/photos/` 和 `private/audio/`，配置从 `config/birthday.example.json` 复制为 `private/birthday.json`。该目录由 Git 忽略并设为开发服务器禁止访问。阶段状态见 [进度记录](docs/PROGRESS.md)。
