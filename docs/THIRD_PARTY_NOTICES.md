# 第三方参考与许可

四个候选的 GitHub 仓库和固定提交可达，已查看该版本 README、许可证、依赖入口及关键源码。四者仓库代码均采用 MIT。以下为独立实现的技术参考，仓库源码及其照片、音频、字体、模型均未纳入本站。

| 参考 / 固定提交 | 取证文件 | 研究结论 |
|---|---|---|
| [Eternal Blossoms `dcabac2`](https://github.com/WuSuBuDuoMing/eternal-blossoms/tree/dcabac29e27773b84768f5a6ee20c30f3da46d6f) | `LICENSE`、`README.md`、`package.json`、`public/js/layouts.js`、`public/js/scene.js` | MIT，WuSuBuDuoMing。以多螺旋摆位、真实空间遮挡及 Raycaster 拾取为参考。上游含 Express、Three.js r158 以及 CanvasTexture 卡片。 |
| [Valentine Demo `8761a91`](https://github.com/thanhzkda/Valentine-Demo/tree/8761a91976e43933dd88e0d2e295b30800d1745f) | `LICENSE`、`README.md`、`index.html`、`js/heart-scene.js`、`js/gestures.js` | MIT，thanhzkda。研究参数曲线、相片沿心形的姿态及粒子亮度分层。依赖由 HTML import map 指向 Three.js 0.160 和 MediaPipe，本站采用本地 Three.js 和指针输入。 |
| [Memory Signal `b075384`](https://github.com/shuhari04/memory-signal-threejs/tree/b075384c731757982ea0ab5c015eae8a6ccfdd3c) | `LICENSE`、`README.md`、`package.json`、`main.js` | MIT，shuhari04。研究图像采样、`BufferGeometry` 属性与 shader 配合。上游使用 Three.js 0.184、Vite、lil-gui 和 Bloom。 |
| [Birthday Bloom `660f59d`](https://github.com/naborajs/birthday-bloom/tree/660f59d3b5c49c134fd16b9be0ee101ca73e5e6c) | `LICENSE`、`README.md`、`package.json`、`src/components/birthday/Cake3D.tsx`、`FinalSurprise.tsx` | MIT，NABORAJ SARKAR。研究蛋糕饰件、蜡烛状态与结尾揭示的分段组织。上游使用 React、R3F、Drei 等，本站使用原生 DOM 和 Three.js。 |

工具链直接依赖和精确版本见 `package.json` 与 `package-lock.json`。npm 包自带许可证头和许可证文件。

运行时采用 [Three.js 0.187.0](https://github.com/mrdoob/three.js/tree/r187)（MIT，three.js authors）和 [GSAP 3.15.1](https://gsap.com/standard-license/)（GreenSock Standard License，用于本项目动画缓动）。依赖经 Vite 打包，本地加载。

`public/demo/photos/` 为本项目生成的星景演示图。`node scripts/generate-demo.mjs` 使用本地 FFmpeg 编码，开发环境和生产站点直接读取已生成的 JPEG。

演示肖像 `portrait*.jpg` 为基于演示星景和独立绘制剪影的虚构人物位图，通过 `node scripts/generate-portrait-demo.mjs` 在本地浏览器生成。

许愿幕背景 `src/assets/wish-sky.webp` 基于所有者提供的场景参考图，用内置 ImageGen 移除中央蛋糕与烛光，再在本地转为 WebP。环形行星、时钟、气球、装饰礼物和云海沿用参考图的构图。画面中央的蛋糕、草莓、奶油花与可吹灭蜡烛均由 Three.js 在浏览器渲染。

远景 WebP 的左右边缘与底部在本地做透明度羽化。前景 `src/assets/wish-clouds.webp` 取自同一张图的云海，在本地移除气球和丝带残影，再以透明 WebP 与星空衔接。

<details>
<summary>背景生成提示词</summary>

> Precise object removal, background plate for a live interactive Three.js scene. Use the provided exact square image as the edit target and preserve its full framing, composition and all pixels outside the central cake as closely as possible. Remove ONLY the central pink birthday cake, its round platter and dangling drips, all cake decorations and its complete set of candles including flame light halos. Inpaint only the central hole with a seamless continuation of the existing starry deep navy-to-blue air behind the cake, and the original clouds if occluded at the bottom. Leave that large central area empty, ready for a live 3D cake. Preserve exactly the large pink peach striped ringed planet upper left, pink melting trails, ringed analog clock planet upper right and its animated-looking ribbon, small floating blue and pink balloons, small floating pink gift on the left, existing bright stars, layered softly rendered lavender and coral clouds across the lower edge and side edges, all positions, color, texture, lighting and sizes. Match the source 1:1 square aspect ratio and coordinate system; no crop or zoom. Add no text, cake, frosting, candles, replacement subject, logo, new props, border, glow residue, or large stars in the central cleared region.

</details>

私有素材构建使用 [Sharp 0.35.5](https://github.com/lovell/sharp)（Apache-2.0）和可选系统 FFmpeg。两者在开发机运行。生产包将 `three` 的 MIT 许可文本导出为 `THREE-LICENSE.txt`。
