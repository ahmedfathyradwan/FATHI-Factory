/* يشغّل Postgres المؤقت ثم jest للاختبارات التكاملية ثم يوقفه */
const { spawn, spawnSync } = require('child_process');
const net = require('net');
const fs = require('fs');
const path = require('path');

const apiDir = path.join(__dirname, '..');
const dataDir = path.join(__dirname, '.tmp', 'pgdata');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

function waitReady(child, timeoutMs = 180_000) {
  return new Promise((resolve, reject) => {
    let output = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`pg server timeout:\n${output}`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
      if (!settled && output.includes('READY')) {
        settled = true;
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`pg server exited (${code}):\n${output}`));
    });
  });
}

function stopServer(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      child.kill();
      resolve();
    }, 30_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.stdin.write('STOP\n');
  });
}

async function main() {
  const port = await getFreePort();
  fs.rmSync(dataDir, { recursive: true, force: true });

  const pg = spawn(process.execPath, [path.join(__dirname, 'pg-server.cjs'), String(port), dataDir], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let exitCode = 1;
  try {
    await waitReady(pg);

    const databaseUrl = `postgresql://postgres:postgres@localhost:${port}/factory_test?schema=public`;
    const env = { ...process.env, DATABASE_URL: databaseUrl, JWT_SECRET: 'test-secret' };

    const prismaCli = require.resolve('prisma/build/index.js');
    const migrate = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: apiDir,
      env,
      encoding: 'utf8',
    });
    if (migrate.status !== 0) {
      throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
    }

    const jestBin = require.resolve('jest/bin/jest');
    const jest = spawn(
      process.execPath,
      [jestBin, '--config', 'test/jest-e2e.json', '--runInBand'],
      { cwd: apiDir, env, stdio: 'inherit' },
    );

    exitCode = await new Promise((resolve) => {
      jest.on('exit', (code) => resolve(code ?? 1));
      jest.on('error', () => resolve(1));
    });
  } finally {
    await stopServer(pg);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  process.exit(exitCode);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
