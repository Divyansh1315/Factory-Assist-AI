/**
 * Document Parser + Markdown Converter (LangChain)
 * 
 * Uses LangChain's DocxLoader to parse DOCX documents, then converts
 * the parsed content into structured markdown for consistent chunking.
 */

import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';

// Machine type mapping from filename for metadata enrichment
const FILE_MACHINE_MAP = {
  'sop-001': { type: 'Hydraulic Press', sop: 'SOP-001', ids: ['M001', 'M002', 'M003'] },
  'hydraulic': { type: 'Hydraulic Press', sop: 'SOP-001', ids: ['M001', 'M002', 'M003'] },
  'sop-002': { type: 'CNC Machine', sop: 'SOP-002', ids: ['M004', 'M005', 'M006'] },
  'cnc': { type: 'CNC Machine', sop: 'SOP-002', ids: ['M004', 'M005', 'M006'] },
  'sop-003': { type: 'Conveyor System', sop: 'SOP-003', ids: ['M007', 'M008', 'M009'] },
  'conveyor': { type: 'Conveyor System', sop: 'SOP-003', ids: ['M007', 'M008', 'M009'] },
};

/**
 * Parse a DOCX file using LangChain-compatible approach (mammoth for HTML structure)
 * Converts to markdown preserving heading hierarchy.
 * @param {string} filePath - Path to .docx file
 * @returns {Promise<{ markdown: string, fileName: string, docMeta: Object }>}
 */
export async function parseToMarkdown(filePath) {
  const fileName = path.basename(filePath);

  // Use mammoth to convert DOCX → HTML (preserves heading structure)
  const buffer = fs.readFileSync(filePath);
  const result = await mammoth.convertToHtml({ buffer });
  const html = result.value;

  // Convert HTML to markdown
  const markdown = htmlToMarkdown(html);

  // Detect document-level metadata from filename
  const docMeta = detectDocMeta(fileName);

  return { markdown, fileName, docMeta };
}

/**
 * Convert HTML output from mammoth into clean markdown
 */
function htmlToMarkdown(html) {
  let md = html;

  // Headings
  md = md.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n');
  md = md.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n');
  md = md.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n');
  md = md.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '\n#### $1\n');

  // Bold / strong
  md = md.replace(/<(strong|b)[^>]*>(.*?)<\/(strong|b)>/gi, '**$2**');

  // Lists
  md = md.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
  md = md.replace(/<\/?(ul|ol)[^>]*>/gi, '\n');

  // Tables — convert to markdown tables
  md = convertTables(md);

  // Paragraphs
  md = md.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');

  // Line breaks
  md = md.replace(/<br\s*\/?>/gi, '\n');

  // Strip remaining tags
  md = md.replace(/<[^>]+>/g, '');

  // Decode HTML entities
  md = md.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');

  // Collapse excessive newlines
  md = md.replace(/\n{3,}/g, '\n\n');

  return md.trim();
}

/**
 * Convert HTML tables into markdown tables
 */
function convertTables(html) {
  return html.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (match, tableContent) => {
    const rows = [...tableContent.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length === 0) return '';

    let mdTable = '\n';
    rows.forEach((row, rowIndex) => {
      const cells = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map(c => c[1].replace(/<[^>]+>/g, '').trim());

      if (cells.length > 0) {
        mdTable += '| ' + cells.join(' | ') + ' |\n';
        // Add separator after header row
        if (rowIndex === 0) {
          mdTable += '| ' + cells.map(() => '---').join(' | ') + ' |\n';
        }
      }
    });
    return mdTable + '\n';
  });
}

/**
 * Detect document-level metadata from filename
 */
function detectDocMeta(fileName) {
  const lower = fileName.toLowerCase();
  for (const [key, info] of Object.entries(FILE_MACHINE_MAP)) {
    if (lower.includes(key)) {
      return {
        machineType: info.type,
        sopNumber: info.sop,
        machineIds: info.ids,
        documentType: 'SOP'
      };
    }
  }
  return { machineType: null, sopNumber: null, machineIds: [], documentType: 'Document' };
}

/**
 * Parse all DOCX files in a directory to markdown
 * @param {string} docsDir - Directory containing DOCX files
 * @returns {Promise<Array<{ markdown, fileName, docMeta }>>}
 */
export async function parseAllToMarkdown(docsDir) {
  if (!fs.existsSync(docsDir)) return [];

  const docFiles = fs.readdirSync(docsDir).filter(f => f.endsWith('.docx'));
  const results = [];

  for (const file of docFiles) {
    try {
      const parsed = await parseToMarkdown(path.join(docsDir, file));
      results.push(parsed);
      console.log(`  [VectorRAG] Parsed ${file} to markdown (${parsed.markdown.length} chars)`);
    } catch (err) {
      console.error(`  [VectorRAG] Failed to parse ${file}:`, err.message);
    }
  }

  return results;
}
