/* ============================================
   templates.js — 三套模板切换管理
   ============================================ */

const Templates = (function () {
  'use strict';

  /* ---- 模板定义 ---- */
  const TEMPLATES = {
    finance: {
      id: 'finance',
      name: '财会论文模板',
      cssClass: 'theme-finance',
      description: '适合学术论文、财务报告（宋体/仿宋，1.5倍行距）',
    },
    notes: {
      id: 'notes',
      name: '学习笔记模板',
      cssClass: 'theme-notes',
      description: '适合个人笔记、知识整理（微软雅黑，紫色标题）',
    },
    code: {
      id: 'code',
      name: '代码展示模板',
      cssClass: 'theme-code',
      description: '适合技术文档、代码分享（等宽字体，暗色代码块）',
    },
  };

  /* ---- 当前模板 ---- */
  let currentTemplateId = 'finance';

  /* ---- 应用模板到预览区 ---- */
  function applyTemplate(templateId) {
    const previewEl = document.getElementById('preview-content');
    if (!previewEl) return false;

    // 移除所有模板 class
    Object.values(TEMPLATES).forEach((t) => {
      previewEl.classList.remove(t.cssClass);
    });

    // 添加目标模板 class
    const template = TEMPLATES[templateId];
    if (template) {
      previewEl.classList.add(template.cssClass);
      currentTemplateId = templateId;
    }

    return true;
  }

  /* ---- 获取当前模板 ID ---- */
  function getCurrentTemplateId() {
    return currentTemplateId;
  }

  /* ---- 获取当前模板信息 ---- */
  function getCurrentTemplate() {
    return TEMPLATES[currentTemplateId] || TEMPLATES.finance;
  }

  /* ---- 获取所有模板列表 ---- */
  function getAllTemplates() {
    return Object.values(TEMPLATES);
  }

  /* ---- 初始化：应用默认模板 ---- */
  function init() {
    applyTemplate('finance');
    return true;
  }

  /* ---- 公开 API ---- */
  return {
    TEMPLATES: TEMPLATES,
    applyTemplate: applyTemplate,
    getCurrentTemplateId: getCurrentTemplateId,
    getCurrentTemplate: getCurrentTemplate,
    getAllTemplates: getAllTemplates,
    init: init,
  };
})();
