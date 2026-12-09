# dsh-chat-qa-outline

DeepSeek Harness 的会话问答目录：在右侧栏逐轮列出本次会话的完整提问与回答，可搜索、可复制、可导出 Markdown。

A Q&A outline for DeepSeek Harness: every turn's full question and answer in the right Sidebar, searchable and copyable.

![问答目录图标](./icon.svg)

## 安装 / Install

```sh
dsh plugin add dsh-chat-qa-outline
```

装到指定 profile：

```sh
dsh plugin --profile desktop add dsh-chat-qa-outline
```

也可以在 DSH 的 **插件** 面板里用 **添加插件** 装本地目录，或从插件市场一键安装。

## 使用 / Usage

1. 打开任意会话，展开右侧栏。
2. 点侧栏加号 → 在工具卡片里选「问答目录」。
3. 每轮默认收起成三行，点轮次标题展开全文；顶部搜索框按全文过滤。
4. 「复制本轮」/「复制全部」导出 Markdown。

## 数据来源 / Data source

两层：

- **轮次骨架**来自客户端已有的 `turnOutline` 会话投影（`@deepseek-ai/dsh-session-turn-outline`），所以还没加载进窗口的历史轮次也会列出；
- **正文**来自会话历史 Remote，打开面板后从日志末尾向前分页读取并折叠成「提问 + 最终回答」。

只读：不联网、不读文件、不写会话、不触发 Agent。详见 [docs/DETAIL.md](./docs/DETAIL.md)。

Reads the `turnOutline` projection for the turn skeleton and the Session history Remote for full text. Read-only: no network, no file access, no writes.

## 已知限制 / Known limits

- 一次最多读取 **400 页**日志；到上限时面板会提示「仅加载了最近 N 页」，更早的轮次退回投影预览（提问 50 字 / 回答 120 字）。
- **不提供点击定位**：DSH 未向插件开放「滚动到第 N 轮」的公开接口，点轮次是展开正文。
- 没有选中会话时右侧栏不渲染，这是右侧栏本身的规则。

## 兼容 / Compatibility

DSH `>= 0.2.1`，需要右侧栏（`ui-sidebar-right`）与 `dsh-session-turn-outline`，两者都在 0.2.x 默认装配里。

## 开发 / Development

无构建步骤：`client.js` 是浏览器模块（`window.__ModuleLoader__` 懒工厂），`index.js` 是空的 Host 半边，`cordis.patch.yml` 插入一行。

```sh
dsh plugin add <本目录绝对路径>
```

发布与上架步骤见 [docs/PUBLISH.md](./docs/PUBLISH.md)。

## License

MIT