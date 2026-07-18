/* ============================================
   app.js — 应用主控制器
   串联 cleaner / renderer / clipboard / exporter / templates
   ============================================ */

const App = (function () {
  'use strict';

  /* ---- DOM 引用 ---- */
  let els = {};

  /* ---- 防抖定时器 ---- */
  let debounceTimer = null;
  const DEBOUNCE_DELAY = 150; // ms

  /* ---- 缓存 DOM 引用 ---- */
  function cacheElements() {
    els = {
      inputText: document.getElementById('input-text'),
      previewContent: document.getElementById('preview-content'),
      btnCopy: document.getElementById('btn-copy'),
      btnExportDocx: document.getElementById('btn-export-docx'),
      btnExportMd: document.getElementById('btn-export-md'),
      btnClear: document.getElementById('btn-clear'),
      aiSource: document.getElementById('ai-source'),
      templateSelect: document.getElementById('template-select'),
    };
  }

  /* ---- 检查是否所有 DOM 元素都存在 ---- */
  function checkElements() {
    const missing = Object.entries(els)
      .filter(([, el]) => !el)
      .map(([name]) => name);
    if (missing.length > 0) {
      console.warn('[App] 缺少 DOM 元素:', missing.join(', '));
      return false;
    }
    return true;
  }

  /* ===== 核心渲染管线 ===== */

  /* ---- 执行完整渲染管线 ---- */
  function runPipeline() {
    const rawText = els.inputText.value || '';

    if (!rawText.trim()) {
      // 输入为空，显示占位符
      els.previewContent.innerHTML = `
        <div class="preview-placeholder">
          <p>等待输入...</p>
          <p class="placeholder-sub">粘贴 AI 内容后将在此显示格式化预览</p>
        </div>`;
      disableButtons(true);
      return;
    }

    // 步骤 1: 检测语言（中文 vs 英文）
    detectAndApplyLanguage(rawText);

    // 步骤 2: 获取 AI 来源
    const source = els.aiSource.value;

    // 步骤 3: 清洗
    const cleanedText = Cleaner.clean(rawText, source);

    // 步骤 4: 渲染为 HTML
    const html = Renderer.render(cleanedText);

    // 步骤 5: 更新预览
    els.previewContent.innerHTML = html;

    // 步骤 6: 刷新代码高亮
    Renderer.refreshHighlight();

    // 启用按钮
    disableButtons(false);
  }

  /* ---- 检测文本语言并应用对应字体 ---- */
  function detectAndApplyLanguage(text) {
    // 统计中文字符占比
    const chineseChars = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || []).length;
    // 统计英文字母
    const englishChars = (text.match(/[a-zA-Z]/g) || []).length;
    const total = text.length;

    // 移除已添加的语言 class
    els.previewContent.classList.remove('lang-zh', 'lang-en');

    if (total === 0) return;

    const chineseRatio = chineseChars / total;
    const englishRatio = englishChars / total;

    if (chineseRatio > englishRatio && chineseRatio > 0.05) {
      els.previewContent.classList.add('lang-zh');
    } else if (englishRatio > 0.05) {
      els.previewContent.classList.add('lang-en');
    }
    // 其他情况（如标点符号为主）不加 class，使用默认字体
  }

  /* ---- 禁用/启用操作按钮 ---- */
  function disableButtons(disabled) {
    els.btnCopy.disabled = disabled;
    els.btnExportDocx.disabled = disabled;
    els.btnExportMd.disabled = disabled;
    els.btnClear.disabled = disabled;
  }

  /* ===== 事件处理 ===== */

  /* ---- 输入事件：防抖触发管线 ---- */
  function onInputChange() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runPipeline, DEBOUNCE_DELAY);
  }

  /* ---- AI 来源切换 ---- */
  function onSourceChange() {
    runPipeline();
  }

  /* ---- 模板切换 ---- */
  function onTemplateChange() {
    const templateId = els.templateSelect.value;
    Templates.applyTemplate(templateId);
    // 重新渲染管线以更新模板样式
    runPipeline();
  }

  /* ---- 复制富文本 ---- */
  async function onCopyRichText() {
    const html = els.previewContent.innerHTML;

    // 跳过占位符
    if (!html || html.includes('preview-placeholder')) {
      showToast('没有可复制的内容', 'error');
      return;
    }

    try {
      await Clipboard.copyRichText(html);
      showToast('已复制到剪贴板，可直接粘贴到 WPS', 'success');
    } catch (e) {
      console.error('[App] 复制失败:', e);
      showToast('复制失败，请手动选择后 Ctrl+C', 'error');
    }
  }

  /* ---- 导出 docx ---- */
  async function onExportDocx() {
    const html = els.previewContent.innerHTML;

    if (!html || html.includes('preview-placeholder')) {
      showToast('没有可导出的内容', 'error');
      return;
    }

    try {
      const template = Templates.getCurrentTemplate();
      await Exporter.exportAndDownload(html, template.id);
      showToast('docx 文件已下载', 'success');
    } catch (e) {
      console.error('[App] 导出失败:', e);
      showToast('导出失败：' + (e.message || '未知错误'), 'error');
    }
  }

  /* ---- 导出 Markdown ---- */
  function onExportMarkdown() {
    const rawText = els.inputText.value;

    if (!rawText || !rawText.trim()) {
      showToast('没有可导出的内容', 'error');
      return;
    }

    try {
      const cleanedText = Cleaner.clean(rawText, els.aiSource.value);
      const blob = new Blob([cleanedText], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `格式化文档_${new Date().toISOString().slice(0, 10)}.md`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Markdown 文件已下载', 'success');
    } catch (e) {
      console.error('[App] Markdown 导出失败:', e);
      showToast('导出失败', 'error');
    }
  }

  /* ---- 一键删除 ---- */
  function onClear() {
    els.inputText.value = '';
    runPipeline();
    showToast('内容已清空', 'info');
    els.inputText.focus();
  }

  /* ===== Toast 提示 ===== */

  function showToast(message, type) {
    type = type || 'info';

    // 确保容器存在
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    // 3 秒后移除
    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 3000);
  }

  /* ===== 初始化 ===== */

  function init() {
    cacheElements();

    if (!checkElements()) {
      console.error('[App] 初始化失败：缺少必要 DOM 元素');
      return;
    }

    // 初始化模板
    Templates.init();

    // 填充模板下拉选项
    els.templateSelect.innerHTML = Templates.getAllTemplates()
      .map((t) => `<option value="${t.id}">${t.name}</option>`)
      .join('');

    // 绑定事件
    els.inputText.addEventListener('input', onInputChange);
    els.aiSource.addEventListener('change', onSourceChange);
    els.templateSelect.addEventListener('change', onTemplateChange);
    els.btnCopy.addEventListener('click', onCopyRichText);
    els.btnExportDocx.addEventListener('click', onExportDocx);
    els.btnExportMd.addEventListener('click', onExportMarkdown);
    els.btnClear.addEventListener('click', onClear);

    // 支持粘贴快捷键 Ctrl+V 直接触发
    els.inputText.addEventListener('paste', function () {
      // 粘贴后延迟触发（等文本进入 textarea）
      setTimeout(onInputChange, 10);
    });

    // 等待所有异步库加载完成后刷新
    if (document.readyState === 'complete') {
      runPipeline();
    } else {
      window.addEventListener('load', runPipeline);
    }

    console.log('[App] 初始化完成');
  }

  /* ---- DOM 就绪后启动 ---- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ---- 公开 API（供调试） ---- */
  return {
    runPipeline: runPipeline,
    showToast: showToast,
  };
})();
