import { getDocumentProxy } from "unpdf";
import type { ReaderLayoutOptions } from "./typstGenerator";

export const SAVE_POINT_PREFIX = "GRB_SAVE_V1:";

export interface BookSavePoint {
  v: 1;
  title: string;
  author: string;
  subtitle: string;
  story: string;
  vocab: string;
  names: string;
  patterns: string;
  exercises: string;
  options: ReaderLayoutOptions;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSavePoint(save: BookSavePoint): string {
  return SAVE_POINT_PREFIX + utf8ToBase64(JSON.stringify(save));
}

export function decodeSavePoint(raw: string | null | undefined): BookSavePoint | null {
  if (!raw) return null;
  const idx = raw.indexOf(SAVE_POINT_PREFIX);
  if (idx === -1) return null;

  try {
    const payload = raw.slice(idx + SAVE_POINT_PREFIX.length).trim();
    const parsed = JSON.parse(base64ToUtf8(payload)) as Partial<BookSavePoint>;
    if (parsed.v !== 1 || typeof parsed.story !== "string") return null;
    return {
      v: 1,
      title: parsed.title ?? "",
      author: parsed.author ?? "",
      subtitle: parsed.subtitle ?? "",
      story: parsed.story ?? "",
      vocab: parsed.vocab ?? "",
      names: parsed.names ?? "",
      patterns: parsed.patterns ?? "",
      exercises: parsed.exercises ?? "",
      options: parsed.options ?? {},
    };
  } catch {
    return null;
  }
}

/**
 * Extracts an embedded BookSavePoint from a PDF previously compiled by Graded Reader Builder.
 */
export async function extractSavePointFromPdfBytes(pdfBytes: Uint8Array): Promise<BookSavePoint | null> {
  const pdfDoc = await getDocumentProxy(pdfBytes);
  const meta = await pdfDoc.getMetadata();
  const info = (meta?.info ?? {}) as Record<string, unknown>;
  const subject = typeof info.Subject === "string" ? info.Subject : null;

  const fromSubject = decodeSavePoint(subject);
  if (fromSubject) return fromSubject;

  // Fallback: check XMP metadata description if PDF viewer stored it there
  const xmpDesc = meta?.metadata?.get?.("dc:description") ?? null;
  return decodeSavePoint(typeof xmpDesc === "string" ? xmpDesc : null);
}
