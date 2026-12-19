import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { badRequest } from './errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Save a data URL (data:image/png;base64,...) outside the web root.
 * Returns a relative storage key like "documents/<uuid>.png".
 */
export function saveDataUrlFile({ dataUrl, subdir = 'documents', allowedMimes = Object.keys(ALLOWED_MIME_EXT) }) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    throw badRequest('File data URL is required', 'INVALID_FILE');
  }
  const match = dataUrl.match(/^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw badRequest('Invalid file encoding; expected base64 data URL', 'INVALID_FILE');
  }
  const mime = match[1].toLowerCase();
  if (!allowedMimes.includes(mime) || !ALLOWED_MIME_EXT[mime]) {
    throw badRequest(`Unsupported file type: ${mime}`, 'UNSUPPORTED_FILE_TYPE');
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    throw badRequest('Uploaded file is empty', 'INVALID_FILE');
  }
  if (buffer.length > MAX_BYTES) {
    throw badRequest('File exceeds 5 MB limit', 'FILE_TOO_LARGE');
  }

  const safeSubdir = subdir.replace(/[^a-z0-9_-]/gi, '');
  const targetDir = path.join(UPLOADS_ROOT, safeSubdir);
  fs.mkdirSync(targetDir, { recursive: true });

  const filename = `${crypto.randomUUID()}.${ALLOWED_MIME_EXT[mime]}`;
  const fullPath = path.join(targetDir, filename);
  fs.writeFileSync(fullPath, buffer);

  return {
    fileUrl: `${safeSubdir}/${filename}`,
    mime,
    size: buffer.length,
  };
}

/**
 * Resolve a stored relative file key safely inside UPLOADS_ROOT.
 */
export function resolveUploadPath(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;
  const resolved = path.resolve(UPLOADS_ROOT, fileUrl);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}
