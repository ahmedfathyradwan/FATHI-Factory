/* eslint-disable */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const companies = [
  'شركة النيل للدهانات',
  'شركة الأهرام للبويات',
  'شركة الدلتا للصناعات',
  'شركة المستقبل للدهانات',
  'شركة الرياض للطلاء',
];

// ترتيب الأحجام تصاعديًا حسب sortValue (باللتر)
const sizes = [
  { label: 'تمن', sortValue: 0.125 },
  { label: 'ربع', sortValue: 0.25 },
  { label: 'نص لتر', sortValue: 0.5 },
  { label: 'تلات تربع', sortValue: 0.75 },
  { label: 'كيلو', sortValue: 1.0 },
  { label: 'جالون', sortValue: 2.0 },
  { label: 'دبل', sortValue: 3.0 },
];

async function main() {
  for (const name of companies) {
    await prisma.company.upsert({ where: { name }, update: {}, create: { name } });
  }

  for (const size of sizes) {
    await prisma.canSize.upsert({
      where: { label: size.label },
      update: { sortValue: size.sortValue },
      create: size,
    });
  }

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'factory123';
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { username },
    update: { passwordHash },
    create: { username, passwordHash },
  });

  await prisma.setting.upsert({
    where: { key: 'alertDays' },
    update: {},
    create: { key: 'alertDays', value: '7' },
  });

  console.log('تم تنفيذ الـ seed بنجاح');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
