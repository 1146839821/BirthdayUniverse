# 素材替换指南

所有真实素材放在本地 `private/`。Node、Sharp 和可选 FFmpeg 在开发机处理文件。服务器只接收 `dist-private/` 中经过筛选的资源。

```sh
mkdir -p private/photos private/audio
cp -n config/birthday.example.json private/birthday.json
```

修改 `private/birthday.json`。

| 字段 | 填法 |
|---|---|
| `siteTitle` / `recipientName` | 浏览器标题及章节里的称呼。浏览器标题用通用文字，昵称填在 `recipientName`。空昵称回退「亲爱的」。 |
| `senderName` / `letter.signature` | 落款可空。显式签名优先。 |
| `birthday` / `anniversary` | 日期用 `YYYY-MM-DD`，缺失填 `null`。有效纪念日按 `timezone` 的日历日计算。 |
| `timezone` | IANA 时区标识，如 `Asia/Shanghai`。提交私有构建前确认。 |
| `returnMessage` | 默认情书中的返程那句话，可按实际情况修改。 |
| `photos` | 每个 `id` 唯一，`src` 为 `photos/` 中的文件。`detail` 可写单独高清源。`date` 和 `caption` 可空，`alt` 用于描述图像。 |
| `focus` | `{ "x": 0.5, "y": 0.5 }` 从左上角计，范围 0–1。相册小相框按此裁切，详情与肖像保留整图。 |
| `portraitPhoto` | 单独指定第 4 幕的照片，沿用 `photos` 条目的写法。这张图只用于肖像幕。 |
| `heroPortraitId` | 可从相册中选一项作主肖像。已填写 `portraitPhoto` 时优先使用该条目。私有构建要求提供其中一种。 |
| `audio.bgm` / `audio.voice` | 可空。使用 `audio/` 内由本人录制或已获授权的 `.mp3` 或 `.m4a`。当前私有预览可直接使用 `audio/birthday-music-box.mp3`，这是本地生成的八音盒版《生日快乐》占位铃声。填了音频时，本地需有 FFmpeg 和 ffprobe。 |
| `audio.bgmVolume` / `audio.voiceVolume` | 0–1。录音播放期间会压低背景音乐。iOS 音量由设备控制时使用临时静音。 |
| `letter.title` / `letter.paragraphs` | `paragraphs` 为逐段文本数组。空数组使用项目默认十段情书。可使用中文标点和换行。 |
| `wish.candleCount` | 1–12 支，默认 9。按实际喜好设置。 |
| `wish.numberCandle` | 蛋糕前方的立体数字蜡烛，默认 27。接受 0–99 的整数，设为 `null` 即可隐藏。 |
| `portraitMode` | `photo` 原比例展示主肖像，附细框和框外星光。默认 `particles` 使用星光聚合。 |
| `features.anniversaryCounter` | 默认关闭。开启后，已有有效纪念日才会在开场和信件出现日历日计数。 |
| `features.hiddenMemory` / `hiddenMemoryPhotoId` | 默认关闭。开启后可在相册点击星星打开指定相片。未指定时使用相册最后一张。 |
| `features.anniversaryPuzzle` | 默认关闭。开启后隐藏回忆需要输入纪念日。谜题属于体验环节，私人素材访问由 Nginx 保护。 |
| `features.nicknameFireworks` | 默认开启，配置个性化短昵称时在中高画质的普通动态模式显示。HTML 祝福在各模式均可见。 |
| `playback` | `allowSkip` 控制跳过按钮。`autoAdvance` 控制开场星际穿越结束后是否自动进入相册。 |

照片示例使用虚构文件名。演示版的背景音乐文件是 `public/demo/birthday-music-box.mp3`，不依赖外部 CDN。需要替换音乐时只复制已获授权的本地音频，并保留 `audio.bgm` 的同源相对路径。

```json
{
  "id": "memory-01",
  "src": "photos/01.jpg",
  "detail": "photos/01-hi.jpg",
  "date": null,
  "caption": "",
  "alt": "一张属于我们的回忆照片",
  "focus": { "x": 0.5, "y": 0.4 }
}
```

建议挑选 20–40 张相片。支持 JPEG、PNG、WebP、AVIF 原图，HEIC/HEIF 需要先在本地转换。构建导出最长边不超过 800/1600 px 的两套图，自动修正方向并去除 EXIF、GPS 等非必需元数据。透明图输出 WebP。音频重新封装为已检验的 MP3 或 M4A，去掉原文件元数据和封面。

本机开发预览的开场有「选择我的照片」，可一次选择最多 40 张，用于本次相册和爱心。浏览器在本机读取，刷新会回到配置中的相册。私有预览尚未配置相册时，先展示演示相册。正式私有构建需要在 `photos` 中配置实际相册，保留独立肖像条目即可。

```sh
npm run validate:private
npm run dev:private
npm run build:private
```

预览运行于 `127.0.0.1`。修改素材或配置后重启 `dev:private`，以重新生成快照。检查每张图片的清晰度与人物裁切、肖像揭示、情书末尾、录音及静音复位。生成内容落在 `dist-private/`，临时 staging 在命令结束后清理。媒体合计超过约 14 MB 会打印提示，需结合真实网络实测。

默认 `npm run dev` / `npm run build` 始终使用演示配置。演示剪影为程序化绘制的虚构人物。测试截图与录屏也应使用演示素材。
