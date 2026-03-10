module.exports = {
  apps: [
    {
      name: 'moltvolt',
      script: '.next/standalone/server.js',
      cwd: '/Users/yoonhwang/Project/moltvolt',
      env: {
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    },
  ],
};
