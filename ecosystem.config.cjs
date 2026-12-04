// PM2 process file for production. Used by scripts/deploy.sh.
module.exports = {
  apps: [
    {
      name: "kracs-api",
      cwd: "./apps/api",
      script: "dist/main.js",
      env: { NODE_ENV: "production", PORT: 4000 },
      max_memory_restart: "512M",
    },
    {
      name: "kracs-web",
      cwd: "./apps/web",
      script: "node_modules/next/dist/bin/next",
      args: "start --port 3000",
      env: { NODE_ENV: "production" },
      max_memory_restart: "512M",
    },
  ],
};
