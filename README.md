# 西游搭档 · Windows 桌面宠物

牛大王一二和猪八布坐在键盘上，手里各拿一根小树枝。你打字时，桌宠会跟着敲键。移动鼠标时，它会抬眼看过去。

## 下载与启动

1. 在仓库的 **Releases** 页面打开最新发行版，展开 **Assets**。
2. 下载 **YIERBUBU-Windows-x64.zip**。标有 `Source code` 的压缩包供开发者查看源码。
3. 右键 ZIP，选择「全部提取」。把解压后的文件夹放在方便保留的位置，双击 **YIERBUBU-Dev.exe**。请让 `WebView2Loader.dll` 和程序保存在同一个目录。
4. 如果电脑缺少 WebView2 Runtime，请从 [Microsoft 官网](https://developer.microsoft.com/zh-cn/microsoft-edge/webview2/#download) 安装 Evergreen 运行时后重试。

本版面向 Windows 10 / 11 x64，运行时无需安装 Node.js 或 Rust。该版本未做 Windows 代码签名，请核对下载来源和发行页提供的 SHA-256 校验值。使用前请了解，桌宠会响应全局键盘和鼠标事件，用于同步敲键、视线和空闲动作。

## 试试这些互动

| 想做什么 | 怎么操作 |
| --- | --- |
| 换搭档 | 右键桌宠，选择「让布布交班」或「让一二交班」 |
| 加个餐 | 右键打开「互动」，选择「吃点啥」或「喝点啥」 |
| 看猪八布耍赖 | 让布布上班，打开「互动 → 做点啥 → 不想上班」 |
| 手动休息 | 在「做点啥」里选摸鱼、玩手机或睡觉。前三秒留给你移开鼠标，之后移动鼠标或敲键即可回到工作状态 |
| 退出 | 右键单击系统托盘里的桌宠图标，选择「退出」 |

<p align="center"><img src="docs/bubu.gif" width="390" alt="猪八布放下树枝，在地上打滚，然后回到键盘上" /></p>

## 更新和设置

这是便携开发版，保留程序名 `YIERBUBU-Dev.exe`。设置保存在 `%APPDATA%\local.yierbubu.dev\desktop.json`。换版本前先从托盘退出程序，再解压新包。本版不从上游自动下载更新，后续版本请关注此仓库的 Releases。

## 本地开发

使用 Node.js 22、npm、Rust 稳定工具链和 [Tauri 2 的 Windows 构建环境](https://v2.tauri.app/zh-cn/start/prerequisites/)。在项目根目录运行以下命令。

```powershell
npm ci
npm run tauri:dev
```

- `npm run build` 执行 TypeScript 检查并生成前端文件。
- `npm run preview:offline` 生成浏览器预览，打开 `dist/preview/index.html` 查看。浏览器预览不包含系统托盘等原生功能。
- `npm run tauri:build` 构建 Windows 桌面应用和安装程序。

## 来源与许可

本项目在 [RedIce007/YIERBUBU v0.2.0](https://github.com/RedIce007/YIERBUBU) 的基础上修改，增加了西游主题造型、树枝敲键、视线跟随、交班和互动动画。原项目的版权声明与 MIT 许可全文保留在 [LICENSE](./LICENSE) 中。

第三方依赖遵循各自的许可。角色形象、名称和图标的相关权利归相应权利人。代码许可不提供对第三方角色素材的额外授权。
