#!/usr/bin/env node

import { serveStdio } from '@modelcontextprotocol/server/stdio';

import { createAppStoreServer } from './server.js';

const handle = serveStdio(() => createAppStoreServer(), {
  onerror(error) {
    console.error(`app-store-mcp: ${error.message}`);
  },
});

async function shutdown(): Promise<void> {
  await handle.close();
  process.exitCode = 0;
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
