import { useEffect, useState } from 'react';
import clientsService from '@/api/clientsService';

/** API đơn ứng tuyển không trả logo, nên lấy từ danh bạ công ty công khai theo clientId. */
export function useCompanyLogos() {
  const [logos, setLogos] = useState<Map<number, string>>(new Map());

  useEffect(() => {
    let active = true;
    clientsService
      .getActiveClients()
      .then(({ data }) => {
        if (!active || !Array.isArray(data)) return;
        const found = new Map<number, string>();
        data.forEach((client) => {
          const image = client.companies?.[0]?.companyImage;
          if (image) found.set(client.clientId, image);
        });
        setLogos(found);
      })
      // Thiếu logo thì danh sách vẫn dùng chữ viết tắt
      .catch((error: unknown) => console.error('Error loading company logos:', error));
    return () => {
      active = false;
    };
  }, []);

  return logos;
}
