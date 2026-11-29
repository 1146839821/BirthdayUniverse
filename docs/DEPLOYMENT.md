# 自有服务器部署

项目为静态站点。开发机生成产物，Nginx 在所有者确认后的服务器上直接提供文件。域名、证书、服务器系统、SSH 主机和发布帐号均以实际环境为准。

## 1. 开发机准备产物

按 [素材指南](CONTENT_GUIDE.md) 配置并预览。根据链接选一个构建方式。

| 目标 | 演示构建 | 私有构建 |
|---|---|---|
| 独立域名 `/` | `npm run build` → `dist/` | `npm run build:private` → `dist-private/` |
| 现有域名 `/birthday/` | `BIRTHDAY_BASE=/birthday/ npm run build -- --outDir dist-subpath` → `dist-subpath/` | `BIRTHDAY_BASE=/birthday/ npm run build:private` → `dist-private/` |

```sh
npm ci
npm run validate:private
BIRTHDAY_BASE=/birthday/ npm run build:private
(cd dist-private && shasum -a 256 -c SHA256SUMS)
```

上例为子路径构建。根路径构建去掉 `BIRTHDAY_BASE`。`birthday-release.json` 记录 `base`、产物模式及是否为诊断构建。生产产物须为 `testBuild: false`。`*.jpg`、`*.webp`、音轨、配置和哈希脚本使用同一个 URL 基址。子路径必须以 `/` 结尾。

在开发机查看实际文件与体积。只传输构建输出目录的内容。`.git`、源码、原始相片、`.env`、证书和密码文件留在各自受控存储。

## 2. 服务器准备目录与访问策略

在服务器上选择专用目录。以下路径是示例，目录及文件权限须由管理员按发布帐号和 Nginx worker 身份配置。

```sh
install -d -m 0755 /var/www/birthday/releases
printf '%s\n' 'BirthdayUniverse releases v1' > /var/www/birthday/.birthday-release-root
```

根路径使用 `deploy/nginx/birthday.conf.example`。把证书与私钥占位路径换成已有受信任证书的实际位置，保留完整证书链并确认自动续期。在已有 HTTPS 域名使用子路径时，把 `birthday-subpath.conf.example` 放进对应的 `server` 中，在专用挂载目录建立链接。两种配置都使用 `birthday-mime.conf`，将它放入配置指定的 `/etc/nginx/snippets/`。

```sh
install -d -m 0755 /var/www/birthday-mount
ln -s /var/www/birthday/current /var/www/birthday-mount/birthday
```

证书检查使用真实域名与服务器已有证书。检查 DNS 解析、HTTPS 证书链、有效期及 TLS 协议。子路径继承现有站点的 HTTP 到 HTTPS 跳转。保留同一目录完整的构建产物，使静态模块可以在正确作用域解析路径。

私人内容优先启用示例中的 Basic Auth。使用服务器侧认证文件，创建账号时交互输入，避免命令行历史记录真实口令。

```sh
install -d -m 0750 /etc/nginx/auth
htpasswd -cB /etc/nginx/auth/birthday.htpasswd birthday-viewer
nginx -t
```

按实际帐号设置认证文件所属组和读取权限。已有用户文件追加账号时去掉 `-c`。检查配置通过后使用本机服务管理方式 reload。默认禁用目录索引及访问日志，内部发布清单和常见备份路径返回 404。私人响应采用 `private, no-store`。

Basic Auth 需要在 iOS 和 Android 微信分别验证。持链接访问会带来转发和扫描风险，只在所有者明确接受且验证通过后使用。纪念日谜题、隐藏路径与 `noindex` 属于体验或索引提示。已有服务端会话鉴权可选作微信访问方案，由管理员保证配置、照片和音频路径也经过相同鉴权。

## 3. 开发机上传并切换

以下主机和版本号均为示例。脚本默认 dry run，读取本地清单并输出计划。显式执行 `--apply` 时才使用 SSH 和 `rsync`。`--access basic` 表示所有者确认相关位置已启用服务端认证。`--access verified-open` 表示所有者接受持链接访问。私有标志是发布操作的确认，实际 HTTP 访问策略应按第 4 节检验。

```sh
bash scripts/deploy-nginx.sh \
  --artifact dist-private --host deploy@birthday.example.com \
  --root /var/www/birthday --version birthday-01 --private --access basic
```

确认目标后在同一命令追加 `--apply`。实际使用非 22 端口时传 `--port`。脚本先在 `releases/` 创建不公开的临时版本，再校验清单、改名并原子切换 `current`。端口、权限和网络失败时保留原 `current`。基本传输失败可能留下 `.pending-*`，由管理员确认无在途操作后处理。

手工上传可用 SFTP、SCP 或 `rsync -rt`，在开发机将构建目录内全部文件上传到服务器管理员准备的全新版本目录。服务器上用 `sha256sum -c SHA256SUMS` 校验。Linux 可以使用临时符号链接加同文件系统 `mv -Tf` 原子切换，建议用随附脚本减少输错版本目录的风险。上传与切换均需所有者对真实目标授权。

## 4. 验证实际链接

在开发机或授权客户端检查状态码与字段。将 `SITE` 设置为真实 HTTPS 入口并保留末尾 `/`。对受保护的路径用 `curl --user 用户名` 交互输入口令。

```sh
curl -I "$SITE"
curl -I "${SITE}birthday.json"
curl -I "${SITE}this-file-does-not-exist.jpg"
curl -I "${SITE}media/photos/001-thumb.jpg"
curl -sS -o /dev/null -D - -H 'Range: bytes=0-31' "${SITE}media/audio/bgm.mp3"
```

- HTTP 入口应跳转至预期 HTTPS 域名，TLS 证书链可信。页面及完整剧情的网络请求留在同源目录。
- 缺失静态文件返回 404。认证开启时，未授权页面、配置、图片、音频均应返回 401，授权后可加载。
- MP3 的 MIME 为 `audio/mpeg`。M4A 为 `audio/mp4`。存在音轨时 Range 应返回 206 和正确的 `Content-Range`。校验实际文件名和发布配置中的音轨路径。
- 登录状态下检查响应头。私有入口和素材采用 `Cache-Control: private, no-store`，资源类型与文件一致。验证 `nosniff`、`no-referrer` 和 `noindex, nofollow`。
- 发布切换后，正在使用旧页面的浏览器可能仍请求旧哈希 JS。私人站点让接收者刷新并重新开始。公开演示可以在切换前按同一访问策略保留所需旧哈希资源并重新生成清单，完成验证再切换。

## 5. 微信发送前验收

使用自己的 iOS 和 Android 微信聊天窗口点击真实 HTTPS 链接。检查独立域名或子路径、首次认证、冷启动、六幕、拖动和点图、蜡烛、开盒、长信滚动、声音设置、前后台与旋转。用普通性能手机看帧率和交互，安装设置若有低电量模式也检查一次。

确认真实昵称、照片、情书、签名和音频后再发送。给对方的消息只需分享验证过的链接。分享预览保持通用标题，避免出现私照、昵称和认证凭据。必要时以已测试的外部浏览器作为备选入口。

## 6. 回滚

查看版本或核验指定版本时，`--query` 明确允许脚本读远端状态。以下命令从开发机执行。

```sh
bash scripts/rollback-nginx.sh --host deploy@birthday.example.com \
  --root /var/www/birthday --list --query
bash scripts/rollback-nginx.sh --host deploy@birthday.example.com \
  --root /var/www/birthday --version birthday-01 --query
```

确认版本后使用 `--version birthday-01 --apply` 切换。保留至少一个已验证旧版。回滚只切换指针，随后重复第 4 和第 5 节。若 Nginx 配置本身需要回滚，先恢复经所有者批准的配置，服务器上再次运行 `nginx -t` 并 reload。

## 7. 故障排查

| 症状 | 检查方式 |
|---|---|
| 页面打开，脚本或照片返回 404 | 在开发机查看 `birthday-release.json` 的 `base`。在服务器核对 `readlink /var/www/birthday/current`、子路径挂载和 Nginx worker 的目录读取权限。 |
| 资源返回 HTML 或无法播放 | 在开发机用第 4 节命令查看状态码、MIME 和 `Content-Range`。在服务器确认生日站点使用随附 MIME 表，缺失资源走静态 404。 |
| 资源返回 401 或反复要求登录 | 在开发机对 JSON、照片和音频分别测试有无凭据的响应。在服务器检查 Basic Auth 文件路径和权限。微信中的登录交互以两类真机结果为准。 |
| HTTPS 证书错误或跳错站点 | 在开发机运行 `curl -Iv "$SITE"` 检查证书与跳转，在服务器运行 `nginx -t` 并确认该域名命中正确的虚拟主机和完整证书链。 |
| 发布后页面仍使用旧资源 | 在服务器核对 `current`，在开发机检查目标响应的 `Cache-Control`，并从入口重新载入。版本异常时按第 6 节回滚。 |

## 8. 本地复验

开发机有 Nginx、FFmpeg、ffprobe 和 htpasswd 时，可用隔离端口和合成素材执行下述验证。可为 `NGINX_BIN` 设置本地二进制的绝对路径。

```sh
PW_CHANNEL=chrome npm run test:deploy
```

验证脚本检查无图私有构建拒绝、私有预览、根路径和子路径构建、产物隔离、版本切换、Basic Auth、MIME、Range、重定向、安全头及生产浏览器六幕。它使用回环 HTTP 验证静态配置和 HTTPS 跳转的目标头。真实 HTTPS 证书和微信域名可达性使用实际服务器由所有者验收。
