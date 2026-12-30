# 管理面板集成

配套面板基于 [CLI Proxy API Management Center v1.29.9](https://github.com/router-for-me/Cli-Proxy-API-Management-Center/commit/98adea3111c90721ad458d7c9b547376e2829b9e)。上游许可保存在 `LICENSE.management-center`。原生卡片使用 CPA 的管理客户端、额度缓存、搜索、布局和主题。

## 构建

在插件源码根目录执行以下命令。需要 Git、Bun 1.4.3、Node.js 24 和 sha256sum。

```sh
./panel/build.sh
(cd dist && sha256sum -c management.html.sha256)
```

脚本在临时目录检出固定提交，应用 `management.patch`，按锁文件安装依赖并运行上游测试、ESLint、TypeScript 和 Vite 构建。也可将 `PANEL_SOURCE` 指向包含该提交的本地 Git 仓库。产物为 `dist/management.html`。发行此面板时请随附上游许可。

## 部署与回退

1. 确认 CPA 的管理接口返回插件支持标记，插件已注册并启用，且渠道同步已配置。先备份正在使用的管理页面和配置。包含凭据的配置备份应限制访问，并保存在静态目录以外。
2. 在现有 `management` 下设置 `disable-auto-update-panel: true`，防止 CPA 的定时更新覆盖页面。保留其他字段。确认 CPA 已加载此设置。
3. 将产物放到当前面板文件所在目录，沿用原页面的属主和权限，核对 SHA-256 后同目录原子替换 `management.html`。默认位置为配置目录下的 `static/management.html`。如设置了 `MANAGEMENT_STATIC_PATH`，以实际路径为准。
4. 打开 `/management.html#/quota`，如已打开旧面板可强制刷新一次。登录 CPA 后可在「全部」或「插件」查看订阅，原「订阅额度」菜单也会跳到这里。直接打开独立看板仍需管理认证。
5. 升级面板时，先将补丁移植到目标官方版本、更新固定提交和版本号，再构建验证。回退时恢复原页面和之前的面板自动更新设置。保留之后新增的渠道和其他配置。

## 请求与隔离

- 读取 `GET /v8/management/plugins`，仅在当前启用的插件声明了账号路由、代次与 SHA-256 时请求固定的 v8 路径。请求携带 `X-CPA-Plugin-Generation` 和 `X-CPA-Plugin-SHA256`。反向代理需要透传这两个头、CPA 认证和响应的 `X-CPA-SUPPORT-PLUGIN`。
- 插件列表只投影允许的服务商和 16 位渠道索引。复用 CPA 的 `POST /v8/management/plugins/subscription-quota/quota`，不为此功能在浏览器读取渠道密钥、创建额外会话或嵌入独立看板。退出、换连接和页面卸载都会终止账号同步。
- 仅为当前页显示的订阅自动查询上游，避免翻页前并发查询全部渠道。同步失败会提示，其他提供商的额度仍可使用。金额、周期和重置时间以服务商实际提供的数据为准。

## 隔离浏览器回归测试

需要 Linux amd64 的 CPA 8.1.29、已构建的插件和配套面板、OpenSSL、Chromium 和可供 Node.js 加载的 puppeteer-core。测试使用临时 CPA、随机凭据和本地 HTTPS 模拟服务。不会连接生产 CPA。可选的 `CPA_CHECK_INTERVAL=1` 会额外等待一次自动轮询。

```sh
CHROME_BIN=/path/to/chromium CPA_CHECK_INTERVAL=1 \
  python3 scripts/smoke.py /path/to/cli-proxy-api-8.1.29 --auto --panel
```

覆盖一次登录后自动取数、桌面和手机宽度、渠道停用及恢复、原菜单跳转、退出后停止轮询。设置 `CPA_SHOTS` 为已存在的目录可保存测试截图。
