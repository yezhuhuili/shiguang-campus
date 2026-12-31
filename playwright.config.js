import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.js',
  timeout:75000,
  workers:1,
  use:{
    baseURL:process.env.APP_URL || 'http://127.0.0.1:5173/',
    viewport:{width:1440,height:960},
    launchOptions:process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}
  }
})
