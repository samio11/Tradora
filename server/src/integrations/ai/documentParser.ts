import { DocumentType } from "@prisma/client";
import { parse as parseCsv } from "csv-parse/sync";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import { AppError } from "../../app/errors/AppError.js";
import { sanitizeUntrustedText } from "../../shared/helpers/sanitize.helper.js";

export const extractDocumentText = async (
  buffer: Buffer,
  fileType: DocumentType
): Promise<string> => {
  let raw = "";

  try {
    switch (fileType) {
      case "PDF": {
        const result = await pdfParse(buffer);
        raw = result.text || "";
        break;
      }
      case "DOCX": {
        const result = await mammoth.extractRawText({ buffer });
        raw = result.value || "";
        break;
      }
      case "TXT": {
        raw = buffer.toString("utf-8");
        break;
      }
      case "CSV": {
        const text = buffer.toString("utf-8");
        const records = parseCsv(text, {
          columns: true,
          skip_empty_lines: true,
          relax_column_count: true,
        }) as Array<Record<string, unknown>>;

        if (records.length > 0) {
          raw = records
            .map((row, idx) => {
              const pairs = Object.entries(row)
                .map(([k, v]) => `${k}: ${String(v ?? "")}`)
                .join(" | ");
              return `Row ${idx + 1}: ${pairs}`;
            })
            .join("\n");
        } else {
          raw = text;
        }
        break;
      }
    }
  } catch (err) {
    throw new AppError(
      400,
      `Failed to parse ${fileType} document: ${err instanceof Error ? err.message : "Invalid file"}`
    );
  }

  const cleaned = sanitizeUntrustedText(raw.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n"));
  if (!cleaned) {
    throw new AppError(400, "No readable text could be extracted from the uploaded document");
  }

  return cleaned;
};

export const chunkText = (
  text: string,
  maxChunkSize = 900,
  overlap = 150
): string[] => {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChunkSize) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChunkSize, normalized.length);

    if (end < normalized.length) {
      const lastSpace = normalized.lastIndexOf(" ", end);
      if (lastSpace > start + maxChunkSize * 0.5) {
        end = lastSpace;
      }
    }

    const slice = normalized.slice(start, end).trim();
    if (slice) {
      chunks.push(slice);
    }

    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
};
