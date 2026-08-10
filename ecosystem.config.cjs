// Конфиг для PM2 — держит процесс сервера живым (авто-рестарт при падении и
// при перезагрузке VPS), пишет логи в файлы вместо консоли.
// Запуск на сервере: pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "labexam",
      script: "dist/server.cjs",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "300M",
      error_file: "logs/error.log",
      out_file: "logs/out.log",
      time: true,
    },
  ],
};
