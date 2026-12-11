# 译词（YiCi）

一个轻巧的 Windows 翻译工具，带完整界面和全局快捷键查词框。

## 功能

- 主界面翻译：自动检测语言，支持 21 种语言，输入停顿后自动翻译
- 快捷查词：`Ctrl + Alt + D` 在任意软件中唤出置顶查词框，光标自动进入输入框，Esc 关闭；单击托盘图标也可以唤出
- 剪贴板翻译：复制文字后唤出查词框，自动填入并翻译
- 历史记录：搜索、删除、一键清空，数据只保存在本机
- 托盘常驻：开机自启、快速查词、主界面入口
- 翻译引擎：
  - 免费接口（默认，无需密钥）：微软翻译网页通道优先，谷歌备用
  - 微软翻译 Azure：填写订阅密钥与区域
  - OpenAI 兼容大模型：DeepSeek、通义千问、Kimi 等
- AI 快速预览：使用 AI 引擎时先显示微软免费翻译结果，再显示 AI 译文
- 关闭深度思考：对 DeepSeek、通义千问等自动关闭思考模式，加快返回
- AI 回复内容可配置：词性与多义项、同根词与词形变化、例句，支持自定义提示词
- 自动反向翻译：选英语→中文但输入中文时，自动按中文→英语翻译
- AI 翻译显示 token 消耗
- 查词框置顶开关
- 配置自动备份：升级不丢 API Key 等设置
- 深浅色主题跟随系统

## 截图

![主界面](docs/screenshot-main.png)

![查词框](docs/screenshot-search.png)

## 开发

```bash
npm install
npm run dev       # 开发模式
npm run typecheck # 类型检查
npm run build     # 构建
npm run build:win # 打包 Windows 安装包
```

技术栈：Electron + React + TypeScript，使用 electron-vite 构建，electron-builder 打包。

## 说明

- 免费接口依赖微软和谷歌的公开网页接口，不保证长期稳定；日常使用建议配置自己的 API Key。
- AI 回复内容的开关只对 AI 大模型引擎生效。
- 所有设置与历史均保存在 `%APPDATA%\yici`，不会上传。
- 系统要求：Windows 10 / Windows 11（64 位）。

## License

MIT