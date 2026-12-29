![必应壁纸下载器 · Microsoft Edge · Bing Spotlight · 3840 × 2160](docs/cover.svg)

<p align="center">
  <strong><a href="https://github.com/Enoogo/bing-paper-downloader/releases/download/v1.0.0/bing-paper-downloader-1.0.0-edge.zip">下载 Edge 扩展 v1.0.0</a></strong>
  &nbsp; · &nbsp;
  <a href="https://github.com/Enoogo/bing-paper-downloader/releases/latest">发布说明</a>
  &nbsp; · &nbsp;
  <a href="https://www.bing.com/spotlight?spotlightid=DS_PicoDeLaZarza&amp;setlang=en&amp;q=View%20from%20Pico%20de%20la%20Zarza,%20Fuerteventura,%20Spain&amp;carindexpill=0&amp;carindeximg=0&amp;textorimgcar=img&amp;isfullscreen=false&amp;form=SLVFUL">打开示例壁纸</a>
</p>

在 **Bing Spotlight** 或[必应首页](https://www.bing.com/)切换到喜欢的画面，点开扩展，确认名称和路径后点击 **下载壁纸**。扩展会核对图像的实际像素，只保存 **3840 × 2160** 的 JPEG。

| 浅色面板 | 深色面板 |
| :---: | :---: |
| ![浅色面板展示自动提取的完整英文地名和保存路径](docs/popup.png) | ![深色面板随 Edge 外观切换](docs/dark.png) |

## 在 Edge 中安装

1. [下载 ZIP](https://github.com/Enoogo/bing-paper-downloader/releases/download/v1.0.0/bing-paper-downloader-1.0.0-edge.zip)，解压到准备长期保留的文件夹。
2. 在 Edge 地址栏打开 `edge://extensions/`，开启 **开发人员模式**。
3. 点击 **加载解压缩的扩展**（Load unpacked），选择直接包含 `manifest.json` 的文件夹。
4. 在 Edge 的扩展菜单里将「必应壁纸下载器」固定到工具栏。打开[示例页面](https://www.bing.com/spotlight?spotlightid=DS_PicoDeLaZarza&ensearch=0&setlang=en&q=View%20from%20Pico%20de%20la%20Zarza,%20Fuerteventura,%20Spain&carindexpill=0&carindeximg=0&textorimgcar=img&isfullscreen=false&carscrlimgv2=0&form=SLVFUL)，点击紫色山峰图标。

[微软的本地加载图解](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/getting-started/extension-sideloading)中也有对应的菜单位置。

## 把壁纸保存到指定目录

默认路径为 `D:\Files(D)\Pictures(D)\必应壁纸`。在面板里可以直接改写，下载时会记住新路径。也可以在齿轮设置里提前保存。

| 保存方式 | 第一次使用 | 之后下载 |
| --- | --- | --- |
| **Edge 文件夹授权** | 点击「选择文件夹并下载」，在系统窗口选中对应目录并允许写入 | 同一目录在授权有效期内可直接保存。更换路径或权限过期时再次确认 |
| **Windows 直存组件**（可选） | 运行解压目录中的 `windows\Install.cmd` 一次 | 按输入的本地绝对路径保存，需要时创建目录。适合经常切换文件夹的用户 |

Edge 的[下载接口](https://developer.chrome.com/docs/extensions/reference/api/downloads#type-DownloadOptions)只接受下载目录内的相对路径。扩展使用[文件系统访问 API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access)获取你选择的文件夹。**请核对盘符和父目录**，浏览器只会把所选目录的末级名称告诉扩展。如选错了同名目录，在设置中点击「忘记授权」后重新下载。

| 默认名称与路径 | 首次授权 |
| :---: | :---: |
| ![设置页可以保存文件名格式和默认路径](docs/settings.png) | ![文件夹授权窗口会显示本次文件名与路径](docs/folder.png) |

<details>
<summary>Windows 直存组件如何安装和卸载</summary>

安装脚本使用系统自带的 .NET Framework 4.x 编译 [Host.cs](windows/Host.cs)，把程序和 [host.json](windows/host.json) 放入 `%LOCALAPPDATA%\BingPaperDownloader`，并在当前用户的 Edge 下注册 [Native Messaging](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/developer-guide/native-messaging)。无需管理员权限。组件只接受本扩展发来的请求，校验 JPEG 和尺寸后写入本地固定磁盘或移动磁盘，不联网，无常驻进程。

运行 `windows\Uninstall.cmd` 可移除组件和对应的注册表项，保留已下载的图片。移除扩展本身请使用 `edge://extensions/`。

</details>

## 用画面上的标题命名

以西班牙富埃特文图拉岛的紫色山景为例，轮播栏的短标题是 *Pico de la Zarza*。扩展使用左下角的[完整标题](https://www.bing.com/search?q=View%20from%20Pico%20de%20la%20Zarza,%20Fuerteventura,%20Spain&form=SLVEXB)，生成如下文件名。

```text
View from Pico de la Zarza, Fuerteventura, Spain.jpg
```

- **只改这一张**，直接在面板的文件名框输入新名称。后缀会自动补齐。
- **每次按同一规则命名**，在设置里输入 `{title}`、`{date} - {title}` 或固定名称。日期取本地下载日，格式为 `YYYY-MM-DD`。
- **已有同名图片**，新文件会依次加上 ` (1)`、` (2)`。Windows 文件名不允许的字符会替换为下划线。

## 如何找到这张原图

提取思路参考 [ImageAssistant 图片助手](https://www.pullywood.com/ImageAssistant/) 对图片标签、CSS 背景和页面加载资源的筛选方式。

1. 找到当前画面的背景图，优先使用 Spotlight 的 `#bcg-img-url`。页面预载多张图且无法确定选择时停止下载。
2. 从 `#heading-url` 或 `form=SLVEXB` 链接中的 `q` 提取标题。根据同一图片 ID 获取原图，去掉 Spotlight 的缩略图参数。必应首页优先请求 UHD 版本。
3. 在后台解码验证尺寸，直接写入收到的 JPEG 字节。没有合格原图时，点击面板的 **信息** 图标查看原因。

## 权限与隐私

| 权限 | 用途 |
| --- | --- |
| `activeTab`、`scripting` | 打开面板时读取当前必应页面的标题和图片地址 |
| `https://*.bing.com/*` | 向必应请求选中的壁纸 |
| `storage` | 将命名规则、保存路径和待授权任务保存在本机。文件夹句柄保存在 IndexedDB |
| `nativeMessaging` | 下载时检测并调用可选的本机直存组件 |

没有统计脚本或第三方下载服务。图标来自 [Material Symbols Rounded](https://developers.google.com/fonts/docs/material_symbols)，随包离线提供，适用 [Apache 2.0](assets/Material-Symbols-LICENSE.txt)。壁纸版权归各自权利人所有，发布包不含壁纸。

<details>
<summary>开发、测试与打包</summary>

使用 Manifest V3 和原生 JavaScript。直接加载项目根目录即可调试，无需构建。单元测试使用 Node.js 22，打包使用 Python 3。Windows 集成测试另需 Pillow、Playwright、Edge 和 .NET Framework 4.x。

```powershell
npm test
python tests/native.py
python tests/browser.py
python tools/package.py
```

浏览器测试使用独立的临时配置和本地页面样本，以浏览器临时存储模拟文件夹选择。直存测试通过标准输入输出调用组件，不写注册表。发布包位于 `dist/`。

</details>
