module.exports = {
  apps: [
    {
      name: "foxcalendar-api",
      cwd: "/srv/foxcalendar/current",
      script: "build/backend/src/main.js",
      instances: 1,
      exec_mode: "fork",
      env: { NODE_ENV: "production" },
      max_memory_restart: "512M",
      restart_delay: 3000,
    },
  ],
};
