/* ============================================
   clipboard.js — WPS 兼容富文本复制
   使用 Clipboard API 写入 text/html
   ============================================ */

const Clipboard = (function () {
  'use strict';

  /* ---- WPS 兼容的 HTML 净化与样式内联 ---- */
  function prepareForWPS(htmlContent) {
    if (!htmlContent) return '';

    // 创建临时 DOM 解析 HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const body = doc.body;

    // 1. 移除所有脚本和事件属性
    const scripts = body.querySelectorAll('script, iframe, style, link');
    scripts.forEach((el) => el.remove());

    // 2. 移除空标签（只保留有内容的或 br/img/hr）
    const emptyTags = body.querySelectorAll('p:empty, div:empty, span:empty, h1:empty, h2:empty, h3:empty, h4:empty, h5:empty, h6:empty, li:empty, th:empty, td:empty');
    emptyTags.forEach((el) => {
      if (!el.querySelector('img, br, hr')) {
        el.remove();
      }
    });

    // 3. 标准化链接：去掉 target="_blank"（WPS 可能不识别）
    body.querySelectorAll('a[target]').forEach((el) => el.removeAttribute('target'));

    // 4. 表格样式内联（WPS 需要行内样式才能保留格式）
    body.querySelectorAll('table').forEach((table) => {
      table.style.cssText += 'border-collapse: collapse; width: 100%; margin: 8px 0;';
      table.querySelectorAll('th, td').forEach((cell) => {
        const currentBorder = cell.style.border || '1px solid #ccc';
        cell.style.cssText += `border: ${currentBorder}; padding: 6px 10px; text-align: left; vertical-align: top;`;
      });
    });

    // 5. 代码块样式内联
    body.querySelectorAll('pre').forEach((pre) => {
      pre.style.cssText += 'background: #f5f5f5; border: 1px solid #ddd; border-radius: 4px; padding: 12px 16px; overflow-x: auto; font-family: monospace; font-size: 13px; line-height: 1.5; margin: 8px 0;';
    });
    body.querySelectorAll('code').forEach((code) => {
      // 仅对内联代码生效，pre > code 已在上面覆盖
      if (!code.closest('pre')) {
        code.style.cssText += 'background: #f0f0f0; padding: 2px 6px; border-radius: 3px; font-family: monospace; font-size: 13px;';
      }
    });

    // 6. 块引用样式内联
    body.querySelectorAll('blockquote').forEach((bq) => {
      bq.style.cssText += 'border-left: 4px solid #4a90d9; padding: 8px 16px; margin: 8px 0; background: #f8f9fa; color: #666;';
    });

    // 7. 标题样式内联
    body.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
      const tag = heading.tagName.toLowerCase();
      const sizes = { h1: '26px', h2: '22px', h3: '18px', h4: '16px', h5: '14px', h6: '13px' };
      heading.style.cssText += `font-size: ${sizes[tag] || '16px'}; font-weight: bold; margin: 12px 0 6px; color: #1a1a1a;`;
    });

    // 8. 段落与列表样式内联
    body.querySelectorAll('p, li').forEach((el) => {
      el.style.cssText += 'line-height: 1.7; margin: 4px 0;';
    });

    return body.innerHTML;
  }

  /* ---- 检查剪贴板 API 可用性 ---- */
  function isClipboardAPIAvailable() {
    return !!(navigator.clipboard && navigator.clipboard.write);
  }

  /* ---- 备选方案：使用 execCommand ---- */
  function copyUsingExecCommand(htmlContent) {
    return new Promise((resolve, reject) => {
      try {
        // 创建一个隐藏的容器
        const container = document.createElement('div');
        container.innerHTML = htmlContent;
        container.style.cssText = 'position: fixed; left: -9999px; top: 0; width: 1px; height: 1px; overflow: hidden;';
        document.body.appendChild(container);

        // 选中内容
        const range = document.createRange();
        range.selectNodeContents(container);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);

        // 执行复制
        const success = document.execCommand('copy');
        selection.removeAllRanges();
        document.body.removeChild(container);

        if (success) {
          resolve();
        } else {
          reject(new Error('execCommand 复制失败'));
        }
      } catch (e) {
        reject(e);
      }
    });
  }

  /* ---- 主复制函数 ---- */
  async function copyRichText(htmlContent) {
    if (!htmlContent) {
      throw new Error('没有可复制的内容');
    }

    // 准备 WPS 兼容的 HTML
    const wpsHTML = prepareForWPS(htmlContent);

    // 同时写入纯文本版本作为 fallback
    const plainText = extractPlainText(htmlContent);

    // 优先使用 Clipboard API
    if (isClipboardAPIAvailable()) {
      try {
        const htmlBlob = new Blob([wpsHTML], { type: 'text/html' });
        const textBlob = new Blob([plainText], { type: 'text/plain' });
        const clipboardItem = new ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob,
        });
        await navigator.clipboard.write([clipboardItem]);
        return;
      } catch (e) {
        console.warn('[Clipboard] Clipboard API 写入失败，尝试备用方案:', e);
      }
    }

    // 备选方案
    await copyUsingExecCommand(wpsHTML);
  }

  /* ---- 提取纯文本（用于剪贴板 fallback） ---- */
  function extractPlainText(htmlContent) {
    const temp = document.createElement('div');
    temp.innerHTML = htmlContent;
    return temp.textContent || temp.innerText || '';
  }

  /* ---- 公开 API ---- */
  return {
    copyRichText: copyRichText,
    prepareForWPS: prepareForWPS,
  };
})();
