import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function llmDevProxyPlugin(): Plugin {
  return {
    name: 'maxtac-llm-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/llm-proxy', async (req: IncomingMessage, res: ServerResponse) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        const targetHeader = req.headers['x-target-url'];
        const targetUrl = Array.isArray(targetHeader) ? targetHeader[0] : targetHeader;

        if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Missing or invalid x-target-url header' }));
          return;
        }

        try {
          const forwardHeaders: Record<string, string> = {
            Accept: 'application/json',
            'User-Agent': 'MAXTAC-Overwatch/1.0',
          };
          const authHeader = req.headers.authorization;
          if (typeof authHeader === 'string' && authHeader.trim()) {
            forwardHeaders.Authorization = authHeader.trim();
            // Also pass x-api-key only if caller explicitly provided it
          }
          const xApiKey = req.headers['x-api-key'];
          if (typeof xApiKey === 'string' && xApiKey.trim()) {
            forwardHeaders['x-api-key'] = xApiKey.trim();
          }
          const contentType = req.headers['content-type'];
          if (typeof contentType === 'string' && contentType.trim()) {
            forwardHeaders['Content-Type'] = contentType;
          }

          const method = req.method ?? 'POST';
          const body = method !== 'GET' && method !== 'HEAD' ? await readBody(req) : undefined;

          const upstream = await fetch(targetUrl, {
            method,
            headers: forwardHeaders,
            body,
            redirect: 'follow',
          });

          const text = await upstream.text();
          if (!res.headersSent) {
            res.statusCode = upstream.status;
            res.setHeader(
              'Content-Type',
              upstream.headers.get('content-type') ?? 'application/json',
            );
            res.end(text);
          }
        } catch (err) {
          if (!res.headersSent) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Upstream proxy request failed',
              }),
            );
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), llmDevProxyPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
