import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir:'./tests', timeout:60000, use:{baseURL:'http://127.0.0.1:3147',headless:true,locale:'es-ES',viewport:{width:1280,height:900}}, webServer:{command:'npm run dev -- --hostname 127.0.0.1 --port 3147',url:'http://127.0.0.1:3147',reuseExistingServer:!process.env.CI,timeout:120000}, reporter:'list' });
