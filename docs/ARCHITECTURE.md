# 项目架构

原型以固定透视公式在 Canvas 上排列照片、投影粒子和绘制五幕。正式版延续深色星空、暖粉紫光、顶部章节提示和底部文案。全屏 Three.js 场景负责真实透视、遮挡、光照和动画，DOM 负责焦点、点击目标、信件滚动和屏幕阅读器内容。

| 阶段 | 边界 |
|---|---|
| P0 | 严格 TypeScript、Vite、lint、Vitest、生产预览 Playwright、内容校验 |
| P1 | 剧情状态、持久渲染器、星空、质量、资源、音频和输入 |
| P2 | 共享照片对象在螺旋与爱心之间过渡，详情独立按需解码 |
| P3 | 一次性采样图像，GPU 插值颗粒，淡入清晰原图 |
| P4 | 程序化蛋糕、烟花、开盒、信件、重复播放 |
| P5 | 生命周期、性能、无 WebGL 模式与故障回归 |
| P6 | 选择性私有暂存、产物校验、静态 Nginx 与原子发布 |
| P7 | 截图、测试报告和所有者真机验收 |

## 运行路径

```mermaid
flowchart TD
  UI["DOM 章节、相片详情与信件"] --> D["StoryDirector"]
  D --> S["剧情状态与唯一动画帧"]
  S --> W["WebGL2 RenderEngine"]
  S --> F["Canvas / DOM 降级"]
  W --> M["开场星海、相册与心形、肖像、许愿与礼物"]
  D --> A["音频手势与页面生命周期"]
  M --> C["按需解码的同源素材"]
  F --> C
```

`StoryDirector` 处理演出进度、许愿和开盒的语义状态、照片详情的暂停、前后台恢复和重复点击。重播重建剧情快照，复用当前渲染器。GSAP 的缓动由同一个剧情时钟驱动，GSAP 自身 ticker 进入睡眠。界面将长信保存在可滚动 DOM 中。

`RenderEngine` 用一台 `PerspectiveCamera`、一个 `WebGLRenderer` 和共享星空。相册与爱心在同一批 Mesh 上切换姿态。GPU 更新心形、肖像和烟花的粒子插值。蛋糕和礼物盒用程序化网格、物理材质和独立灯光，场景离开时释放专属网格与纹理。Three.js 首次物理材质渲染时创建的 DFG 查找表属于渲染器常驻资源。

运行中按粗指针、纹理能力和持续帧间隔挑选高、中、低档，调整 DPR、点数和绘制范围。粒子光晕使用局部 shader 与加法混合，常用路径没有全屏 Bloom 渲染目标。WebGL 短暂故障暂停并等待一次原上下文恢复，之后可携带当前剧情快照进入 Canvas 或静态 DOM。减少动态模式以关键姿态显示，每幕操作依然可达。

`AssetManager` 从同源 `birthday.json` 得到有效配置，开场只加载必要代码和星空。开始后预取缩略图，打开详情时再请求高清图。图片失败被替换为占位画面，肖像还可回落到相册或昵称光环。音频播放调用发生在实际点击，错误转成可重试状态。回到前台时保留用户主动暂停的选择。

私有构建由本地脚本选择、校验和优化引用的媒体。Vite 按 `base` 和模式生成发布目录、校验和和许可副本。Nginx 服务静态文件，访问控制覆盖相同 URL 前缀。真机和真实域名验证记录在发布验收清单中。

官方参考：[Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)、[GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/)、[Vite Production Build](https://vite.dev/guide/build.html)。
