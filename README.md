# 穿越星海，只为你而来

一份可由接收者自己控制节奏的六幕生日祝福。开场穿越星海，从 3D 螺旋相册到粒子爱心与肖像，再吹灭蜡烛、看烟花、开礼物盒、读信。真实素材留在本地私有构建流程，正式目标为自有 Nginx。

## 本地运行

需要 Node.js 22.12+、24.x 或 26+，以 `package.json` 的 engines 范围为准。安装后访问终端给出的回环 URL，默认 `http://127.0.0.1:5173/`。

```sh
npm ci
npm run dev
```

## 验证与构建

```sh
npm run typecheck
npm run lint
npm run test:unit
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview -- --host 127.0.0.1
```

`PW_CHANNEL=chrome` 使用电脑已有 Chrome。安装 WebKit 后可另跑 `PW_WEBKIT=1 npm run test:e2e -- --project=webkit`。`npm run test:perf` 采集 10 秒每幕的帧时和冷启动结果。设置 `PW_RECORD=1` 可同时留存录屏。

| 任务 | 命令 | 产物 |
|---|---|---|
| 默认演示 | `npm run build` | `dist/` |
| 子路径演示 | `BIRTHDAY_BASE=/birthday/ npm run build -- --outDir dist-subpath` | `dist-subpath/` |
| 私有素材校验 | `npm run validate:private` | 本地媒体清单与尺寸 |
| 私有预览 | `npm run dev:private` | 本地回环地址 |
| 私有生产版 | `npm run build:private` | `dist-private/` |
| Nginx 演练 | `npm run test:deploy` | `artifacts/deployment/report.json` |

## 内容与发布

- [素材替换指南](docs/CONTENT_GUIDE.md) 覆盖照片、主肖像、昵称、日期、情书、蜡烛和音频。
- [Nginx 部署手册](docs/DEPLOYMENT.md) 覆盖根路径、子路径、HTTPS、Basic Auth、发布脚本、回滚和微信验收。
- [架构](docs/ARCHITECTURE.md)、[阶段记录](docs/PROGRESS.md)、[测试报告](docs/TEST_REPORT.md) 和 [第三方参考及许可](docs/THIRD_PARTY_NOTICES.md)。

## 常见问题

- **音乐按钮没有显示。** 音乐控制只在配置了 `audio.bgm` 时显示。当前演示版和本机私有预览进入页面后会尝试自动播放本地生成的八音盒版《生日快乐》铃声，浏览器拦截时点击按钮即可开启，点击同一按钮可以暂停或继续。正式替换时把授权的 MP3 或 M4A 放入 `private/audio/` 并修改配置即可。
- **手机没有显示 3D。** WebGL2 初始化失败、丢失或持续帧率过低时，体验会切换到 Canvas。极低兼容性环境还有静态画面与相同剧情操作。
- **私人预览打不开。** 先完成 `private/birthday.json` 并验证主肖像和至少一张照片。默认预览限制在本机回环地址。
- **放到已有站点后资源 404。** 检查 `BIRTHDAY_BASE`、结尾斜杠和 Nginx 的挂载路径是否一致。

`reference/birthday-stars.html` 保存认可的原型。桌面和手机视口的演示截图在 `artifacts/screenshots/`，录屏与原始帧时样本在 `artifacts/performance/`。私有素材、真实截图与构建输出由 Git 忽略。
