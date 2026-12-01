/* خادم PostgreSQL محلي للتشغيل أثناء التطوير (بديل docker) */
const fs = require('fs');
const path = require('path');
const readline = require('readline');

async function main() {
  const port = Number(process.argv[2] || 55432);
  const dataDir = process.argv[3] || './embedded-pg/dev';

  const { default: EmbeddedPostgres } = await import('embedded-postgres');

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: true,
    autoRehydrateSymlinks: true,
    postgresFlags: ['-c', 'fsync=off', '-c', 'synchronous_commit=off', '-c', 'full_page_writes=off'],
    onLog: () => undefined,
    onError: (error) => console.error(error),
  });

  const alreadyInitialised = fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  if (!alreadyInitialised) {
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase('factory_dev');
  } catch (error) {
    if (error && error.code !== '42P04') throw error;
  }

  process.stdout.write(`READY postgresql://postgres:postgres@localhost:${port}/factory_dev?schema=public\n`);

  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async (line) => {
    if (line.trim() === 'STOP') {
      try {
        await pg.stop();
      } catch (error) {
        console.error(error);
      }
      process.exit(0);
    }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
