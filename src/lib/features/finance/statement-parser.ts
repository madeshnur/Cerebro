import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore - Vite will resolve this correctly
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface ParsedTransaction {
  id: string; // Temporary ID for UI
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  referenceNo?: string;
  rawText?: string;
  // UI Meta
  isDuplicate?: boolean;
  predictedCategoryId?: string;
  predictedTags?: string[];
  accountId?: string;
  targetAccountId?: string;
}

export async function extractTextFromPDF(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = "";
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    
    let lastY = -1;
    let pageText = "";
    
    const items = content.items as any[];
    for (const item of items) {
      const y = item.transform[5];
      // If Y changed significantly, add newline
      if (lastY !== -1 && Math.abs(y - lastY) > 5) {
        pageText += "\n";
      } else if (lastY !== -1) {
        pageText += " ";
      }
      pageText += item.str;
      lastY = y;
    }
    fullText += pageText + "\n";
  }
  
  return fullText;
}

export async function parseStatement(file: File, regexPattern: string): Promise<ParsedTransaction[]> {
  const fullText = await extractTextFromPDF(file);
  
  if (regexPattern === "PHONEPE_SPECIAL") {
    return parsePhonePeStatement(fullText);
  }

  // Auto-detect PhonePe format even if template has old regex
  if (fullText.includes('Transaction Statement for') && (fullText.includes('Paid to') || fullText.includes('Credited to'))) {
    const phonePeResult = parsePhonePeStatement(fullText);
    if (phonePeResult.length > 0) return phonePeResult;
  }

  // Create a global multiline regex
  let flags = 'gm';
  // Some patterns might rely on 's' flag (dotall) to match across newlines
  if (regexPattern.includes('\\n')) flags = 'gms';
  
  let regex;
  try {
    regex = new RegExp(regexPattern, flags);
  } catch (e) {
    console.error("Invalid Regex Pattern", e);
    throw new Error("Invalid Regex Pattern in Template.");
  }

  const transactions: ParsedTransaction[] = [];
  let match;
  
  while ((match = regex.exec(fullText)) !== null) {
    if (match.groups) {
      const typeStr = match.groups.type?.toUpperCase() || 'DEBIT';
      const amountStr = match.groups.amount || "0";
      const amount = parseFloat(amountStr.replace(/,/g, ''));
      
      transactions.push({
        id: crypto.randomUUID(),
        date: match.groups.date || new Date().toISOString().split('T')[0],
        description: match.groups.desc?.trim() || "Unknown Transaction",
        type: typeStr === 'CREDIT' ? 'income' : 'expense',
        amount: amount,
        referenceNo: match.groups.ref || undefined,
        rawText: match[0]
      });
    }
  }

  return transactions;
}

function parsePhonePeStatement(fullText: string): ParsedTransaction[] {
  const transactions: ParsedTransaction[] = [];
  const lines = fullText.split('\n');

  // Date pattern: "May 31, 2026" — Month(3 letters) space digits comma space year
  const dateLineRegex = /^\s*([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})\s*$/;

  // Find all line indices that are dates
  const dateIndices: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (dateLineRegex.test(lines[i])) {
      dateIndices.push(i);
    }
  }

  for (let d = 0; d < dateIndices.length; d++) {
    const startIdx = dateIndices[d];
    const endIdx = d + 1 < dateIndices.length ? dateIndices[d + 1] : lines.length;
    const block = lines.slice(startIdx, endIdx).join('\n');

    const dateMatch = block.match(/([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})/);
    if (!dateMatch) continue;

    const typeMatch = block.match(/\b(CREDIT|DEBIT)\b/);
    const amountMatch = block.match(/\u20b9\s*([\d,]+(?:\.\d+)?)/);
    const descMatch = block.match(/(?:Paid to|Received from|Paid for)\s+(.+)/);
    const accountMatch = block.match(/(?:Paid by|Credited to)\s+([\dX*]+)/);

    if (typeMatch && amountMatch) {
      const typeStr = typeMatch[1];
      const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      const desc = descMatch ? descMatch[1].trim() : "Unknown Transaction";

      let accountId: string | undefined = undefined;
      if (accountMatch) {
        accountId = accountMatch[1].trim();
      }

      transactions.push({
        id: crypto.randomUUID(),
        date: dateMatch[1],
        description: desc,
        type: typeStr === 'CREDIT' ? 'income' : 'expense',
        amount: amount,
        accountId: accountId,
        rawText: block
      });
    }
  }
  return transactions;
}
