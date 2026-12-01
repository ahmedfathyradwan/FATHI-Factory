/* خادم PostgreSQL مؤقت لاختبارات التكامل - يعمل خارج Jest لدعم حزمة ESM */
const readline = require('readline');

async function main() {
  const port = Number(process.argv[2]);
  const dataDir = process.argv[3];

  const { default: EmbeddedPostgres } = await import('embedded-postgres');

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => undefined,
    onError: () => undefined,
  });

  await pg.initialise();
  await pg.start();
  await pg.createDatabase('factory_test');

  process.stdout.write('READY\n');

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
