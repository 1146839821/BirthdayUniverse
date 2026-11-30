# 本地八音盒音乐

演示版使用 `public/demo/birthday-music-box.mp3`，私有预览使用 `private/audio/birthday-music-box.mp3`。这段音频由仓库中的 `scripts/generate-music-box.mjs` 在本地合成，作为没有真实音乐素材时的占位铃声。运行时不请求外部音频地址。

重新生成占位音频时执行：

```sh
node scripts/generate-music-box.mjs artifacts/music-box/birthday-music-box.wav
ffmpeg -y -hide_banner -loglevel error \
  -i artifacts/music-box/birthday-music-box.wav \
  -map_metadata -1 -codec:a libmp3lame -b:a 96k \
  public/demo/birthday-music-box.mp3
cp public/demo/birthday-music-box.mp3 private/audio/birthday-music-box.mp3
```

页面加载后会先尝试自动播放 `audio.bgm`。浏览器或微信拦截自动播放时，顶部音乐按钮会显示开启或重试状态，点击后即可播放，再次点击可以暂停或继续，不会阻塞剧情。正式发布前，把 `private/audio/birthday-music-box.mp3` 替换为本人录制或已获授权的音频，并执行私有构建校验。
