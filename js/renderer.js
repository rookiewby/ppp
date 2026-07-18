/* ============================================
   renderer.js — Markdown 渲染引擎
   封装 marked.js + highlight.js
   ============================================ */

const Renderer = (function () {
  'use strict';

  /* ---- marked.js 可用性检查 ---- */
  function isMarkedReady() {
    return typeof marked !== 'undefined';
  }

  /* ---- highlight.js 可用性检查 ---- */
  function isHighlightReady() {
    return typeof hljs !== 'undefined';
  }

  /* ---- 配置 marked.js ---- */
  function configureMarked() {
    if (!isMarkedReady()) return false;

    marked.setOptions({
      gfm: true,           // GitHub Flavored Markdown
      breaks: true,        // 保留换行
      headerIds: true,     // 标题生成 id 锚点
      mangle: false,       // 不转义邮箱
      pedantic: false,     // 不严格模式
      silent: true,        // 不抛异常，输出错误文本
    });

    // 自定义渲染器
    const renderer = new marked.Renderer();

    // 代码块：使用 highlight.js
    renderer.code = function ({ text, lang }) {
      let highlighted;
      const language = (lang || '').toLowerCase();

      if (language && isHighlightReady()) {
        try {
          if (hljs.getLanguage(language)) {
            highlighted = hljs.highlight(text, { language }).value;
          } else {
            highlighted = hljs.highlightAuto(text).value;
          }
        } catch (e) {
          highlighted = escapeHtml(text);
        }
      } else {
        highlighted = escapeHtml(text);
      }

      const langClass = language ? ` class="language-${language}"` : '';
      return `<pre><code${langClass}>${highlighted}</code></pre>`;
    };

    // 表格：添加额外 class 方便样式控制
    renderer.table = function (header, body) {
      return `<div class="table-wrapper"><table><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
    };

    // 图片：添加懒加载
    renderer.image = function ({ href, title, text }) {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      return `<img src="${escapeAttr(href)}" alt="${escapeAttr(text)}"${titleAttr} loading="lazy">`;
    };

    // 链接：新窗口打开
    renderer.link = function ({ href, title, text }) {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      return `<a href="${escapeAttr(href)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
    };

    marked.use({ renderer });

    return true;
  }

  /* ---- HTML 转义辅助 ---- */
  function escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* ---- 渲染主函数 ---- */
  function render(markdownText) {
    if (!markdownText || typeof markdownText !== 'string') {
      return '';
    }

    // 确保 marked 已配置
    if (!configureMarked()) {
      return '<div class="error-message">marked.js 库未加载，请检查网络连接或刷新页面</div>';
    }

    try {
      const html = marked.parse(markdownText);

      // 如果 highlight.js 就绪，对非代码块内的代码也高亮（但默认 marked 已处理）
      // 这里不需要额外操作，因为自定义 renderer 已经处理了

      return html;
    } catch (e) {
      console.error('[Renderer] 渲染失败:', e);
      return `<div class="error-message">渲染出错：${escapeHtml(e.message)}</div>`;
    }
  }

  /* ---- 高亮刷新（用于异步加载后重绘） ---- */
  function refreshHighlight() {
    if (isHighlightReady()) {
      document.querySelectorAll('.preview-content pre code').forEach((block) => {
        hljs.highlightElement(block);
      });
    }
  }

  /* ---- 初始化 ---- */
  function init() {
    // 延迟配置，等待 marked.js 加载完成
    if (isMarkedReady()) {
      configureMarked();
      return true;
    }
    // 如果此时 marked 未就绪，等 DOMContentLoaded 再试
    return false;
  }

  // 尝试初始化
  init();

  /* ---- 公开 API ---- */
  return {
    render: render,
    refreshHighlight: refreshHighlight,
    init: init,
    isReady: isMarkedReady,
  };
})();
