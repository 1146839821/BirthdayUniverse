# 阶段记录

| 阶段 | 当前门禁状态 |
|---|---|
| P0 工程基线 | PASS |
| P1 星海与交互骨架 | PASS |
| P2 相册与爱心 | 待验证 |
| P3 肖像 | 待验证 |
| P4 许愿与情书 | 待验证 |
| P5 兼容与性能 | 待验证 |
| P6 私有构建与 Nginx | 待验证 |
| P7 交付回归 | 待验证 |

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
