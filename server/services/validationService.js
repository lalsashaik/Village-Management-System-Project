import crypto from 'node:crypto';
import path from 'node:path';
import { DRIVE_CATEGORIES } from '../config/roles.js';
import { serverConfig } from '../config/env.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
]);

export const ALLOWED_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_DOCUMENT_MIME_TYPES,
]);

export const EXTENSION_TO_MIME = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  '.txt': ['text/plain'],
};

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.js',
  '.mjs',
  '.cjs',
  '.html',
  '.htm',
  '.svg',
  '.php',
  '.py',
]);

/**
 * Validates file extension, MIME type, file size, and category compatibility.
 */
export function validateUploadedFile(file, category) {
  if (!file || !file.buffer) {
    return { valid: false, error: 'Missing file payload.' };
  }

  if (!DRIVE_CATEGORIES.includes(category)) {
    return {
      valid: false,
      error: `Invalid category "${category}". Allowed: ${DRIVE_CATEGORIES.join(', ')}.`,
    };
  }

  const originalName = path.basename(file.originalname || '').trim();
  if (!originalName || originalName.length > 180) {
    return { valid: false, error: 'File name must be 1 to 180 characters.' };
  }

  const ext = path.extname(originalName).toLowerCase();
  if (!ext || BLOCKED_EXTENSIONS.has(ext) || !EXTENSION_TO_MIME[ext]) {
    return {
      valid: false,
      error: `Unsupported or unsafe file extension "${ext || 'none'}". Allowed: ${Object.keys(
        EXTENSION_TO_MIME
      ).join(', ')}.`,
    };
  }

  const mimeType = String(file.mimetype || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: `Unsupported MIME type "${mimeType}".`,
    };
  }

  if (!EXTENSION_TO_MIME[ext].includes(mimeType)) {
    return {
      valid: false,
      error: `File extension "${ext}" does not match declared MIME type "${mimeType}".`,
    };
  }

  if (category === 'Images' && !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: 'The "Images" folder category only accepts JPEG, PNG, or WebP images.',
    };
  }

  const fileSize = file.size || file.buffer.length;
  if (fileSize <= 0) {
    return { valid: false, error: 'Cannot upload an empty file.' };
  }
  if (fileSize > serverConfig.uploads.maxFileSizeBytes) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${serverConfig.uploads.maxFileSizeMb} MB.`,
    };
  }

  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

  return {
    valid: true,
    cleanFileName: originalName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_'),
    extension: ext,
    mimeType,
    fileSize,
    sha256,
  };
}

/**
 * Sanitizes a folder segment name for Google Drive folder creation and cache keys.
 */
export function sanitizeDriveFolderName(value, fallback = 'General') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ');
  return cleaned || fallback;
}

export function sanitizeFirebaseKey(value) {
  return String(value || '')
    .trim()
    .replace(/[.#$\/\[\]\s]/g, '_');
}
