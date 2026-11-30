export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const IMAGE_ACCEPT_ATTR = 'image/jpeg,image/png,image/webp';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Validates image MIME type (JPEG, PNG, WEBP) and size (<= 5 MB) at the UI boundary. */
export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'Solo se permiten imágenes JPEG, PNG o WEBP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'La imagen no puede superar los 5 MB.';
  }
  return null;
}

/** Builds multipart/form-data containing a JSON `data` part and binary `file` part. */
export function buildMultipartWithImage<T>(payload: T, file: File): FormData {
  const formData = new FormData();
  formData.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  formData.append('file', file);
  return formData;
}

/** Builds multipart/form-data containing a single binary `file` part. */
export function buildImageFormData(file: File): FormData {
  const formData = new FormData();
  formData.append('file', file);
  return formData;
}

/** Reads a local image file as a Data URL for immediate preview. */
export function readImagePreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}
