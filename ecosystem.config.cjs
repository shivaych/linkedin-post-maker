// PM2 config — LinkedIn Post Maker.
// .cjs (not .js) because package.json has "type":"module"; PM2 needs CommonJS.
// Weekly run-once job (`npm start` -> tsx src/index.ts); PM2 re-launches it
// Sundays 12:30 UTC (18:00 IST), matching the original GitHub Actions cron.
// Generated drafts land in ./out on the server.
module.exports = {
  apps: [
    {
      name: "linkedin-post-maker",
      cwd: __dirname,
      script: "npm",
      args: "start",
      autorestart: false,
      cron_restart: "30 12 * * 0",
      time: true,
      max_memory_restart: "768M",
      env: { NODE_ENV: "production", TZ: "UTC" },
    },
  ],
};
