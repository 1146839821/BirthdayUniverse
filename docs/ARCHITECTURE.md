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

状态与 WebGL 实例分离。渲染器按阶段切换场景，视觉动画以当前阶段的可暂停时间推进。静态页面只需要下载同源内容。资源销毁、低档设备、上下文丢失恢复、微信真机和子路径静态部署是基线风险。真机报告与浏览器模拟报告各自记录。

官方参考：[Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)、[GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/)、[Vite Production Build](https://vite.dev/guide/build.html)。
