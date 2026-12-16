# DaOS Wedding

**把下面的提示词交给 Coding Agent，用自己的照片制作婚礼请柬。**

A bilingual wedding invitation you can art-direct with a coding agent. Includes a real-time garden, a photo pipeline and a self-hosted SQLite RSVP service.

![Desktop invitation in wine red, beside an illustrated lakeside terrace](docs/cover.webp)

## 制作同款 · Agent workflow

```text
请用 DaOS Wedding 帮我制作一份可以收回执的婚礼请柬。模板仓库 https://github.com/derrickyau9/daos-wedding 。先把它克隆或下载到新目录，阅读 README.md 和 AGENTS.md，用 Node.js 24 运行 npm ci 和 npm run preview，给我看样例。一次问齐缺少的新人称呼、婚期、场地、照片和风格偏好。用 npm run init 生成 private/invitation.json，只用我授权的图片，按手机和桌面构图调整焦点、配色和中英文排版。不编造经历。保留 3D 花园、Material 回执和 SQLite 数据库。运行 npm run check，用临时库验证双人回复并给我手机和桌面预览。不得提交私照、配置或宾客数据，发布前等我确认。
```

<details>
<summary>Copy the English prompt</summary>

```text
Build my wedding invitation with DaOS Wedding from https://github.com/derrickyau9/daos-wedding . Clone or download it into a new directory. Read README.md and AGENTS.md, then use Node.js 24, npm ci and npm run preview to show the demo. Ask once for any missing names, date, venue, photos and style preferences. Run npm run init to create private/invitation.json. Use only photos I approve. Art-direct focal points, colors and bilingual typography for mobile and desktop. Never invent our story. Keep the 3D garden, Material RSVP and SQLite database. Run npm run check, test a two-guest reply on a temporary database and show both previews. Keep personal photos, config and guest data out of Git. Wait for approval before publishing.
```

</details>

**先看样例 → 一次补齐资料 → 挑图与排版 → 试填回执 → 确认后发布。** [AGENTS.md](AGENTS.md) 给出每一步要改的文件和验收条件。仓库里的名字、地点和日期为虚构示例，配图是两张专为样例绘制的插画。

<p align="center">
  <img width="30%" src="docs/mobile.webp" alt="中文请柬封面">
  &nbsp;
  <img width="30%" src="public/garden/portrait-path.webp" alt="3D 花径与拱门">
  &nbsp;
  <img width="30%" src="docs/reply.webp" alt="Material 婚礼回执">
</p>

### 本地看效果 · Quick start

安装 Node.js 24，使用 npm。无须注册第三方数据库或图床。

```sh
git clone https://github.com/derrickyau9/daos-wedding.git
cd daos-wedding
npm ci
npm run preview
```

打开 [中文](http://127.0.0.1:4173/?lang=zh) 或 [English](http://127.0.0.1:4173/?lang=en)。不带参数时跟随浏览器语言。用 `#garden`、`#gallery`、`#venue`、`#rsvp` 直达各节。预览会启动真实的本机数据库，自动化测试使用独立临时库。

**English quick start** · Run the commands above, then `npm run init`. Edit `private/invitation.json`, put your photos in `private/photos/` and reference them as `photos/filename.jpg`. Run `npm run check` after edits and refresh the running preview. Keep the data directory on persistent storage and use `npm start` to serve the built site with the reply API.

### 换成自己的照片

```sh
npm run init
```

命令会建立 **private/invitation.json** 和 **private/photos/**，重复执行会保留已有设置。以 [示例配置](invitation.example.json) 为准。修改后运行 `npm run check` 并刷新页面。

| 字段 | 如何调整 |
| --- | --- |
| `names` | 两个显示名，中文或英文均可 |
| `date`, `time` | 场地当地日期 YYYY-MM-DD 和 24 小时制 HH:mm。时间留空显示待定 |
| `venue`, `address`, `message` | 各提供 `zh`、`en`。正文用 `\n` 控制换行 |
| `mapUrl` | 可选的 HTTPS 导航链接，空值隐藏入口 |
| `theme` | `wine` 酒红、`ink` 墨黑、`marine` 海蓝，封面与回执同步 |
| `garden` | `true` 开启花径和婚戒，`false` 直接进入相册 |
| `images` | 1–24 张。首张为封面，余下按顺序排入相册。点图放大，可左右滑动或按方向键 |
| `focus` | 水平和垂直百分比，左上为 [0,0]，居中为 [50,50]。头像靠右上时可试 [70,30] |

例如把 `ceremony.jpg` 放在 `private/photos/`，替换 `images` 中的一项。

```json
{
  "src": "photos/ceremony.jpg",
  "alt": { "zh": "花园里的白色长桌", "en": "A long table set in the garden" },
  "focus": [48, 35]
}
```

建议封面采用 4∶5 竖图，将主体留在中央。上传前可在本地尝试不同构图。只读取配置列出的 JPEG、PNG、WebP、AVIF。Sharp 会校正方向、缩放和去除 EXIF，生成两档 WebP。原片、回执库和个人配置均被 Git 忽略。**发布后，所选图片的压缩版和页面文案可被访客浏览及保存。**

### 花径与对戒

![The garden, rendered from the opening camera](public/garden/wide-path.webp)
![The second camera at the ring box](public/garden/wide-rings.webp)

靠近花园时才加载 Three.js。优先使用 WebGPU，支持 WebGL 2，弱网、减少动态效果或渲染中断时切换到同场景静帧。下滑加速，点按暂停，抵达戒盒后拖动转动视角。用 `?garden=still` 检查静帧，`?garden=webgl2` 检查兼容路径。[场景源码](src/garden/) · [素材来源](public/garden/CREDITS.md)

### 回执与数据

一户 1–10 人，支持赴约、待定和缺席。每次写入用事务保存一份 `responses` 和关联的 `response_members`。客户端重试沿用同一请求编号，避免断网重发产生重复记录。

| 操作 | 说明 |
| --- | --- |
| `npm run check` | 运行配置、图片、数据库、导出和请求测试，构建并检查产物 |
| `npx playwright install chromium` 然后 `npm run test:ui` | 四种宽度，测试相册、切换语言、双人回执和提示词，截图在 `private/qa/` |
| `npm run export` | 在服务器本地导出 UTF-8 CSV，默认写入 `data/`，每户一行 |
| `npm run export -- data/guests.csv` | 指定新文件名，已有文件不会被覆盖 |
| `GET /api/health` | 检查服务是否运行 |
| `POST /api/rsvp` | 只允许写入回执。没有公开的名单查询或下载接口 |

[服务端](server/) 使用 Node.js 自带的 SQLite。默认只监听本机 `127.0.0.1:4173`。可设置 `HOST`、`PORT`、`PUBLIC_ORIGIN` 和 `RSVP_DATABASE_PATH`。上线时把后者指向独立持久目录，默认位置为 `data/rsvp.sqlite`。生产库与试填库请分开。

### 自托管

1. 在可信构建环境运行 `npm ci` 和 `npm run check`。确认生成的图片与文字可以对宾客公开。
2. 把 `dist/`、`server/` 和 `package.json` 放在同一目录，使用 Node.js 24 运行 `npm start`。内置服务只提供构建产物和 API。单独托管静态文件无法收取回执。
3. 将独立域名根路径经 HTTPS 反向代理至该服务，设置 `PUBLIC_ORIGIN` 为实际完整来源，在代理端按需要限流。数据库目录放在网页目录外。使用 SQLite 在线备份，发布前验证能恢复。
4. 用独立测试实例检查双人填写和导出。上线后只读检查健康接口和页面，避免向正式名单写测试记录。

[自动检查](.github/workflows/verify.yml) 只构建和测试，无发布步骤。图形与字体来源见 [Credits](docs/CREDITS.md)。

**Powered by DaOS**
