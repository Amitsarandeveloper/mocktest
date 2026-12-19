/**
 * Table detector: parses HTML and returns every <table> element as a
 * normalized grid of cell text strings.
 *
 * Pure TypeScript implementation (works in Node.js API routes and browsers)
 * with full support for rowspan/colspan (merged cells) and HTML entities.
 */

export interface Cell {
  row: number;
  col: number;
  text: string;
  rowspan: number;
  colspan: number;
}

export interface TableGrid {
  rows: number;
  cols: number;
  grid: string[][]; // grid[row][col] = text (empty if not present)
  rawCells: Cell[];
}

interface ParsedCell {
  text: string;
  rowspan: number;
  colspan: number;
}

function trimText(t: string): string {
  return t
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\f\v\u00A0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function htmlToCellText(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|tr)>/gi, "\n");
  const stripped = withBreaks.replace(/<[^>]+>/g, "");
  return trimText(decodeHtmlEntities(stripped));
}

function readAttrInt(attrs: string, name: string, fallback: number): number {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = attrs.match(re);
  if (!match) return fallback;
  const raw = match[1] ?? match[2] ?? match[3] ?? "";
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

/**
 * Extract top-level balanced tag blocks (e.g. <table>...</table>) while
 * avoiding partial matches when the same tag name is nested inside.
 */
function extractTagBlocks(html: string, tagName: string): string[] {
  const blocks: string[] = [];
  const tokenRe = new RegExp(`<(\/?)${tagName}\\b[^>]*>`, "gi");
  let depth = 0;
  let startIdx = -1;

  for (const match of html.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    const isClosing = match[1] === "/";
    if (!isClosing) {
      if (depth === 0) startIdx = idx;
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0 && startIdx !== -1) {
        blocks.push(html.slice(startIdx, idx + match[0].length));
        startIdx = -1;
      }
    }
  }
  return blocks;
}

function parseRowCells(rowHtml: string): ParsedCell[] {
  const cells: ParsedCell[] = [];
  const cellRe = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const match of rowHtml.matchAll(cellRe)) {
    const attrs = match[2] || "";
    const inner = match[3] || "";
    cells.push({
      text: htmlToCellText(inner),
      colspan: readAttrInt(attrs, "colspan", 1),
      rowspan: readAttrInt(attrs, "rowspan", 1),
    });
  }
  return cells;
}

function parseTableHtml(tableHtml: string): TableGrid | null {
  const inner = tableHtml.replace(/^<table\b[^>]*>/i, "").replace(/<\/table>$/i, "");
  const rowBlocks = extractTagBlocks(inner, "tr");
  if (rowBlocks.length === 0) return null;

  const parsedRows = rowBlocks.map(parseRowCells);

  // First pass: compute max logical columns considering colspan and rowspan
  let maxCols = 0;
  const rowSpans: Record<number, number> = {};

  for (const cells of parsedRows) {
    let c = 0;
    for (const cell of cells) {
      while ((rowSpans[c] ?? 0) > 0) {
        rowSpans[c]--;
        c++;
      }
      for (let i = 0; i < cell.colspan; i++) {
        if (cell.rowspan > 1) {
          rowSpans[c + i] = cell.rowspan - 1;
        }
      }
      c += cell.colspan;
    }
    while ((rowSpans[c] ?? 0) > 0) {
      rowSpans[c]--;
      c++;
    }
    maxCols = Math.max(maxCols, c);
  }

  if (maxCols === 0) return null;

  // Second pass: build logical grid
  const grid: string[][] = [];
  const rawCells: Cell[] = [];
  const pendingRowSpan: Record<number, { remaining: number; text: string }> = {};

  parsedRows.forEach((cells, rIndex) => {
    const gridRow: string[] = [];
    let cIndex = 0;
    let cellIdx = 0;

    while (cIndex < maxCols) {
      if (pendingRowSpan[cIndex] && pendingRowSpan[cIndex].remaining > 0) {
        gridRow.push(pendingRowSpan[cIndex].text);
        pendingRowSpan[cIndex].remaining--;
        cIndex++;
        continue;
      }

      const cell = cells[cellIdx];
      if (!cell) {
        gridRow.push("");
        cIndex++;
        continue;
      }
      cellIdx++;

      rawCells.push({
        row: rIndex,
        col: cIndex,
        text: cell.text,
        rowspan: cell.rowspan,
        colspan: cell.colspan,
      });

      for (let i = 0; i < cell.colspan; i++) {
        gridRow.push(cell.text);
        if (cell.rowspan > 1) {
          pendingRowSpan[cIndex + i] = { remaining: cell.rowspan - 1, text: cell.text };
        }
      }
      cIndex += cell.colspan;
    }

    grid.push(gridRow);
  });

  return { rows: grid.length, cols: maxCols, grid, rawCells };
}

/**
 * Detect all tables in HTML and return their grids.
 */
export function detectTables(html: string): TableGrid[] {
  const tableBlocks = extractTagBlocks(html, "table");
  const grids: TableGrid[] = [];
  for (const block of tableBlocks) {
    const g = parseTableHtml(block);
    if (g) grids.push(g);
  }
  return grids;
}

/**
 * Get cell text safely from grid.
 */
export function cellText(grid: TableGrid, row: number, col: number): string {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return "";
  return grid.grid[row]?.[col] ?? "";
}

export function firstColText(grid: TableGrid, row: number): string {
  return cellText(grid, row, 0);
}

export function secondColText(grid: TableGrid, row: number): string {
  return cellText(grid, row, 1);
}

export function thirdColText(grid: TableGrid, row: number): string {
  return cellText(grid, row, 2);
}
