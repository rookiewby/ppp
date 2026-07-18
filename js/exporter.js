/* ============================================
   exporter.js — docx 文件导出
   封装 html-docx-js
   ============================================ */

const Exporter = (function () {
  'use strict';

  /* ---- html-docx-js 可用性检查 ---- */
  function isHtmlDocxReady() {
    return typeof htmlDocx !== 'undefined';
  }

  /* ---- 页面设置（A4 纸张，适配 WPS） ---- */
  function getPageSettings() {
    return {
      orientation: 'portrait',
      margins: {
        top: 1440,     // 1 inch in twips
        right: 1440,
        bottom: 1440,
        left: 1440,
      },
      pageWidth: 11906,   // A4 width in twips (210mm)
      pageHeight: 16838,  // A4 height in twips (297mm)
    };
  }

  /* ---- 准备导出用 HTML（内联所有样式） ---- */
  function prepareExportHTML(htmlContent, templateName) {
    if (!htmlContent) return '';

    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const body = doc.body;

    // 1. 移除交互元素
    body.querySelectorAll('script, iframe, button, input, textarea, select').forEach((el) => el.remove());

    // 2. 移除 class 和 id 属性（WPS/docre 不需要）
    body.querySelectorAll('*').forEach((el) => {
      el.removeAttribute('class');
      el.removeAttribute('id');
      el.removeAttribute('style');
    });

    // 3. 为所有文本元素添加基础样式
    const styleMap = getTemplateStyleMap(templateName);

    body.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
      const tag = heading.tagName.toLowerCase();
      const sizes = styleMap.headingSizes;
      heading.setAttribute('style',
        `font-size: ${sizes[tag] || sizes.h3}; ` +
        `font-weight: bold; ` +
        `font-family: ${styleMap.fontFamily}; ` +
        `margin: ${styleMap.headingMargin}; ` +
        `color: ${styleMap.headingColor};`
      );
    });

    body.querySelectorAll('p, li, div:not(table div)').forEach((el) => {
      if (!el.closest('table') && !el.closest('pre')) {
        el.setAttribute('style',
          `font-family: ${styleMap.fontFamily}; ` +
          `font-size: ${styleMap.fontSize}; ` +
          `line-height: ${styleMap.lineHeight}; ` +
          `margin: ${styleMap.paragraphMargin}; ` +
          `color: ${styleMap.textColor};`
        );
      }
    });

    body.querySelectorAll('table').forEach((table) => {
      table.setAttribute('style',
        'border-collapse: collapse; width: 100%; margin: 8pt 0;'
      );
      table.querySelectorAll('th, td').forEach((cell) => {
        cell.setAttribute('style',
          `border: 1pt solid ${styleMap.tableBorderColor}; ` +
          'padding: 5pt 8pt; ' +
          'text-align: left; ' +
          'vertical-align: top; ' +
          `font-family: ${styleMap.fontFamily}; ` +
          `font-size: ${styleMap.fontSize};`
        );
      });
      table.querySelectorAll('th').forEach((th) => {
        th.setAttribute('style',
          (th.getAttribute('style') || '') +
          `background-color: ${styleMap.tableHeaderBg}; ` +
          'font-weight: bold;'
        );
      });
    });

    body.querySelectorAll('pre').forEach((pre) => {
      pre.setAttribute('style',
        `background-color: ${styleMap.codeBg}; ` +
        'border: 1pt solid #ddd; ' +
        'padding: 10pt 14pt; ' +
        'font-family: monospace; ' +
        'font-size: 10pt; ' +
        'line-height: 1.5; ' +
        'margin: 8pt 0; ' +
        'white-space: pre-wrap;'
      );
    });

    body.querySelectorAll('code:not(pre code)').forEach((code) => {
      code.setAttribute('style',
        `background-color: ${styleMap.codeBg}; ` +
        'padding: 1pt 4pt; ' +
        'font-family: monospace; ' +
        'font-size: 10pt;'
      );
    });

    body.querySelectorAll('blockquote').forEach((bq) => {
      bq.setAttribute('style',
        'border-left: 3pt solid #999; ' +
        'padding: 6pt 12pt; ' +
        'margin: 8pt 0; ' +
        `color: ${styleMap.blockquoteColor}; ` +
        `font-family: ${styleMap.fontFamily}; ` +
        `font-size: ${styleMap.fontSize};`
      );
    });

    // 4. 标准化链接
    body.querySelectorAll('a').forEach((a) => {
      a.removeAttribute('target');
      a.removeAttribute('rel');
    });

    return '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>' + body.innerHTML + '</body></html>';
  }

  /* ---- 模板样式映射 ---- */
  function getTemplateStyleMap(templateName) {
    const defaults = {
      fontFamily: '"SimSun", "STSong", serif',
      fontSize: '12pt',
      lineHeight: '1.5',
      textColor: '#000000',
      headingColor: '#000000',
      headingMargin: '12pt 0 6pt',
      paragraphMargin: '4pt 0',
      tableBorderColor: '#999999',
      tableHeaderBg: '#f0f0f0',
      codeBg: '#f5f5f5',
      blockquoteColor: '#666666',
      headingSizes: { h1: '22pt', h2: '18pt', h3: '15pt', h4: '13pt', h5: '12pt', h6: '11pt' },
    };

    const templates = {
      finance: {
        ...defaults,
        fontFamily: '"SimSun", "STSong", serif',
        fontSize: '12pt',
        lineHeight: '1.5',
      },
      notes: {
        ...defaults,
        fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
        fontSize: '13pt',
        lineHeight: '1.6',
        headingColor: '#7c3aed',
        tableHeaderBg: '#f5f3ff',
        tableBorderColor: '#c084fc',
      },
      code: {
        ...defaults,
        fontFamily: '"Consolas", "Courier New", monospace',
        fontSize: '10pt',
        lineHeight: '1.4',
        codeBg: '#1e1e1e',
        paragraphMargin: '2pt 0',
        headingSizes: { h1: '20pt', h2: '16pt', h3: '14pt', h4: '12pt', h5: '11pt', h6: '10pt' },
      },
    };

    return templates[templateName] || defaults;
  }

  /* ---- 导出主函数 ---- */
  function exportDocx(htmlContent, templateName) {
    return new Promise((resolve, reject) => {
      if (!htmlContent) {
        reject(new Error('没有可导出的内容'));
        return;
      }

      if (!isHtmlDocxReady()) {
        reject(new Error('html-docx-js 库未加载，请检查网络连接'));
        return;
      }

      try {
        const exportHTML = prepareExportHTML(htmlContent, templateName || 'finance');
        const pageSettings = getPageSettings();

        // 调用 html-docx-js
        const blob = htmlDocx.asBlob(exportHTML, {
          orientation: pageSettings.orientation,
          margins: pageSettings.margins,
          pageWidth: pageSettings.pageWidth,
          pageHeight: pageSettings.pageHeight,
        });

        resolve(blob);
      } catch (e) {
        console.error('[Exporter] docx 生成失败:', e);
        reject(new Error('docx 生成失败: ' + e.message));
      }
    });
  }

  /* ---- 触发文件下载 ---- */
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || '格式化文档.docx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ---- 一键导出并下载 ---- */
  async function exportAndDownload(htmlContent, templateName) {
    const blob = await exportDocx(htmlContent, templateName);
    const timestamp = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `AI格式化文档_${timestamp}.docx`);
  }

  /* ---- 公开 API ---- */
  return {
    exportDocx: exportDocx,
    exportAndDownload: exportAndDownload,
    prepareExportHTML: prepareExportHTML,
    downloadBlob: downloadBlob,
    isReady: isHtmlDocxReady,
  };
})();
