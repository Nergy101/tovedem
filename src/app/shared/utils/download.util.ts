export async function downloadFile(url: string, filename: string): Promise<void> {
  if (!url || url === 'assets/Place-Holder-Image.jpg') return;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download mislukt met HTTP ${response.status}`);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
