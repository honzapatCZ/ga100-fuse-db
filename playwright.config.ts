import { defineConfig } from '@playwright/test';
const production=process.env.PLAYWRIGHT_PRODUCTION==='1';
const port=production?4175:4173;
export default defineConfig({ testDir:'tests/browser', fullyParallel:false, workers:1, use:{baseURL:`http://127.0.0.1:${port}`,headless:true}, webServer:{command:`npm run ${production?'preview':'dev'} -- --port ${port}`,url:`http://127.0.0.1:${port}`,reuseExistingServer:!process.env.CI&&!production}, reporter:'list' });
