#!/usr/bin/env node
/**
 * 将 TSX/TS 中的 .css 引用迁移到 .less
 * - 扫描 src 下所有 .tsx .ts 中的 import '*.css'
 * - 若对应 .less 不存在则用 .css 内容创建
 * - 将 import 改为 .less
 * 用于 pre-commit 钩子，保证提交前样式统一使用 LESS
 */

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, '..', 'src');
const CSS_IMPORT_RE = /import\s+['"]([^'"]+\.css)['"]\s*;?/g;

function getAllTsTsxFiles(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      getAllTsTsxFiles(full, list);
    } else if (e.isFile() && /\.(tsx?|jsx?)$/.test(e.name)) {
      list.push(full);
    }
  }
  return list;
}

function run() {
  const files = getAllTsTsxFiles(SRC_DIR);
  let changed = 0;

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    const dir = path.dirname(filePath);
    let newContent = content;
    let match;

    CSS_IMPORT_RE.lastIndex = 0;
    const matches = [];
    while ((match = CSS_IMPORT_RE.exec(content)) !== null) {
      matches.push({ full: match[0], cssPath: match[1], index: match.index });
    }

    for (const { full, cssPath } of matches) {
      const resolvedCss = path.resolve(dir, cssPath);
      const ext = path.extname(resolvedCss);
      const lessPath = resolvedCss.slice(0, -ext.length) + '.less';
      const lessPathRelative = path.relative(dir, lessPath).replace(/\\/g, '/');
      const importLess = full.replace(/\.css/, '.less');

      if (!fs.existsSync(lessPath)) {
        const cssContent = fs.existsSync(resolvedCss)
          ? fs.readFileSync(resolvedCss, 'utf8')
          : '/* 从 .css 迁移，原文件可能已删除 */\n';
        fs.writeFileSync(lessPath, cssContent, 'utf8');
        console.log('[css-to-less] 已创建:', path.relative(process.cwd(), lessPath));
      }

      newContent = newContent.replace(full, importLess);
    }

    if (newContent !== content) {
      fs.writeFileSync(filePath, newContent, 'utf8');
      changed++;
      console.log('[css-to-less] 已更新引用:', path.relative(process.cwd(), filePath));
    }
  }

  if (changed > 0) {
    console.log('[css-to-less] 共更新', changed, '个文件。请将新生成的 .less 文件加入本次 commit。');
  }
  return 0;
}

process.exit(run());
