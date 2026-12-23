const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:4372',
    browserName: 'chromium',
  },
  webServer: {
    command: 'python3 -m http.server 4372 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4372',
    reuseExistingServer: false,
  },
});
