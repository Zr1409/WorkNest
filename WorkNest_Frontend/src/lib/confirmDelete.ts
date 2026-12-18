import { Modal } from 'antd';
import { tr } from '@/lib/i18n';

/** Hỏi lại trước khi xóa dữ liệu không khôi phục được. */
export function confirmDelete(onConfirm: () => unknown): void {
  Modal.confirm({
    title: tr('confirmDelete.title'),
    content: tr('confirmDelete.body'),
    okText: tr('clientProfile.delete'),
    okButtonProps: { danger: true },
    cancelText: tr('common.cancel'),
    onOk: () => Promise.resolve(onConfirm()),
  });
}
