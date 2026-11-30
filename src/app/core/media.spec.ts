import {
  MAX_IMAGE_BYTES,
  buildImageFormData,
  buildMultipartWithImage,
  validateImageFile,
} from './media';

describe('media helpers', () => {
  it('accepts valid JPEG, PNG, and WEBP files up to 5 MB', () => {
    expect(validateImageFile(new File(['img'], 'a.jpg', { type: 'image/jpeg' }))).toBeNull();
    expect(validateImageFile(new File(['img'], 'a.png', { type: 'image/png' }))).toBeNull();
    expect(validateImageFile(new File(['img'], 'a.webp', { type: 'image/webp' }))).toBeNull();
  });

  it('rejects unsupported mime types and oversized files', () => {
    expect(validateImageFile(new File(['gif'], 'a.gif', { type: 'image/gif' }))).toContain('JPEG, PNG o WEBP');
    const oversized = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'big.png', { type: 'image/png' });
    expect(validateImageFile(oversized)).toContain('5 MB');
  });

  it('builds multipart FormData with JSON data blob and image file', async () => {
    const file = new File(['bytes'], 'manicure.webp', { type: 'image/webp' });
    const formData = buildMultipartWithImage({ name: 'Manicure Gel', price: 80 }, file);

    const dataPart = formData.get('data');
    expect(dataPart instanceof Blob).toBeTrue();
    expect((dataPart as Blob).type).toBe('application/json');
    expect(JSON.parse(await (dataPart as Blob).text())).toEqual({ name: 'Manicure Gel', price: 80 });

    const filePart = formData.get('file');
    expect(filePart instanceof File).toBeTrue();
    expect((filePart as File).name).toBe('manicure.webp');
  });

  it('builds single-file FormData with the file field', () => {
    const file = new File(['bytes'], 'photo.png', { type: 'image/png' });
    const formData = buildImageFormData(file);

    expect(formData.get('file')).toBe(file);
    expect(formData.get('data')).toBeNull();
  });
});
