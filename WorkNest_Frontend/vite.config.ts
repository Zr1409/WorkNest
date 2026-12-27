import path from 'path';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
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

// Chỉ chạy Flask cục bộ cùng Vite dev. Không dừng dịch vụ người dùng đã mở riêng.
const localFaceService: Plugin = {
  name: 'worknest-local-face',
  apply: 'serve',
  async configureServer(server) {
    const origin = server.config.env.VITE_FACE_API_ORIGIN;
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):5000\/?$/.test(origin)) return;
    const cwd = path.resolve(__dirname, '../Flask');
    if (!server.httpServer || !existsSync(path.join(cwd, 'app.py'))) return;
    try {
      await fetch('http://127.0.0.1:5000/', { redirect: 'manual', signal: AbortSignal.timeout(1000) });
      return;
    } catch {
      // Chưa có Flask ở cổng mặc định.
    }
    const localPython = path.join(cwd, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const python = existsSync(localPython) ? localPython : process.platform === 'win32' ? 'python' : 'python3';
    const child = spawn(python, [
      '-m', 'flask', '--app', 'app', 'run', '--host=127.0.0.1', '--port=5000', '--no-reload', '--no-debugger',
    ], { cwd, windowsHide: true, stdio: 'ignore' });
    const stop = () => { if (!child.killed && child.exitCode === null) child.kill(); };
    process.once('exit', stop);
    server.httpServer.once('close', stop);
    child.once('error', () => server.config.logger.warn('Không chạy được Python. Kiểm tra môi trường Flask.'));
    child.once('exit', () => {
      process.off('exit', stop);
      if (!child.killed) server.config.logger.warn('Flask đã dừng. Kiểm tra Flask/.env và requirements.txt.');
    });
  },
};

export default defineConfig({
  plugins: [
    localFaceService,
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
