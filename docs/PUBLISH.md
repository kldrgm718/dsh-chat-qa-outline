# 发布清单（dsh-chat-qa-outline）

本文记录把本包发布到 npm 并发到 DSH 插件市场（awesome-dsh-plugin）的完整步骤，含作者侧发包自检。查证依据见文末来源。

## 0. 发包前自检（已满足）

| 项 | 状态 |
|---|---|
| `package.json` 的 `main` / `exports` 指向真实入口 | ✅ `./index.js`、`./client.js` |
| `type: "module"` | ✅ |
| `files` 含入口与 `cordis.patch.yml` | ✅ 见 `pnpm pack` 清单 |
| `dsh.bundle.patch` 非空且文件存在 | ✅ `./cordis.patch.yml` |
| `dsh.client.platform` | ✅ `web` |
| LICENSE / README / 图标 | ✅ MIT、README.md、icon.svg |
| 无 dist 构建产物 | ✅ 纯 JS，用户安装时不触发构建 |

确认打包内容：

```sh
pnpm pack
```

## 1. 发布到 npm（解锁一键安装）

```sh
cd <本包目录>
npm login
npm publish
```

非 scoped 名不需要 `--access public`；如果改成 scoped 名（如 `@you/dsh-chat-qa-outline`），则必须加 `--access public`。

发布后验证：

```sh
npm view dsh-chat-qa-outline version
```

用户此时的安装命令就成立了：

```sh
dsh plugin add dsh-chat-qa-outline
```

## 2. 建 GitHub 公开仓库

- 仓库要**公开**，默认分支带 `package.json`；
- 加上 topic **`dsh-plugin`**（多个市场会按这个 topic 自动抓取并做静态校验，成本最低）；
- README 里放安装命令、功能说明、已知限制。

## 3. 收录进 awesome-dsh-plugin（市场列表的来源）

**唯一投稿渠道**是向 [awesome-dsh-plugin/awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 提 PR，新增**一个文件**：

```
data/plugins/<owner>__<repo>.yml
```

内容（把 `<owner>`、`<repo>` 换成你的 GitHub 账号和仓库名）：

```yaml
url: https://github.com/<owner>/<repo>
name: <owner>/<repo>
category: session
description:
  en: 'Session Q&A outline in the right Sidebar: every turn’s question and answer, searchable and copyable.'
  zh: '会话问答目录：右侧栏逐轮列出提问与回答，可搜索、可复制。'
```

规则要点：

- `url` 必须与仓库地址**完全一致**；`name` 是 `owner/repo`；
- 只有 `description.en` 是必填的，`zh` 可选；描述要单行、句号结尾、与代码一致，不要写营销词；
- `category` 用枚举里的 `session`（会话类归这里，不要放 `ui`）；
- **不要手工编辑 README**（两个 README 由脚本生成）；
- **一个 PR 最多 3 条**；
- 合并后站点与市场自动收录，通常一天内生效。

## 4. 收录后的验证

1. 在自己的 DSH 里打开插件市场 → 「发现」，搜索 `chat-qa-outline`；
2. 确认卡片有安装按钮（说明 npm 包被识别）；
3. 一键安装后重启 DSH；
4. 打开会话 → 右侧栏加号 → 工具卡片里选「问答目录」。

## 5. 版本更新

改完内容后，在 GitHub 仓库里**只改自己那一条** `data/plugins/<owner>__<repo>.yml`，再提一次 PR；同时 `npm publish` 新版本。改别人的条目会被拒绝。

---

## 来源

- [awesome-dsh-plugin contributing](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/4bb5f9a4ea5c591ef6de2db3ea9a74ab8b691e89/contributing.md)：`data/plugins/` 一个插件一个 YAML、字段与分类、一个 PR 最多 3 条、不要手改 README。
- dshmarket 自带说明 `README.zh.md`（本地 `~/.dsh/profiles/desktop/node_modules/dshmarket/`）：市场列表来自 awesome-dsh-plugin，站内插件无法直接上传。
- [上架 awesome-dsh-plugin 的公开约定（2026-11 版）](https://raw.githubusercontent.com/SunsetRNE/dsh-session-relay/9a80dca28543552220f14dd64ae4dec7001b30d2/docs/awesome-dsh-plugin-submission.md)：分文件、分类枚举、CI 规则。
- [上架插件市场：完整指南](https://cdn.jsdelivr.net/npm/dsh-document-view@1.1.1/docs/PUBLISHING.md)：`dsh-plugin` topic 自动抓取、npm 发布解锁一键安装、静态校验只读文件树。
- [DeepSeek Harness 官方插件要求与曝光方式](https://raw.githubusercontent.com/Srien11/dsh-sidecar/f117975a291550a3d0c193f8e7c7174e73b1d68f/docs/research/official-plugin-requirements.md)：无审核制官方商店，`dsh.bundle.patch` 是自动激活前提。