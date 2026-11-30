# 阶段记录

| 阶段 | 当前门禁状态 |
|---|---|
| P0 工程基线 | PASS |
| P1 星海与交互骨架 | PASS |
| P2 相册与爱心 | PASS |
| P3 肖像 | PASS |
| P4 许愿与情书 | PASS |
| P5 兼容与性能 | PASS |
| P6 私有构建与 Nginx | PASS |
| P7 本地交付回归 | PASS |

真实素材、iOS 与 Android 微信真机、正式域名及证书链属于发布前人工验收，状态见 [测试报告](TEST_REPORT.md)。

## P0 工程基线

- 检查了原始 Git、素材和环境，完整阅读 536 行项目规范及 21 行内联原型。初始仓库无提交、项目依赖或真实媒体。原型为五幕 Canvas 投影，保留为对照。
- 建立 Vite 8.4.0、TypeScript 6.0.3、Vitest 5.1.2、ESLint 10.16.0 和 Playwright 1.65.1，提交精确直接依赖及 lockfile。建立配置模板、路径与日期校验、同源 favicon、生产覆盖测试，创建被 Git 忽略的本地素材目录。
- `npm ci --no-audit --no-fund`、`npm run typecheck`、`npm run lint`、`npm run build` 均退出 0。安装报告 `fsevents` 可选脚本未加入允许清单，本次各门禁仍通过。
- `npm run test:unit` 12/12 通过。`PW_CHANNEL=chrome npm run test:e2e` 使用本机 Chrome 158.0.8127.89 检查生产预览，1440×900 和 390×844 共 2/2 通过。证据源为 `tests/unit/content.test.ts`、`tests/e2e/opening.spec.ts` 和 `dist/`。
- 构建输出 gzip 为 HTML 0.88 kB、CSS 1.20 kB、JS 1.92 kB。该数据仅衡量初始工程基线。
- 四个参考项目固定版本、关键源码和 MIT 许可证记录在 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 当前覆盖环境为 macOS Chrome。微信真机、真实私人素材、正式域名等待所有者验收。进入 P1，让开场可互动并验证 WebGL2 与回退。

## P1 星海与交互骨架

- 建立单 WebGL2 渲染器和剧情帧循环，渲染程序化星云、三维星场、螺旋星盘、玫瑰金主星和穿越镜头。单独的 Canvas 分支保留开场与状态。音频响应用户发起、播放拒绝和前后台切换。
- `npm run typecheck`、`npm run lint`、`npm run build` 均退出 0。`npm run test:unit` 15/15 通过。`PW_CHANNEL=chrome npm run test:e2e` 4/4 通过，覆盖桌面和移动尺寸 WebGL2 主星像素、开始、跳过、返回，以及 WebGL2 禁用与音频拒绝。
- `artifacts/screenshots/{desktop,mobile}-intro.png` 分别为 1440×900 和 780×1688 像素。自动化开启减少动态模式并控制时间，以检查点击后短暂的离场状态。首次运行的无头并发测试超时，串行复跑通过。
- Vite 生产输出 gzip 合计约 170 kB（HTML/CSS/JS，含延迟加载的 160.66 kB WebGL 代码块）。Vite 报告该块未压缩尺寸 605.32 kB。微信实际可点击时间、普通动态帧时与上下文重建留待 P5。
- P2 将转入真实 3D 相册，加入照片详情并复用照片对象构成爱心。

## P2 相册与爱心

- 本地生成 20 组演示图和高清副本。四个并行解码任务按需加载相册纹理。相框按真正的螺旋深度和透视排列，点击由 Raycaster 拾取，详情支持前后翻看、Esc、焦点恢复及可空日期。
- 相册和爱心共用相框实例与纹理。爱心从相框当前姿态开始，经过散开和聚合，保留一圈相片与真实厚度的 GPU 粒子。通过按轮廓弧长和面积采样，改善了中心亮斑与外圈分布。
- `node scripts/generate-demo.mjs` 生成 40 个 JPEG。`npm run typecheck`、`npm run lint`、`npm run test:unit` 均退出 0，单元测试 16/16。
- `PW_CHANNEL=chrome npm run test:e2e -- --grep 'photos load'` 有 5 项通过，覆盖桌面 1、8、20、40 张与移动尺寸 20 张。规格矩阵其余三个手机尺寸组合按测试设置跳过。覆盖拖动与点击、404 占位、图片详情、走到爱心、返回后 GPU 几何和纹理数量回到开场基线。
- 大相册测试初次因首帧 WebGL 编译与解码队列竞争丢失首批图片，调整解码时机及超时重试后复跑通过。构图调整后 `--grep '20 photos'` 桌面及移动尺寸 2/2 通过。
- `artifacts/screenshots/` 中保存桌面和移动尺寸相册、详情与爱心各一张。截图使用存档姿态，完整运动的节奏和真机性能留待综合回归。进入 P3 肖像重构。

## P3 肖像

- 使用项目生成的虚构剪影作为演示主图。一次性离屏采样 RGB/alpha，使用确定性的属性顺序覆盖完整画面，支持画质降低后的较小绘制范围。由 GPU 插值聚合，最后淡入按比例适配的原图。无图展示星光环和昵称。
- 同源图片请求显式启用 CORS。主图无法使用时依次检查相册候选。Canvas 使用低预算粒子及同一原图，静态分支可显示清晰图。
- `PW_CHANNEL=chrome node scripts/generate-portrait-demo.mjs` 生成两份 JPEG。`npm run typecheck`、`npm run lint`、`npm run test:unit` 退出 0，单元测试 18/18。
- `PW_CHANNEL=chrome npm run test:e2e -- --grep 'portrait|primary image|configured pictures|GPU reconstruction'` 5 项通过。覆盖两种视口清晰竖图、损坏 JPEG 和跨源拒绝后的透明横图回退、低档粒子预算、空相册，以及普通动态下真实的 GPU 聚合与最终揭示。桌面故障和动态用例的 3 个移动副本按测试设置跳过。
- 截图 `artifacts/screenshots/{desktop,mobile}-portrait.png` 及 `desktop-portrait-forming.png`。真实用户肖像及微信图像解码留待所有者验收。

## P4 许愿与情书

- 接通六幕。使用物理材质和程序化几何生成三层蛋糕、奶油、金边与蜡烛。蜡烛缩灭后转入烟雾和多组 GPU 烟花，礼物盒的盒盖与丝带随开盒动作移动。情书以可选择、可滚动的 DOM 呈现。语音支持暂停和重播，播放时降低 BGM，iOS 类型设备使用静音回退。
- `npm run typecheck`、`npm run lint`、`npm run test:unit` 退出 0，20/20 单元通过。`PW_CHANNEL=chrome npm run test:e2e -- --grep 'six acts'` 2/2 通过，覆盖桌面和移动尺寸的真实 WebGL 画面与六幕流程。
- 验证了蜡烛亮灭、烟花开启、开盒前后状态和防重复触发，信件末尾可达，无音频仍可完成，重播后灯芯和盒盖恢复。页面资源请求均为同源。
- 首次完整回归发现 Three.js 首次物理材质渲染会上传一张共享 DFG 查找表。核对已锁版本的 `WebGLRenderer.js` 及 `DFGLUTData.js` 后将其计入常驻基线，复跑以精确几何数与纹理数校验。跨三次重播的趋势在 P5 再验。
- 截图 `artifacts/screenshots/{desktop,mobile}-{wish,fireworks,letter,letter-end}.png`。P5 验证故障恢复、响应式与性能。

## P5 兼容与性能

- 增加旧触控事件、动态高度、静态 HTML/CSS 兜底和 Canvas 相册滑动。在 WebGL 上下文丢失时暂停剧情并等待一次恢复，超时、再次丢失或低档持续低帧时切换 Canvas。共享剧情状态贯穿恢复过程。
- Chromium 故障回归 5 项通过。覆盖 844×390 无 WebGL、360×640 无 WebGL 或 Canvas、离线缺图、音频拒绝、模拟后台返回、长信签名可见。真实 `WEBGL_lose_context` 注入恢复一次，第二次丢失降级后可打开情书。桌面三次重播均稳定在 4 几何 / 2 纹理，以及 1 个活动 RAF 请求。
- `PW_WEBKIT=1 PW_CHANNEL=chrome npm run test:e2e -- --project=webkit --grep 'complete fallback'` 通过。WebKit 27.2 运行了离线 Canvas 回退。首次加入该项目时浏览器 channel 配置冲突，改成按项目设置后通过。
- `PW_CHANNEL=chrome PW_RECORD=1 npm run test:perf` 2/2 通过。M1 Max 上 Chrome 158.0.8127.89，冷缓存 10 Mbps / 100 ms，1440×900 和 390×844。点击就绪 2735 / 2754 ms，初始子资源实测各 193044 字节。六幕各采样 10 秒，表见 `artifacts/performance/{desktop,mobile}.json`，原始录屏位于同目录 `playwright/`。
- 常态帧中位 16.7 ms、P95 16.8 ms，移动视口使用中画质与 1.5 DPR。初始编译长任务最高桌面 959 ms、移动 981 ms，肖像首次采样与编译峰值约 420 ms。以上为本地浏览器结果，微信真机、低电量和目标网络待所有者验证。

## P6 私有构建与 Nginx

- 新增私有校验、回环预览和独立构建，按配置复制优化素材。Sharp 检查图片、修正 EXIF 方向、移除元数据、生成最大 800 / 1600 px 图像。音轨按需用 FFmpeg 只导出首个校验过的音频流。构建产物带 SHA-256 清单及发布模式标记。
- 提供根路径和子路径 Nginx 示例与独立 MIME 表。发布脚本默认 dry run，验证目录标记、版本号及资源校验和。在独立新版本内准备，之后原子切换。提供只读核验和回滚。
- 使用工作区隔离编译的 Nginx 1.28.2，运行 `NGINX_BIN="$PWD/artifacts/nginx-local/nginx-1.28.2/objs/nginx" PW_CHANNEL=chrome npm run test:deploy`，7 项均通过，证据为 `artifacts/deployment/report.json`。
- 验证私有主图缺失失败、合成私有预览、输出隔离、EXIF 清除和方向修正、dry run、版本冲突拒绝及回滚。`nginx -t` 及 HTTP 实测涵盖重定向目标、权限、404、gzip、缓存和安全头、MP3/M4A Range 与 MIME。Chrome 完成 `/` 与受保护 `/birthday/` 的六幕。
- 调整了 macOS BSD sed/awk 兼容及 Nginx MIME 表内的 M4A 重复映射。本地验证采用回环地址和合成素材，TLS 证书链、真实 SSH 目标、真实公开域名与微信待所有者确认。

## P7 本地交付回归

- 完成纪念日计数、隐藏回忆、可选纪念日谜题及昵称文字烟花。验证手动结束开场、双击防跨幕、隐藏回忆的错误和正确输入，以及普通动态下的昵称粒子。私有构建进一步检查脚本中无演示相片 URL，两种构建均校验完整文件清单。
- `npm ci --no-audit --no-fund`、`npm run typecheck`、`npm run lint` 通过。`npm run test:unit` 20/20 通过。`PW_WEBKIT=1 PW_CHANNEL=chrome npm run test:e2e` 21 项通过，9 项按浏览器或视口配置跳过。新增监听器观测后，`--grep 'six acts'` 的桌面和移动测试 2/2 通过。桌面三次重播后，监听注册数量、待执行动画帧和 GPU 资源保持稳定。
- Nginx 1.28.2 部署演练再次通过全部 7 项。额外验证未列入清单的文件与目录外素材遭拒绝，受保护的 AAC 语音触发真实播放事件，三次重播均复用同一背景音乐和语音对象并暂停两者。证据见 `artifacts/deployment/report.json`。
- `npm run build` 和 `BIRTHDAY_BASE=/birthday/ npm run build -- --outDir dist-subpath` 均通过。两套生产产物均通过 `shasum -a 256 -c SHA256SUMS`。Vite 报告渲染模块 656.10 kB，gzip 后为 176.20 kB。
- 本地预览验证了首页和 demo 配置的 HTTP 响应。交付 20 张实际浏览器截图 `artifacts/screenshots/`，以及 140.88 秒移动视口录屏 `artifacts/performance/mobile-demo.mp4`。关键帧、性能限制及待所有者验收项见 [测试报告](TEST_REPORT.md)。本次交付采用本地 Git 提交，正式发布待另行授权。

## P7 后续视觉修订

- 私有预览按配置直接展示提供的肖像原图，适配横竖屏，星光分布在相框两侧及下沿。启用减少动态效果时星光保持静止。
- 重做单层粉色许愿蛋糕、奶油花、草莓及加厚托盘。根据最新参考做了双色立体数字蜡烛，使用浅黄米色和淡青蓝蜡面、暖白底托和可吹灭烛芯。局部羽化的星空背景与透明前景云层减少横竖屏接缝。
- 选定的效果截图是 `artifacts/screenshots/desktop-wish.png` 与 `artifacts/screenshots/mobile-fireworks.png`。本地构建、浏览器复测和剩余真机项目见 [测试报告](TEST_REPORT.md)。

## P7 后续音乐修订

- 本地生成八音盒版《生日快乐》铃声，接入演示配置和当前私有预览配置。播放仍由“开启惊喜”的用户点击触发，顶部按钮支持暂停、重试和静音状态。
- 私有预览加载后会自动尝试播放 `media/audio/bgm.mp3`，服务器返回 `audio/mpeg`。Chrome 移动视口验证了自动播放状态和按钮暂停，浏览器拦截时仍可手动重试。`npm run typecheck`、`npm run lint`、`npm run test:unit` 24/24、`npm run build` 及开场故障回归通过。
- 音频文件及替换命令记录在 [AUDIO.md](AUDIO.md)。微信 iOS 与 Android 真机的音量和后台恢复仍属于发布前人工验收。
