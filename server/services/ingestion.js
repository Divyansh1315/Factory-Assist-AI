import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import mammoth from 'mammoth';
import { v4 as uuidv4 } from 'uuid';

/**
 * Parses an Excel file into structured JSON array
 * First row = headers, subsequent rows = data records
 * @param {string} filePath - Path to .xlsx file
 * @returns {Array<Object>} Array of objects with header keys
 */
export function parseExcel(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      console.error(`Excel file not found: ${filePath}`);
      return [];
    }

    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    // Add unique IDs if not present
    return data.map((row, index) => ({
      id: row.Machine_ID || row.machine_id || row.id || row.ID || row.Id || `row-${index + 1}`,
      ...row
    }));
  } catch (error) {
    console.error(`Error parsing Excel file ${filePath}:`, error.message);
    return [];
  }
}

/**
 * Parses a DOCX file into sections segmented by headings
 * @param {string} filePath - Path to .docx file
 * @returns {Promise<Array<{id: string, fileName: string, heading: string, content: string, sectionIndex: number}>>}
 */
export async function parseDocx(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      console.error(`DOCX file not found: ${filePath}`);
      return [];
    }

    const buffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value;
    const fileName = path.basename(filePath);

    // Segment by lines that look like headings (short, uppercase or title-case lines)
    const lines = text.split('\n');
    const sections = [];
    let currentHeading = 'Introduction';
    let currentContent = [];
    let sectionIndex = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Skip metadata/header lines (short lines with just field labels)
      const isMetadata = /^(Revision|Department|Document Number|Applicable Machines|Field|Value|SOP-MNT-\d+)$/i.test(trimmed) ||
        /^\d+\.\d+$/.test(trimmed) || // version numbers like "1.0"
        trimmed.length < 4;

      if (isMetadata) continue;

      // Detect headings: short lines (< 100 chars) that are either all-caps or end with a colon,
      // or numbered section headers
      const isHeading = (
        trimmed.length < 100 &&
        (
          trimmed === trimmed.toUpperCase() && trimmed.length > 3 ||
          /^\d+[\.\)]\s/.test(trimmed) ||
          /^[A-Z][^.!?]*:$/.test(trimmed) ||
          /^(Section|Chapter|Part|Step)\s/i.test(trimmed) ||
          /^\*\*[^*]+\*\*$/.test(trimmed)
        )
      );

      if (isHeading && currentContent.length > 0) {
        sections.push({
          id: uuidv4(),
          fileName,
          heading: currentHeading,
          content: currentContent.join('\n'),
          sectionIndex
        });
        sectionIndex++;
        currentHeading = trimmed;
        currentContent = [];
      } else if (isHeading && currentContent.length === 0) {
        currentHeading = trimmed;
      } else {
        currentContent.push(trimmed);
      }
    }

    // Push last section
    if (currentContent.length > 0) {
      sections.push({
        id: uuidv4(),
        fileName,
        heading: currentHeading,
        content: currentContent.join('\n'),
        sectionIndex
      });
    }

    // If no sections found, create one with all content
    if (sections.length === 0 && text.trim()) {
      sections.push({
        id: uuidv4(),
        fileName,
        heading: 'Document Content',
        content: text.trim(),
        sectionIndex: 0
      });
    }

    return sections;
  } catch (error) {
    console.error(`Error parsing DOCX file ${filePath}:`, error.message);
    return [];
  }
}

/**
 * Loads and parses all data files from the data directory
 * @param {string} dataDir - Path to the data directory
 * @returns {{ machines: Array, logs: Array, documents: Array }}
 */
export function loadAllData(dataDir) {
  console.log(`Loading data from: ${dataDir}`);

  // Parse Excel files
  const machinesPath = path.join(dataDir, 'machines.xlsx');
  const logsPath = path.join(dataDir, 'maintenance_logs.xlsx');

  const machines = parseExcel(machinesPath);
  const logs = parseExcel(logsPath);

  // Parse all DOCX files from Uploaded Docs
  const docsDir = path.join(dataDir, 'Uploaded Docs');
  let documents = [];

  if (fs.existsSync(docsDir)) {
    const docFiles = fs.readdirSync(docsDir).filter(f => f.endsWith('.docx'));
    // We need to handle async parsing - use sync approach for startup
    // We'll load docs asynchronously after server starts
    console.log(`Found ${docFiles.length} DOCX files to parse`);

    // Store paths for async loading
    documents = [];
    documents._pendingFiles = docFiles.map(f => path.join(docsDir, f));
  }

  return { machines, logs, documents };
}

/**
 * Asynchronously loads all DOCX documents
 * @param {string} dataDir - Path to data directory
 * @returns {Promise<Array>} Parsed document sections
 */
export async function loadDocumentsAsync(dataDir) {
  const docsDir = path.join(dataDir, 'Uploaded Docs');
  let allSections = [];

  if (fs.existsSync(docsDir)) {
    const docFiles = fs.readdirSync(docsDir).filter(f => f.endsWith('.docx'));

    for (const file of docFiles) {
      const filePath = path.join(docsDir, file);
      const sections = await parseDocx(filePath);
      allSections = allSections.concat(sections);
      console.log(`  Parsed ${file}: ${sections.length} sections`);
    }
  }

  return allSections;
}

/**
 * Adds a new document to the index
 * @param {string} filePath - Path to .docx file
 * @returns {Promise<Array>} Parsed sections from the new document
 */
export async function addDocument(filePath) {
  return await parseDocx(filePath);
}
