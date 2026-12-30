// Keep the picker aligned with ChatAttachmentFiles. The server also checks the file signature.
const extensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip', '.rar', '.7z', '.txt', '.csv'];
export const deliveryFileAccept = extensions.join(',');
export const maxDeliveryUrlLength = 1000;

export function deliveryFileError(file: Pick<File, 'name' | 'size'>) {
  if (file.size > 100 * 1024 * 1024) return 'wp.fileTooLarge';
  const dot = file.name.lastIndexOf('.');
  if (!file.size || dot < 1 || !extensions.includes(file.name.slice(dot).toLowerCase())) return 'wp.fileInvalid';
}

// Only use the authenticated client for the project's own download route, never for pasted links.
export function deliveryAttachment(url: string, projectId: number, deliveryId: number) {
  const prefix = `/api/v1/work-projects/${projectId}/deliverables/${deliveryId}/file/`;
  if (!url.startsWith(prefix)) return;
  const [key, fragment] = url.slice(prefix.length).split('#');
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key)) return;
  const name = new URLSearchParams(fragment).get('name');
  if (name) return { key, name };
}
