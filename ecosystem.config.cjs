// PM2 process file:  pm2 start ecosystem.config.cjs && pm2 save
module.exports = { apps: [{ name: "busybee", script: "server/index.mjs", instances: 1, env: { NODE_ENV: "production" }, max_memory_restart: "600M" }] };
