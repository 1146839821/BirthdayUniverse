# Nginx 示例

- `birthday.conf.example` 放在 `http {}` 作用域中的站点配置目录。替换域名、发布根、完整证书链和私钥文件路径。HTTP 入口用固定的正式域名返回 `308`。静态服务从 `current` 读取。
- `birthday-subpath.conf.example` 放进已有域名的 HTTPS `server {}`。部署构建的 `base` 必须等于 `/birthday/`。建立 `/var/www/birthday-mount/birthday` 到发布根 `current` 的链接。检查是否已有 `/birthday` 的精确或前缀规则以及 HTTPS 虚拟主机。
- 将 `birthday-mime.conf` 安装到 `/etc/nginx/snippets/`，或更改样例中的 include 路径。该表将 `.m4a` 映射到 `audio/mp4`，`.mp3` 映射到 `audio/mpeg`。静态模块处理 `Range`。
- 静态目录和每级父目录需要对运行 Nginx 的帐号可遍历，产物需要可读。发布帐号需要写入专用 `releases/`，认证文件由管理员维护。检查现有 `disable_symlinks`、SELinux 或 AppArmor 策略。
- 默认响应使用 `Cache-Control: private, no-store`，并添加反嗅探、禁止 Referrer 和爬虫索引头。默认关闭本路径的访问日志。服务错误日志也要按所有者隐私政策限制权限和保留期。
- Nginx 的 `add_header` 在子作用域新增头时通常覆盖父级继承。修改缓存策略时核对父站点头与本站头，避免同一响应重复发送冲突的缓存值。公开演示可让入口及未哈希 JSON 使用 `no-cache`，将哈希 JS/CSS 单独设为长期 `immutable`。私人素材始终保留 `private, no-store`。
- 启用 Basic Auth 时，将两行注释一起解除。创建密码文件时交互输入，文件放在 Web 根之外，Nginx worker 具备读权限。HTML、配置、照片、录音和 JS 均由同一 `location` 保护。

Debian/Ubuntu 的软件包通常提供 `apt install nginx apache2-utils`，RHEL 系通常提供 `dnf install nginx httpd-tools`。使用现有环境的软件包管理、站点目录、SELinux 策略和证书续期方式。macOS 本地验证可用 `brew install nginx` 或工作区隔离源码构建。

先运行服务器上的 `nginx -t`。使用 systemd 时以 `systemctl reload nginx` 加载，其他环境可用 `nginx -s reload`。服务器操作步骤、检查与撤回见 [部署手册](../../docs/DEPLOYMENT.md)。
