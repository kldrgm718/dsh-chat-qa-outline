/**
 * Browser half of the Q&A outline bundle.
 *
 * A page-type tab in the right Sidebar that lists every turn of the current
 * Session with its full question and final answer. The list skeleton comes
 * from the `turnOutline` Session projection, so turns outside the loaded
 * window are listed immediately; the text itself is read from the Session
 * history Remote on demand, page by page, and folded with the same boundary
 * rules the projection uses.
 */

window.__ModuleLoader__.load({
  id: 'dsh-chat-qa-outline',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'chatQaOutline';
    const ID = 'dsh-chat-qa-outline';
    const KIND = 'chat-qa-outline';
    /** Hard ceiling on history pages, so one enormous Session cannot stall the panel. */
    const MAX_PAGES = 400;

    const zh = {
      title: '问答目录',
      guideDescription: '逐轮查看本次会话的提问与回答',
      search: '搜索提问或回答',
      clear: '清除',
      copyAll: '复制全部',
      copy: '复制本轮',
      copied: '已复制',
      empty: '本次会话还没有轮次。',
      unavailable: '当前会话没有可用的轮次大纲。',
      noMatch: '没有匹配的轮次。',
      turn: '第 {turn} 轮',
      prompt: '提问',
      response: '回答',
      pending: '本轮还没有回答',
      none: '（空）',
      count: '共 {n} 轮',
      loading: '正在读取完整记录…',
      loadingPages: '已读取 {n} 页',
      partial: '仅加载了最近 {n} 页，更早的正文未包含',
      loadFailed: '读取完整记录失败，以下为预览',
      expand: '展开全文',
      collapse: '收起',
      previewTag: '预览',
    };

    const en = {
      title: 'Q&A outline',
      guideDescription: 'Every turn’s question and answer, side by side',
      search: 'Search questions or answers',
      clear: 'Clear',
      copyAll: 'Copy all',
      copy: 'Copy turn',
      copied: 'Copied',
      empty: 'This Session has no turns yet.',
      unavailable: 'This Session has no turn outline available.',
      noMatch: 'No turn matches.',
      turn: 'Turn {turn}',
      prompt: 'Question',
      response: 'Answer',
      pending: 'No answer in this turn yet',
      none: '(empty)',
      count: '{n} turns',
      loading: 'Reading the full history…',
      loadingPages: '{n} pages read',
      partial: 'Only the most recent {n} pages were loaded',
      loadFailed: 'Full history unavailable; previews shown',
      expand: 'Show full text',
      collapse: 'Collapse',
      previewTag: 'preview',
    };

    const CSS = `
.cqo-root{display:flex;flex-direction:column;height:100%;min-height:0;font-size:13px;line-height:1.6;color:CanvasText}
.cqo-head{flex:none;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-bottom:1px solid color-mix(in srgb,CanvasText 14%,Canvas)}
.cqo-titleRow{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.cqo-title{margin:0;font-size:14px;font-weight:600}
.cqo-count{flex:none;font-size:12px;color:color-mix(in srgb,CanvasText 60%,Canvas)}
.cqo-tools{display:flex;align-items:center;gap:6px}
.cqo-search{flex:1;min-width:0;font:inherit;color:inherit;background:color-mix(in srgb,CanvasText 6%,Canvas);border:1px solid color-mix(in srgb,CanvasText 16%,Canvas);border-radius:7px;padding:4px 8px}
.cqo-search:focus-visible{outline:2px solid LinkText;outline-offset:-1px}
.cqo-btn{flex:none;font:inherit;font-size:12px;color:inherit;background:transparent;border:1px solid color-mix(in srgb,CanvasText 16%,Canvas);border-radius:7px;padding:3px 8px;cursor:pointer}
.cqo-btn:hover{background:color-mix(in srgb,CanvasText 7%,Canvas)}
.cqo-btn:disabled{opacity:.5;cursor:default}
.cqo-status{flex:none;padding:5px 12px;font-size:12px;color:color-mix(in srgb,CanvasText 62%,Canvas);border-bottom:1px solid color-mix(in srgb,CanvasText 10%,Canvas)}
.cqo-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;margin:0;padding:6px 8px 12px;list-style:none}
.cqo-item{border:1px solid color-mix(in srgb,CanvasText 12%,Canvas);border-radius:9px;padding:8px 10px;margin-bottom:8px;background:color-mix(in srgb,CanvasText 3%,Canvas)}
.cqo-itemHead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
.cqo-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:6px;font:inherit;color:inherit;background:transparent;border:0;padding:0;cursor:pointer;text-align:left}
.cqo-toggle:hover .cqo-turn{text-decoration:underline}
.cqo-turn{font-size:12px;font-weight:600;color:color-mix(in srgb,CanvasText 78%,Canvas)}
.cqo-caret{flex:none;font-size:10px;color:color-mix(in srgb,CanvasText 50%,Canvas)}
.cqo-tag{flex:none;font-size:10px;padding:0 5px;border-radius:5px;color:color-mix(in srgb,CanvasText 60%,Canvas);background:color-mix(in srgb,CanvasText 8%,Canvas)}
.cqo-copy{padding:2px 7px}
.cqo-block{margin-top:6px}
.cqo-label{display:block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:color-mix(in srgb,CanvasText 55%,Canvas)}
.cqo-text{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;color:CanvasText}
.cqo-text.cqo-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.cqo-note{padding:16px;color:color-mix(in srgb,CanvasText 60%,Canvas)}
`;

    function GuideIcon() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false',
      }, h('path', {
        fill: 'currentColor',
        d: 'M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12.5v-9Zm2 .5v1h8V4H4Zm0 3v1h5V7H4Zm0 3v1h5v-1H4Z',
      }));
    }

    /**
     * Join a message's text blocks. Mirrors the projection's content shape but
     * keeps the text whole instead of clipping it to a preview budget.
     * @param {unknown} content - `SessionEvent` message content blocks.
     * @returns {string} the joined text, or `''` when the message carries none.
     */
    function contentText(content) {
      if (!Array.isArray(content)) return '';
      const parts = [];
      for (const block of content) {
        if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
          parts.push(block.text);
        }
      }
      return parts.join('\n').trim();
    }

    /**
     * Fold Session events into turns with full question and answer text.
     *
     * Boundary rules come from `@deepseek-ai/dsh-session-turn-outline`: a
     * `turn/start` opens a turn, the first human `user/message` is its question,
     * the newest text-bearing `assistant/message` is the answer, and `turn/end`
     * settles it.
     * @param {Array<{seq: number, type: string, data?: any}>} events - events in any order.
     * @returns {Array<{turn: number, seq: number, prompt: string, response: string}>} turns ascending.
     */
    function foldTurns(events) {
      const ordered = [...events].sort((left, right) => left.seq - right.seq);
      const turns = [];
      let current = null;
      let draft = '';
      const settle = () => {
        if (current === null) return;
        if (draft !== '') current.response = draft;
        turns.push(current);
        current = null;
        draft = '';
      };
      for (const event of ordered) {
        switch (event.type) {
          case 'turn/start': {
            const turn = event.data?.turn;
            if (typeof turn !== 'number') break;
            if (current !== null && turn <= current.turn) break;
            settle();
            current = { turn, seq: event.seq, prompt: '', response: '' };
            draft = '';
            break;
          }
          case 'user/message': {
            if (current === null) break;
            if (event.data?.source?.kind !== 'user') break;
            if (current.prompt !== '') break;
            const text = contentText(event.data?.content);
            if (text !== '') current.prompt = text;
            break;
          }
          case 'assistant/message': {
            if (current === null) break;
            const text = contentText(event.data?.message?.content);
            if (text !== '') draft = text;
            break;
          }
          case 'turn/end': {
            settle();
            break;
          }
          default:
            break;
        }
      }
      settle();
      return turns;
    }

    /**
     * Pages a Session's whole history backwards from the log end and folds it
     * into full turns. One instance serves every tab; results are cached per
     * Session so re-opening a tab does not re-page the log.
     */
    class HistoryLoader {
      constructor(remote) {
        this.remote = remote;
        this.cache = new Map();
        this.inflight = new Map();
      }

      /**
       * @param {string} sessionId - the Session whose log to read.
       * @param {AbortSignal} signal - cancels paging when the tab unmounts.
       * @param {(progress: {pages: number}) => void} [onProgress] - page counter.
       * @returns {Promise<{turns: Array<object>, truncated: boolean, pages: number}>} the fold.
       */
      load(sessionId, signal, onProgress) {
        const cached = this.cache.get(sessionId);
        if (cached !== undefined) return Promise.resolve(cached);
        const running = this.inflight.get(sessionId);
        if (running !== undefined) return running;
        const task = this.read(sessionId, signal, onProgress).then((result) => {
          this.cache.set(sessionId, result);
          return result;
        }).finally(() => { this.inflight.delete(sessionId); });
        this.inflight.set(sessionId, task);
        return task;
      }

      async read(sessionId, signal, onProgress) {
        const address = { kind: 'session', sessionId };
        const first = await this.remote.events({ address }, signal);
        if (first === null || typeof first !== 'object') throw new Error('events unavailable');
        if (first.ok !== true) throw new Error(first.error?.message ?? 'events failed');
        const page = first.value;
        let records = Array.isArray(page.records) ? [...page.records] : [];
        let hasMore = page.hasMore === true;
        let pages = 1;
        if (typeof onProgress === 'function') onProgress({ pages });
        while (hasMore && pages < MAX_PAGES && !signal.aborted) {
          const beforeSeq = records[0]?.event?.seq;
          if (beforeSeq === undefined) break;
          const next = await this.remote.page({ address, throughSeq: page.cursor, beforeSeq }, signal);
          if (next === null || typeof next !== 'object' || next.ok !== true) break;
          const value = next.value;
          const older = Array.isArray(value.records) ? value.records : [];
          records = [...older, ...records];
          hasMore = value.hasMore === true;
          pages += 1;
          if (typeof onProgress === 'function') onProgress({ pages });
        }
        const events = records
          .map((record) => record?.event)
          .filter((event) => event !== null && typeof event === 'object' && typeof event.seq === 'number');
        return { turns: foldTurns(events), truncated: hasMore, pages };
      }
    }

    /** Assigned in `apply`; the panel reads it through this closure. */
    let loader = null;

    /**
     * Render the Q&A outline of the bound Session.
     * @param props - framework-bound standard hooks and localized copy.
     * @returns the outline panel.
     */
    function Panel({ useProjection, sessionId, t }) {
      const tr = typeof t === 'function' ? t : (key) => key;
      const projected = typeof useProjection === 'function' ? useProjection('turnOutline') : undefined;
      const skeleton = React.useMemo(() => (Array.isArray(projected) ? projected : []), [projected]);
      const [full, setFull] = React.useState(null);
      const [progress, setProgress] = React.useState(null);
      const [failed, setFailed] = React.useState(false);
      const [query, setQuery] = React.useState('');
      const [expanded, setExpanded] = React.useState({});
      const [copiedKey, setCopiedKey] = React.useState(null);
      const timer = React.useRef(null);

      React.useEffect(() => {
        if (loader === null || typeof sessionId !== 'string' || sessionId === '') return undefined;
        const controller = new AbortController();
        let live = true;
        setFull(null);
        setFailed(false);
        setProgress(null);
        loader.load(sessionId, controller.signal, (next) => {
          if (live) setProgress(next);
        }).then((result) => {
          if (!live) return;
          setFull(result);
          setProgress(null);
        }).catch(() => {
          if (!live) return;
          setFailed(true);
          setProgress(null);
        });
        return () => {
          live = false;
          controller.abort();
        };
      }, [sessionId]);

      React.useEffect(() => () => {
        if (timer.current !== null) window.clearTimeout(timer.current);
      }, []);

      const rows = React.useMemo(() => {
        const byTurn = new Map();
        if (full !== null) for (const item of full.turns) byTurn.set(item.turn, item);
        const merged = skeleton.map((item) => {
          const detailed = byTurn.get(item.turn);
          if (detailed === undefined) return { ...item, full: false };
          return {
            turn: item.turn,
            seq: item.seq,
            prompt: detailed.prompt !== '' ? detailed.prompt : item.prompt,
            response: detailed.response !== '' ? detailed.response : item.response,
            full: true,
          };
        });
        if (merged.length > 0) return merged;
        return full !== null ? full.turns.map((item) => ({ ...item, full: true })) : [];
      }, [skeleton, full]);

      const items = React.useMemo(() => {
        const keyword = query.trim().toLowerCase();
        if (keyword === '') return rows;
        return rows.filter((item) => (
          (typeof item.prompt === 'string' && item.prompt.toLowerCase().includes(keyword))
          || (typeof item.response === 'string' && item.response.toLowerCase().includes(keyword))
        ));
      }, [rows, query]);

      const copy = React.useCallback(async (text, key) => {
        try {
          await navigator.clipboard.writeText(text);
          setCopiedKey(key);
          if (timer.current !== null) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setCopiedKey(null), 1500);
        } catch {
          /* 剪贴板不可用时保持静默：面板本身仍是只读展示 */
        }
      }, []);

      const turnMarkdown = (item) => {
        const prompt = item.prompt === '' || item.prompt === undefined ? tr('none') : item.prompt;
        const response = item.response === '' || item.response === undefined ? tr('pending') : item.response;
        return `## ${tr('turn', { turn: item.turn })}\n\n**${tr('prompt')}**\n\n${prompt}\n\n**${tr('response')}**\n\n${response}`;
      };

      const status = (() => {
        if (progress !== null) {
          return progress.pages > 1 ? tr('loadingPages', { n: progress.pages }) : tr('loading');
        }
        if (failed) return tr('loadFailed');
        if (full !== null && full.truncated) return tr('partial', { n: full.pages });
        return null;
      })();

      const header = h('header', { className: 'cqo-head' },
        h('div', { className: 'cqo-titleRow' },
          h('h2', { className: 'cqo-title' }, tr('title')),
          h('span', { className: 'cqo-count' }, tr('count', { n: rows.length })),
        ),
        h('div', { className: 'cqo-tools' },
          h('input', {
            className: 'cqo-search',
            type: 'search',
            value: query,
            placeholder: tr('search'),
            'aria-label': tr('search'),
            onChange: (event) => setQuery(event.target.value),
          }),
          query === '' ? null : h('button', {
            className: 'cqo-btn', type: 'button', onClick: () => setQuery(''),
          }, tr('clear')),
          h('button', {
            className: 'cqo-btn',
            type: 'button',
            disabled: rows.length === 0,
            onClick: () => copy(rows.map(turnMarkdown).join('\n\n'), 'all'),
          }, copiedKey === 'all' ? tr('copied') : tr('copyAll')),
        ),
      );

      const body = (() => {
        if (rows.length === 0) {
          return h('p', { className: 'cqo-note' }, tr(projected === undefined && full === null ? 'unavailable' : 'empty'));
        }
        if (items.length === 0) return h('p', { className: 'cqo-note' }, tr('noMatch'));
        return h('ol', { className: 'cqo-list' }, items.map((item) => {
          const isOpen = expanded[item.turn] === true;
          const clamp = isOpen ? 'cqo-text' : 'cqo-text cqo-clamp';
          return h('li', { className: 'cqo-item', key: item.turn },
            h('div', { className: 'cqo-itemHead' },
              h('button', {
                className: 'cqo-toggle',
                type: 'button',
                'aria-expanded': isOpen,
                title: isOpen ? tr('collapse') : tr('expand'),
                onClick: () => setExpanded((previous) => ({ ...previous, [item.turn]: previous[item.turn] !== true })),
              },
              h('span', { className: 'cqo-caret' }, isOpen ? '▾' : '▸'),
              h('span', { className: 'cqo-turn' }, tr('turn', { turn: item.turn })),
              item.full ? null : h('span', { className: 'cqo-tag' }, tr('previewTag')),
              ),
              h('button', {
                className: 'cqo-btn cqo-copy',
                type: 'button',
                onClick: () => copy(turnMarkdown(item), item.turn),
              }, copiedKey === item.turn ? tr('copied') : tr('copy')),
            ),
            h('div', { className: 'cqo-block' },
              h('span', { className: 'cqo-label' }, tr('prompt')),
              h('p', { className: clamp }, item.prompt === '' || item.prompt === undefined ? tr('none') : item.prompt),
            ),
            h('div', { className: 'cqo-block' },
              h('span', { className: 'cqo-label' }, tr('response')),
              h('p', { className: clamp }, item.response === '' || item.response === undefined ? tr('pending') : item.response),
            ),
          );
        }));
      })();

      return h('div', { className: 'cqo-root' },
        h('style', null, CSS),
        header,
        status === null ? null : h('div', { className: 'cqo-status', role: 'status' }, status),
        body,
      );
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'remote', 'remote.session'],
      apply(ctx) {
        if (ctx.remote !== undefined && ctx.remote.session !== undefined) {
          loader = new HistoryLoader(ctx.remote.session);
        }
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'chat-qa-outline: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID,
          kind: KIND,
          title: () => t('title'),
          guide: [{
            id: ID,
            title: () => t('title'),
            description: () => t('guideDescription'),
            icon: GuideIcon,
          }],
        }), 'chat-qa-outline: sidebar tab type');
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: ID,
          locale: NS,
        }, Panel));
      },
    };
  },
});