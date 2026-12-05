import crypto from "crypto";

export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
};

export const generateOrderNumber = (prefix: string): string => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
};

export const sanitizeUntrustedText = (text: string): string => {
  // Strip common prompt-injection role prefixes and control characters while keeping readable content
  return text
    .replace(/\u0000/g, "")
    .replace(/<\/?(system|assistant|user|instruction|prompt)>/gi, "[redacted-tag]")
    .trim();
};

export const isValidDocumentExtension = (fileName: string): "PDF" | "DOCX" | "TXT" | "CSV" | null => {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (ext === "docx") return "DOCX";
  if (ext === "txt") return "TXT";
  if (ext === "csv") return "CSV";
  return null;
};
