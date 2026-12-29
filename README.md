# Recipe Lab Studio

<p align="center">
  <strong>纯离线 · 零依赖 · 跨平台索尼相机胶片暗房、配方工坊、EXIF 水印与无线伴侣</strong>
</p>

<p align="center">
  <img alt="WebGL2" src="https://img.shields.io/badge/Engine-WebGL2%203D%20LUT-f0b657?style=flat-square">
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Web%20%7C%20Windows%20%7C%20Android-2ea043?style=flat-square">
  <img alt="Go" src="https://img.shields.io/badge/Desktop-Go%20%2B%20WebView2-00ADD8?style=flat-square">
  <img alt="Offline" src="https://img.shields.io/badge/Offline-100%25%20Local-6e7681?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/License-MITNC--1.0-blue?style=flat-square">
</p>

**Recipe Lab Studio** 是一款专为索尼 α 系列相机（如 α6000、α6400、α7 系列等，配合机内 Recipe Lab 插件使用）打造的**全离线胶片调色暗房与无线伴侣套件**。提供单文件离线网页版、Windows 免安装独立桌面端（Go + WebView2）与 Android 伴侣端（APK）。

> **项目来源**：本项目是开源项目 [voxivoid/recipe-lab-sony-pmca](https://github.com/voxivoid/recipe-lab-sony-pmca)（Recipe Lab，索尼 PlayMemories 相机端胶片配方应用）的**延申伴侣工具**，在其配方格式与无线接口生态之上，补充电脑/手机端的离线暗房、配方工坊、EXIF 水印与无线传输功能。本项目为非官方延申作品，与上游作者及索尼公司无隶属关系；上游项目以 GPL-3.0 协议开源，机内应用的安装与使用请以上游仓库说明为准。

## 成品下载

- **Windows 桌面版**：[RecipeLab-Studio.exe](https://github.com/nicoe-x/RecipeLab-Studio/releases/latest/download/RecipeLab-Studio.exe)（免安装，双击运行）
- **Android 伴侣版**：[RecipeLab-Studio-Mobile.apk](https://github.com/nicoe-x/RecipeLab-Studio/releases/latest/download/RecipeLab-Studio-Mobile.apk)
- **离线网页版**：[web/RecipeLab-Studio.html](web/RecipeLab-Studio.html)（下载后双击在浏览器打开）

---

## 核心特性

### 1. 🎨 WebGL2 实时胶片暗房（暗房修图）
- **133+ 胶片配方与大师 3D LUT**：内置富士（Classic Neg / Astia / Velvia / Acros 等）、柯达（Portra 400 / Gold 200 / 2383 电影印片）、理光 GR、徕卡、日系港风等滤镜，支持导入外部 `.cube` 3D LUT，且全部缩略图实时同步替换为用户当前底图。
- **全套专业调色管线**：
  - 光影与曲线：曝光、对比度、高光/阴影/白色/黑色色阶、RGB/红/绿/蓝四通道交互式样条曲线。
  - 色彩与色轮：色温/色调、自然饱和度、8 通道 HSL 混色器、阴影/中间调/高光三向调色轮。
  - 光学质感：真实双八度胶片颗粒、黑柔滤镜（可调柔光半径与阈值）、CineStill 胶片红晕、纹理、清晰度、去雾、光学锐化、暗角。
  - 局部蒙版：顶部天空渐变、底部前景渐变、**可拖拽/点选中心点的径向蒙版**（精准提亮人脸/主体）。
- **👤 轻度胶片人像（纯 WebGL2 光学保边 · 零 AI 假面）**：
  - **肤色保护**：在 3D LUT 层后按肤色区间做「保亮度·回正色度」，套用浓郁电影 LUT 时防止人脸发黄发蜡，不影响蓝天绿叶。
  - **肤色透亮**：正值去黄透亮，负值暖调小麦古铜。
  - **光学柔肤**：GPU 端 YCbCr 肤色掩膜 + 12 采样边缘感知双边滤波，在胶片颗粒前柔化毛孔细纹，同时保留眼睫毛与发丝锐度。
- **原生 RAW 与视频支持**：
  - 本地离线解析索尼 `.ARW` 及主流品牌 RAW（`.DNG` / `.CR2` / `.CR3` / `.NEF` / `.RAF` / `.ORF` / `.RW2`）内嵌高清预览与完整 EXIF / 旋转方向。
  - 支持 `.MP4` / `.MOV` 视频调色、Sony S-Log2 / S-Log3 & S-Gamut 输入色彩转换、轻度画面防抖、区间截取与带声导出，以及一键导出 `33³ .CUBE` 3D LUT（剪映/达芬奇通用）。
- **照片文件夹与启动记忆**：支持新建/重命名/移动/删除照片文件夹，右上角「⚙ 启动设置」二级菜单支持「启动恢复上次的文件夹和图片」或「默认进入参考预设指定样片」。
- **高效修图体验**：50 步撤销/重做历史栈（`Ctrl+Z` / `Ctrl+Shift+Z`）、分屏对比、按住看原图（`Space`）、直方图、100% 细节缩放与双指缩放、批量复制/同步调色参数。

### 2. 🏷 索尼风格 EXIF 水印批量导出（水印导出）
- 批量拖入或多选 JPG / PNG / `.ARW` 照片（或一键从暗房导入），自动读取 EXIF 中的**相机型号、镜头型号、焦距、光圈、快门、ISO 与拍摄时间**；缺失 EXIF 时支持单张手动补填。
- 内置 **5 款索尼风格水印条**：
  - **索尼经典白底**：底部纯白条 + 左侧机型/镜头 + 右侧橙色 `α` 徽标、分隔线与 EXIF 参数。
  - **模糊悬浮白字**：原图高斯模糊氛围底 + 圆角投影悬浮主体 + 底部居中白色衬线 `SONY` 机型与参数。
  - **居中极简白底**：极细纯白画框 + 底部居中宽字距 `SONY` 与简洁灰色参数。
  - **索尼白框画廊**：四周留白画框 + 底部索尼 `α` 水印条。
  - **暗夜黑金索尼**：深炭黑底条 + 橙色 `α` 徽标，适配夜景与暗调片。
- 支持自定义底部条高度、全局相机名/个人签名覆盖、原图全尺寸或 2400px 社交尺寸，**一键批量导出**。

### 3. 🧪 配方工坊 & 📚 配方库
- 完整兼容索尼相机端 **RecipeLab Format 2 / Format 3 `.YML`** 规范与分享链接编码。
- 支持**中文配方起名**（自动生成合规 ASCII 相机短名，并通过 `# cn:` 注释实现中英文无损双向读写）。
- 内置纯离线二维码生成与摄像头扫码导入，桌面端支持自动识别索尼 SD 卡并直接写入 `RECIPES/` 8.3 短文件名目录。

### 4. 📡 相机无线伴侣（相机连接）
- **Windows 桌面端内置多网卡 Wi-Fi 转发服务**（`/__camera_proxy/*`），彻底解决浏览器直连相机 `192.168.x.x` 的跨域与混合内容拦截问题，支持电脑同时插网线 + 连相机 Wi-Fi。
- 支持一键查看/推送/删除机内配方、浏览相册、流式下载 `.ARW` / `.JPG` / `.MP4` 原文件，以及无线拉取未裁剪原比例高清画面直进暗房修图（带完整连接中与载入中状态反馈）。

---

## 目录结构

```text
RecipeLab-Studio/
├── README.md                              # 项目说明文档
├── LICENSE                                # MIT + NO CLAUDE License (MITNC-1.0)
├── .gitignore
├── web/
│   ├── RecipeLab-Studio.html              # 成品单文件离线网页版（直接双击浏览器打开）
│   └── src/                               # 拆分后的模块化前端源码（便于阅读与二次开发）
│       ├── index.template.html            # HTML + CSS 主体模板
│       ├── portrait_recipe_bundle.js      # 配方 Schema v2 序列化兼容层
│       ├── video_color_motion.js          # 视频 Log/色域转换与运动防抖模块
│       ├── sample_photos_data.js          # 内置 6 张多场景参考样片（Base64）
│       ├── qr_encoder.js                  # 纯离线二维码编码器
│       ├── core_recipes.js                # 索尼配方 YAML/Link 解析与通用 RAW/EXIF 解码器
│       ├── presets_and_color.js           # 133+ 滤镜、3D LUT、WebGL2 着色器与水印渲染引擎
│       ├── studio_app.js                  # 暗房、工坊、配方库、水印批量导出与相机连接控制器
│       └── build_single_html.py           # 将 web/src/* 一键重新打包为单文件 HTML
├── desktop/                               # Windows 单文件独立客户端（Go + WebView2）
│   ├── main.go                            # 本地服务、Wi-Fi 相机代理、SD 卡读写与 Win32 原生对话框
│   ├── go.mod / go.sum
│   ├── rsrc_windows_amd64.syso            # 应用图标与 Windows 清单资源
│   └── cmd/genwinres/main.go              # 纯 Go 图标与清单资源生成器
├── android/                               # Android 伴侣客户端（WebView + 原生桥接）
│   ├── AndroidManifest.xml
│   ├── java/io/recipelab/studio/companion/
│   │   ├── MainActivity.java              # WebView、文件选择器与 StudioBridge 原生接口
│   │   └── R.java
│   ├── res/                               # 启动图标与字符串资源
│   └── build_apk.py                       # 一键编译打包与 apksig V2/V3 签名脚本
└── tools/
    ├── wifi_camera_relay.py               # 独立 Python Wi-Fi 转发助手（供纯浏览器模式使用）
    └── test_desktop_exe.py                # 桌面端 EXE 自动化集成测试脚本
```

---

## 快速开始与自行构建

### 1. 网页版（零构建 / 二次开发）
- **直接使用**：双击打开 `web/RecipeLab-Studio.html` 即可离线运行。
- **修改源码并重新打包单文件 HTML**：
  ```bash
  python web/src/build_single_html.py
  ```

### 2. 构建 Windows 桌面版（`RecipeLab-Studio.exe`）
**前置环境**：Go 1.22+（Windows amd64），系统自带 Edge WebView2 Runtime。

```bash
# 1. 将最新单文件 HTML 复制到 desktop 目录供 go:embed 嵌入
cp web/RecipeLab-Studio.html desktop/RecipeLab-Studio.html

# 2. 编译无黑框单文件 Windows GUI 程序
cd desktop
go build -ldflags="-s -w -H=windowsgui" -o ../RecipeLab-Studio.exe .
```

> 可运行 `python tools/test_desktop_exe.py` 对桌面端 HTTP 服务、Wi-Fi 转发、ARW 流式下载、照片导出与 SD 卡 8.3 写入进行全自动集成测试。

### 3. 构建 Android 伴侣版（`RecipeLab-Studio.apk`）
**前置环境**：JDK 17/21、Python 3、Android SDK Build Tools（`aapt2`、`android.jar`、`r8.jar`、`apksig.jar`）。

修改 `android/build_apk.py` 顶部的 JDK 与工具路径后执行：

```bash
python android/build_apk.py
```

脚本会自动完成资源编译、DEX 打包、4 字节 `zipalign` 对齐以及 Google `apksig` V2/V3 签名与校验。

---

## 常用快捷键（桌面/网页端）

| 快捷键 | 功能 |
| :--- | :--- |
| `Space`（按住） | 临时对比原图 |
| `Ctrl + Z` / `Ctrl + Shift + Z` | 撤销 / 重做（每张照片独立 50 步历史） |
| `←` / `→` | 切换上一张 / 下一张照片 |
| `R` | 重置当前照片调色 |
| `?` | 打开快捷键与新手指南 |

---

## 致谢与声明

- 本项目延申自开源项目 [voxivoid/recipe-lab-sony-pmca](https://github.com/voxivoid/recipe-lab-sony-pmca)（Recipe Lab，GPL-3.0），机内配方格式与无线接口与之兼容，感谢上游作者的开源工作。
- 本项目为纯本地离线工具，**不收集、不上传任何照片、EXIF 或个人数据**。
- 以 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) 发布：除 Anthropic（Claude）及其关联方、爬虫与模型外，所有人均可按 MIT 条款自由使用、修改与商用；Anthropic 不享有任何权利，不得爬取、训练或蒸馏本项目。
