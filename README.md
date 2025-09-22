# 灵感笔记小程序

基于 uni-app 的灵感笔记小程序，配套 Node.js 服务端，支持文字与语音记录，并实时同步到服务器。

## 项目结构

```
.
├── client/            # uni-app 前端代码
│   ├── App.vue
│   ├── main.js
│   ├── manifest.json
│   ├── pages.json
│   └── pages/index/   # 主页
├── server/            # Node.js 服务端
│   ├── data/          # 笔记数据存储
│   ├── index.js       # 入口
│   ├── notesStorage.js
│   └── package.json
└── docs/SPEC.md       # 规格说明文档
```

## 快速开始

### 1. 启动服务端

```bash
cd server
npm install
npm run start
```

服务默认监听 `http://localhost:3000`，同时开放 WebSocket `/ws` 用于实时推送。

### 2. 运行客户端

1. 使用 HBuilderX 或 `@dcloudio/uni-app` CLI 导入 `client` 目录。
2. 根据需要调整 `client/pages/index/index.vue` 中的 `serverHost` 地址。
3. 选择目标平台（如 微信小程序、H5、App 等）运行或打包。

客户端会：
- 加载服务器中的笔记并展示。
- 支持文字输入保存。
- 调用录音 API 录制语音并上传为语音笔记。
- 通过 WebSocket 实时接收最新笔记列表。

## 注意事项

- 语音录制依赖平台原生能力，真机体验更佳。
- 服务端会将音频文件保存到 `server/uploads/` 目录，并在笔记删除时尝试同步删除文件。
- 请确保运行环境具备文件读写权限，必要时可以在服务器上配置持久化存储。

## 开发流程

详细设计与约束请参考 [docs/SPEC.md](docs/SPEC.md)。
