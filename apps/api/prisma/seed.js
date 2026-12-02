/* eslint-disable */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const companies = [
  'PMP',
  'إيجيكوت',
  'أيمن ميت غمر',
  'البوب',
  'باكين',
  'جولدن كلر',
  'روكسانة',
  'سمنة أجا',
  'سيد بيطري',
  'صدرو الشعلة',
  'عمرو زكريا',
  'كوتيكس',
  'لاب ريما',
  'لايون',
];

// ترتيب الأحجام تصاعديًا حسب sortValue (باللتر)
const sizes = [
  { label: 'تمن', sortValue: 0.125 },
  { label: 'ربع', sortValue: 0.25 },
  { label: 'نص', sortValue: 0.5 },
  { label: 'لتر', sortValue: 0.75 },
  { label: 'كيلو', sortValue: 1.0 },
  { label: 'جالون', sortValue: 2.0 },
  { label: 'دبل', sortValue: 3.0 },
];

async function main() {
  for (const name of companies) {
    await prisma.company.upsert({ where: { name }, update: {}, create: { name } });
  }

  // إزالة الشركات الافتراضية القديمة غير المستخدمة في أي نوع عبوة
  await prisma.company.deleteMany({
    where: { name: { notIn: companies }, canTypes: { none: {} } },
  });

  // إعادة تسمية الأحجام الموجودة حسب sortValue بدل إنشاء أحجام مكررة
  for (const size of sizes) {
    const existing = await prisma.canSize.findFirst({
      where: { sortValue: size.sortValue },
    });

    if (existing) {
      await prisma.canSize.update({
        where: { id: existing.id },
        data: { label: size.label },
      });
    } else {
      await prisma.canSize.create({ data: size });
    }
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
