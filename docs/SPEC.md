# 灵感笔记小程序开发规格说明

## 背景与目标
- **项目背景**：打造一个基于 uni-app 的跨平台灵感记录小程序，帮助用户随时随地记录灵感，并与服务器实时同步，支持文字与语音两种输入方式。
- **主要目标**：
  1. 提供流畅的文字笔记创建体验。
  2. 支持语音录制与上传，生成语音笔记。
  3. 通过网络请求与实时通道，将本地操作与服务器数据保持同步。
  4. 提供一个简单易部署的 Node.js 服务端，实现笔记的持久化存储与实时推送。

## 功能范围
### 客户端（uni-app）
1. **笔记展示**：按时间倒序展示笔记列表，支持文字内容、语音播放以及可选的语音转写文本。
2. **文字笔记**：用户输入文字后提交，自动同步到服务器。
3. **语音笔记**：
   - 使用 `uni.getRecorderManager` 录音。
   - 录音完成后自动上传音频文件到服务器。
   - 支持录音状态提示与错误反馈。
4. **实时同步**：
   - 首次进入页面加载服务器笔记。
   - 通过 WebSocket 监听服务器推送，实时刷新列表。
5. **用户体验**：
   - 基础的加载状态与错误提示。
   - 音频可直接播放。

### 服务端（Node.js）
1. **REST API**：
   - `GET /notes`：返回所有笔记。
   - `POST /notes`：支持接收文字或语音类型的笔记；语音文件通过 multipart 上传。
   - `PUT /notes/:id`：更新笔记内容或转写文本。
   - `DELETE /notes/:id`：删除笔记与相关音频文件。
2. **实时推送**：
   - 使用 WebSocket，将笔记列表变更推送给所有已连接的客户端。
3. **存储**：
   - 将笔记数据持久化到 `data/notes.json`。
   - 语音文件保存在 `uploads/` 目录。
4. **安全性与可靠性**：
   - 基础的请求体验证与输入校验（必填字段、文件大小限制等）。
   - 保障文件夹存在、异常捕获与错误响应。

## 架构设计
```
uni-app 客户端
    ├─ 文字录入/语音录制
    ├─ HTTP 同步（uni.request / uni.uploadFile）
    └─ WebSocket 通道（uni.connectSocket）

Node.js 服务端
    ├─ Express REST API
    ├─ ws WebSocket 推送
    ├─ Multer 处理音频上传
    └─ 文件系统存储（notes.json + uploads/）
```

- WebSocket 统一向客户端推送 `{ type: 'notes', payload: [...] }`。
- 客户端收到推送后刷新本地列表，避免重复请求。

## 数据结构
```ts
interface Note {
  id: string;
  type: 'text' | 'audio';
  content?: string;          // type === 'text'
  audioUrl?: string;         // type === 'audio'
  transcript?: string;       // 可选语音转写
  createdAt: string;         // ISO 字符串
  updatedAt: string;
}
```

## 关键流程
1. **文字笔记创建**：
   - 输入框提交 -> `POST /notes` -> 成功后等待 WebSocket 推送或直接刷新。
2. **语音笔记创建**：
   - 录音 -> 结束 -> `uni.uploadFile` 上传音频 -> 服务器保存文件并写入 notes.json -> 推送实时更新。
3. **实时同步**：
   - 客户端在 `onLoad` 时建立 WebSocket。
   - 服务端在数据变更后调用 `broadcastNotes()` 推送。

## 非功能性要求
- 代码结构清晰，易于二次开发。
- 提供启动说明（README 更新）。
- 使用 `.gitignore` 忽略构建产物与依赖目录。

## 里程碑计划
1. **规格阶段**（当前）：完成需求分析与设计文档。
2. **实现阶段**：
   - 初始化项目结构与配置。
   - 完成服务端 API 与实时推送。
   - 实现客户端页面与交互。
3. **验证阶段**：本地运行自检（如 `npm run check` 等），确保主要流程无语法错误。
4. **交付阶段**：整理 README，提交代码与 PR 说明。
