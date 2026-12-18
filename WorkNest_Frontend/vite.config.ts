import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

/**
 * Tách thư viện lớn thành các file riêng: trình duyệt tải song song và giữ trong cache
 * qua các lần cập nhật ứng dụng (mã trang thay đổi nhưng thư viện thì không).
 * Thư viện chỉ dùng ở một vài trang (exceljs, xlsx, face-api, bản đồ, biểu đồ) KHÔNG đưa vào đây
 * để chúng nằm trong file của trang đó và chỉ tải khi cần.
 */
const VENDOR_GROUPS: Record<string, RegExp> = {
  'vendor-antd': /node_modules[\\/](antd|@ant-design|rc-[^\\/]+|@rc-component)[\\/]/,
  'vendor-motion': /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
  'vendor-radix': /node_modules[\\/](@radix-ui|cmdk)[\\/]/,
  'vendor-realtime': /node_modules[\\/](@stomp|sockjs-client)[\\/]/,
};

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      globals: { global: true },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Không loại lucide-react khỏi pre-bundle: nếu loại, chế độ dev tải từng file icon (~1.600 request mỗi lần mở trang).
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          for (const [name, pattern] of Object.entries(VENDOR_GROUPS)) {
            if (pattern.test(id)) return name;
          }
          return undefined;
        },
      },
    },
  },
});
