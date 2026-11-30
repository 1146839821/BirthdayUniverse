# 测试报告

## 相册、照片爱心与肖像修订

- Chrome 相册专项桌面 1、8、20、40 张均通过，包含坏图占位、详情、每张相框在爱心保留及离场后资源释放。移动 20 张初次达到用例总时限，串行复跑通过。
- 本机私有预览实测演示相册 20 张，以及从 8 张替换为 24 张测试图片。WebGL 和强制 Canvas 都使用选中的照片，独立肖像仍加载原图。检查了 390×844 竖屏和 844×390 横屏中的肖像星光及按钮，Canvas 继续验证吹灭与烟花。截图在 `artifacts/album-restore/`，其中真实肖像截图仅供本机查看。
- 类型、Lint 和 24 项单元测试通过。合成素材的私有生产构建确认独立肖像与相册文件分开输出，且无演示相片或选择按钮。当前本地真实配置缺少正式相册，`npm run validate:private` 按预期拒绝生成正式版本。

## 许愿幕与肖像视觉修订

- 本地 Chrome 截图 `artifacts/screenshots/desktop-wish.png`（1440×900）记录点燃的双色数字蜡烛，`artifacts/screenshots/mobile-fireworks.png`（390×844 CSS 像素）记录吹灭和烟花。额外检查了 844×390 横屏下的云层衔接和许愿按钮位置。
- 私有预览用实际照片检查原图比例、框外星光、减少动态模式和转场清理。WebGL 与 Canvas 均可从肖像进入许愿并吹灭蜡烛。844×390 的肖像相框与顶部进度条之间保留间距。私有截图仅存于本地忽略目录。
- `npm run typecheck`、`npm run lint`、22 项单元测试通过。根路径、`/birthday/` 子路径及私有构建各自通过 SHA-256 清单校验。新增的两张背景 WebP 合计约 134 kB，渲染模块 gzip 后约 188 kB。
- Chrome 与 Playwright WebKit 的许愿和故障恢复专项共 6 项通过、2 项按配置跳过。其中桌面三次重播在并行复测中一度超过按钮的 5 秒等待，随后用相同断言串行复跑通过。
- 重新运行本地 Nginx 部署演练，7 项通过。受保护子路径完成六幕和三次音轨重播。测试预览使用独立端口和独立素材目录，可与私有预览同时运行。无头浏览器中首次进入许愿幕超出原 30 秒等待，调整该步骤的测试等待上限后通过。此时限仅用于测试，不作为性能验收结果。证据为 `artifacts/deployment/report.json`。
- 微信 iOS 与 Android 真机、这轮美术调整后的帧时和正式域名仍待实测。

## 最终回归

## 八音盒音乐修订

- 在本地生成 40.60 秒的立体声八音盒版《生日快乐》铃声，编码为 96 kbps MP3，文件大小约 477 kB。演示资源为 `public/demo/birthday-music-box.mp3`，私有预览资源为 `private/audio/birthday-music-box.mp3`。
- 私有预览点击“开启惊喜”后，`AudioManager` 进入 `playing` 状态，实际地址为 `/media/audio/bgm.mp3`。再次点击音乐按钮后进入 `paused` 状态。`curl` 返回 `200`、`Content-Type: audio/mpeg` 和完整文件长度 488115 字节。
- `npm run typecheck`、`npm run lint`、`npm run test:unit`（24 项）、`npm run build` 通过。移动端 Playwright 开场与故障恢复专项 2 项通过，1 项按原有上下文丢失配置跳过。
- 当前验证使用本机 Chrome 和回环地址。微信 iOS/Android 真机的音量、后台恢复和系统静音行为仍需正式 HTTPS 环境人工验证。

| 验证 | 结果 |
|---|---|
| `npm ci --no-audit --no-fund`、`npm run typecheck`、`npm run lint` | 通过。npm 对可选的 `fsevents` 安装脚本有提示。 |
| `npm run test:unit` | 20 项通过 |
| `PW_WEBKIT=1 PW_CHANNEL=chrome npm run test:e2e` | 21 项通过，9 项按浏览器或视口配置跳过 |
| 六幕与重播专项复跑 | 2 项通过。桌面连续三次重播，监听器注册数量、GPU 资源及单个 RAF 保持稳定。 |
| `npm run test:deploy`，本地 Nginx 1.28.2 | 7 项通过，含受保护 AAC 语音真实播放、三次重播音轨复用与暂停复位。 |
| `dist/` 与 `dist-subpath/` | 生产构建及 SHA-256 清单验证通过。渲染模块 656.10 kB，gzip 后 176.20 kB。 |

## 环境与覆盖

- 本地 MacBook Pro M1 Max，Node 26.5.0 / npm 11.17.0，Chrome 158.0.8127.89，Playwright WebKit 27.2。
- 1440×900 桌面与 390×844 移动视口覆盖正式 WebGL 路线。844×390 与 360×640 检查回退、短屏、横屏、离线与可滚动签名。WebKit 验证回退流程。
- 相册矩阵为 1、8、20、40 张。覆盖 Raycaster、点按与拖动、图片 404、详情焦点与日期、心形目标与纹理释放。
- 肖像矩阵覆盖主图、空相册、坏图、跨源拒绝、透明横图、清晰竖图与低档粒子；普通动作模式确认 GPU 聚合后揭示原图。
- 完整流程覆盖蜡烛亮灭、烟花、开盒前后、重复点击、信件末尾以及重播。桌面三次重播均收敛至 4 个几何、2 张纹理和一个 RAF 请求。两张纹理包括星云与 Three.js 常驻 DFG 查找表。
- 失败注入涵盖 WebGL2 与 Canvas 禁用、真实 WebGL 上下文丢失两次、音频拒绝、离线背景返回和减少动态效果。第一次丢失恢复 3D，第二次切换 Canvas，已完成许愿状态延续。
- Nginx 1.28.2 在本地隔离运行。`npm run test:deploy` 使用合成素材检查严格校验、预览、EXIF 方向和清除、产物隔离、静态缓存、401/404/206、真实浏览器 `/` 和 `/birthday/`、原子发布和回滚。证据为 `artifacts/deployment/report.json`。

## 性能实测

命令 `PW_CHANNEL=chrome PW_RECORD=1 npm run test:perf`。每幕采样 10 秒，浏览器环境为 macOS Chrome。冷缓存 10 Mbps 下载和 100 ms RTT。帧时序列采用实际 `requestAnimationFrame` 间隔，绘制统计取采样结束时的 `renderer.info`。

| 场景 | 桌面中位 / P95 | 移动视口中位 / P95 | 桌面 / 移动视口绘制调用 |
|---|---:|---:|---:|
| 开场 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 4 / 4 |
| 相册 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 42 / 42 |
| 爱心 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 23 / 23 |
| 肖像 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 3 / 3 |
| 许愿 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 114 / 114 |
| 礼物 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 24 / 24 |

桌面 2735 ms、移动视口 2754 ms 达到开启按钮可点击，各传输 193044 字节初始子资源。普通运动模式的爱心场景显示 52300 / 13500 个点，移动视口 DPR 1.5。首幕 GPU 初始化最高单个长任务为 959 / 981 ms，肖像首次编译和采样最高 420 / 413 ms。慢速 WebView 的首次编译、温度、内存和低电量表现保留为真机待测。

帧时原始数据 `artifacts/performance/desktop.json` 与 `artifacts/performance/mobile.json`，录屏 `artifacts/performance/mobile-demo.mp4`。性能基线来自 P5 的完整六幕，P7 另行运行最终行为和生产部署回归。

## 视觉证据

`artifacts/screenshots/` 共 20 张。桌面与移动视口各有六幕关键帧、照片详情、熄灭后烟花及信件末尾。另有桌面肖像动态聚合及昵称烟花画面。移动视口录屏 140.88 秒。截图与录屏均来自实际浏览器，使用项目生成的演示内容。

## 发布前人工清单

| 检查 | 状态 |
|---|---|
| 微信 iOS 和 Android，真实 HTTPS 下冷启动与完整六幕 | 待所有者验证 |
| 微信鉴权提示、音频恢复与静音、旋转、刘海、长信和低电量 | 待所有者验证 |
| 真实称呼、日期、照片裁切、主肖像、情书、录音、私有缓存策略 | 待所有者验证 |
| 正式证书链、DNS、目标地区网络、分享预览、域名拦截 | 待所有者验证 |
| 所有者批准真实发布目标、账号和回滚版本 | 待所有者确认 |

本报告中的 Chrome 移动视口与 WebKit 结果来自本机模拟。正式部署命令和真实域名的验证步骤见 [DEPLOYMENT.md](DEPLOYMENT.md)。
