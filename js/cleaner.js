/* ============================================
   cleaner.js — AI 文本清洗引擎
   纯规则驱动，无需网络请求
   ============================================ */

const Cleaner = (function () {
  'use strict';

  /* ---- 零宽字符与不可见字符黑名单 ---- */
  const ZERO_WIDTH_CHARS = [
    '\u200B', // 零宽空格
    '\u200C', // 零宽非连接符
    '\u200D', // 零宽连接符
    '\u200E', // 从左到右标记
    '\u200F', // 从右到左标记
    '\uFEFF', // BOM / 零宽不换行空格
    '\u2060', // 单词连接符
    '\u2061', // 函数应用
    '\u2062', // 隐式乘法
    '\u2063', // 分隔符
    '\u2064', // 不可见加号
    '\u180E', // 蒙古语元音分隔符
    '\u00AD', // 软连字符
  ];

  /* ---- 零宽字符正则 ---- */
  const ZERO_WIDTH_RE = new RegExp('[' + ZERO_WIDTH_CHARS.join('') + ']', 'g');

  /* ---- 连续空行压缩：允许最多 1 个空行 ---- */
  function compressBlankLines(text) {
    return text.replace(/\n{3,}/g, '\n\n');
  }

  /* ---- 清理零宽和不可见字符 ---- */
  function removeZeroWidthChars(text) {
    return text.replace(ZERO_WIDTH_RE, '');
  }

  /* ---- 清理行尾多余空格 ---- */
  function trimTrailingSpaces(text) {
    return text.replace(/[ \t]+$/gm, '');
  }

  /* ---- 修复破损 Markdown 表格 ---- */
  function repairTables(text) {
    const lines = text.split('\n');
    let inTable = false;
    let tableStart = -1;
    const result = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // 检测表格行：包含 | 且不含代码块标记
      const isTableRow =
        trimmed.startsWith('|') &&
        trimmed.endsWith('|') &&
        !trimmed.startsWith('```') &&
        !trimmed.endsWith('```') &&
        (trimmed.match(/\|/g) || []).length >= 2;

      if (isTableRow) {
        if (!inTable) {
          inTable = true;
          tableStart = i;
        }

        // 修复 1: 确保每列前后有空格对齐
        let repaired = trimmed
          .replace(/\|+/g, '|')         // 合并连续 ||
          .replace(/\| /g, '| ')        // 确保 | 后有空格
          .replace(/ \|/g, ' |');       // 确保 | 前有空格

        // 修复 2: 分隔行（|---|）确保格式正确
        if (/^\|[\s\-:]+\|$/.test(repaired.replace(/\|/g, ' | '))) {
          repaired = repaired.replace(/-+/g, (match) => match.replace(/\s/g, ''));
          // 确保分隔行有正确对齐标记
          if (!repaired.includes(':') && !repaired.includes('-')) {
            repaired = repaired.replace(/\|/g, '| --- ');
          }
        }

        result.push(repaired);
      } else {
        if (inTable) {
          // 检查表格是否已结束（遇到空行）
          if (trimmed === '') {
            inTable = false;
          }
          // 非表格行但在表格内，可能是跨行内容，忽略
        }
        result.push(line);
      }
    }

    return result.join('\n');
  }

  /* ---- 修复残缺 Markdown 语法标记 ---- */
  function repairMarkdownSyntax(text) {
    let result = text;

    // 修复 1: 未闭合的加粗 ** 或 __
    const boldStars = (result.match(/\*\*/g) || []).length;
    if (boldStars % 2 !== 0) {
      result += '**';
    }
    const boldUnderscores = (result.match(/__(?![^_]*__)/g) || []).length;
    if (boldUnderscores % 2 !== 0) {
      result += '__';
    }

    // 修复 2: 未闭合的斜体 * 或 _
    const italicStars = (result.match(/(?<!\*)\*(?!\*)/g) || []).length;
    if (italicStars % 2 !== 0) {
      result += '*';
    }

    // 修复 3: 未闭合的代码块 ``````
    const codeFenceMatches = result.match(/```/g);
    if (codeFenceMatches && codeFenceMatches.length % 2 !== 0) {
      result += '\n```';
    }

    // 修复 4: 未闭合的行内代码 `
    const inlineCode = result.match(/(?<!`)`(?!`)/g);
    if (inlineCode && inlineCode.length % 2 !== 0) {
      result += '`';
    }

    return result;
  }

  /* ---- AI 平台特定清洗 ---- */
  function cleanBySource(text, source) {
    let result = text;

    switch (source) {
      case 'doubao':
        // 豆包特有：移除 █ 装饰分隔符
        result = result.replace(/[█▇▆▅▄▃▂▁]+/g, '');
        // 豆包：移除 "复制" 按钮残留文本
        result = result.replace(/^复制$/gm, '');
        break;

      case 'deepseek':
        // DeepSeek：移除 "继续生成"、"展开" 等交互残留
        result = result.replace(/^(继续生成|展开|收起|显示更多|点击展开)$/gm, '');
        // DeepSeek：移除引用标记的序号 [1] [2] 等
        result = result.replace(/\[(\d+)\]/g, '');
        break;

      case 'general':
      default:
        // 通用清洗：不做平台特定处理
        break;
    }

    return result;
  }

  /* ---- 主清洗函数 ---- */
  function clean(text, source) {
    if (!text || typeof text !== 'string') {
      return '';
    }

    let result = text;

    // 管线 1: 空行压缩
    result = compressBlankLines(result);

    // 管线 2: 零宽字符清理
    result = removeZeroWidthChars(result);

    // 管线 3: 行尾空格清理
    result = trimTrailingSpaces(result);

    // 管线 4: AI 平台特定清洗
    result = cleanBySource(result, source || 'general');

    // 管线 5: 破损表格修复
    result = repairTables(result);

    // 管线 6: 语法补全
    result = repairMarkdownSyntax(result);

    return result;
  }

  /* ---- 公开 API ---- */
  return {
    clean: clean,
    // 暴露子函数以便单步调试
    compressBlankLines: compressBlankLines,
    removeZeroWidthChars: removeZeroWidthChars,
    trimTrailingSpaces: trimTrailingSpaces,
    repairTables: repairTables,
    repairMarkdownSyntax: repairMarkdownSyntax,
    cleanBySource: cleanBySource,
  };
})();
