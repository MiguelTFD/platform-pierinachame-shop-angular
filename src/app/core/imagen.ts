const TAMANO_MAX_FOTO_PX = 320;
const CALIDAD_JPEG = 0.85;

/** Convierte un archivo de imagen en un Data URL JPEG reducido para almacenamiento ligero. */
export function redimensionarImagen(
  archivo: File,
  ladoMax = TAMANO_MAX_FOTO_PX,
  calidad = CALIDAD_JPEG,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(lector.error);
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo leer la imagen'));
      img.onload = () => {
        const escala = Math.min(1, ladoMax / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', calidad));
      };
      img.src = String(lector.result);
    };
    lector.readAsDataURL(archivo);
  });
}
