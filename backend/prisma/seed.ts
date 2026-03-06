import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create sellers
  const sellers = ['Ss_TS', 'Nader', 'Omar', 'Joseph', 'Tokyo', 'Fawzy'];
  for (const name of sellers) {
    await prisma.seller.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log(`Created ${sellers.length} sellers`);

  // Create icloud types
  const types = [
    { name: 'SUPER OLD ICLOUD 5G APPSTORE', keywords: ['OLD', '5G', 'APPSTORE', 'ICLOUD'] },
    { name: 'GMAIL NEW - APPSTORE', keywords: ['FRESH', 'GMAIL', 'APPSTORE'] },
    { name: 'GMAIL 8MO - APPSTORE 5GB', keywords: ['GMAIL', 'APPSTORE', '5G'] },
    { name: 'ICLOUD 2016 - ICLOUD ONLY', keywords: ['OLD', 'ICLOUD'] },
    { name: 'FRESH ICLOUD APPSTORE', keywords: ['FRESH', 'ICLOUD', 'APPSTORE'] },
  ];
  for (const t of types) {
    await prisma.icloudType.upsert({
      where: { name: t.name },
      update: {},
      create: { name: t.name, keywords: JSON.stringify(t.keywords) },
    });
  }
  console.log(`Created ${types.length} icloud types`);

  // Create sample accounts
  const sellerRecords = await prisma.seller.findMany();
  const typeRecords = await prisma.icloudType.findMany();

  const sampleAccounts = [
    { icloud: 'test1@icloud.com', password: 'pass123', q1: 'school1', q2: 'job1', q3: 'city1', checkLive: 'LIVE', soldStatus: 'AVAILABLE', country: 'US', dob: '1990-01-15' },
    { icloud: 'test2@icloud.com', password: 'pass456', q1: 'school2', q2: 'job2', q3: 'city2', checkLive: 'LIVE', soldStatus: 'AVAILABLE', country: 'US', dob: '1985-06-20' },
    { icloud: 'test3@icloud.com', password: 'pass789', q1: 'school3', q2: 'job3', q3: 'city3', checkLive: 'DIE', soldStatus: 'CHECK', country: 'UK', dob: '1992-03-10' },
    { icloud: 'sold1@icloud.com', password: 'sold123', q1: 'q1', q2: 'q2', q3: 'q3', checkLive: 'LIVE', soldStatus: 'SOLD', customer: 'plati', country: 'US', dob: '1988-11-05' },
    { icloud: 'sold2@icloud.com', password: 'sold456', q1: 'q1', q2: 'q2', q3: 'q3', checkLive: 'LIVE', soldStatus: 'SOLD', customer: 'ebay_buyer', country: 'CA', dob: '1995-07-22' },
    { icloud: 'check1@icloud.com', password: 'chk123', q1: 'a1', q2: 'a2', q3: 'a3', checkLive: 'UNLOCK', soldStatus: 'AVAILABLE', country: 'AU', dob: '2000-02-14' },
    { icloud: 'remove1@icloud.com', password: 'rm123', q1: 'r1', q2: 'r2', q3: 'r3', checkLive: 'DIE', soldStatus: 'REMOVE', country: 'DE', dob: '1975-12-31' },
    { icloud: 'fresh1@gmail.com', password: 'fresh1', q1: 'f1', q2: 'f2', q3: 'f3', checkLive: 'LIVE', soldStatus: 'AVAILABLE', country: 'FR', dob: '1998-09-03' },
    { icloud: 'fresh2@gmail.com', password: 'fresh2', q1: 'f1', q2: 'f2', q3: 'f3', checkLive: 'LIVE', soldStatus: 'AVAILABLE', country: 'JP', dob: '2001-04-18' },
    { icloud: 'old1@icloud.com', password: 'old123', q1: 'o1', q2: 'o2', q3: 'o3', checkLive: 'LIVE', soldStatus: 'AVAILABLE', country: 'US', dob: '1970-08-25' },
  ];

  let created = 0;
  for (let i = 0; i < sampleAccounts.length; i++) {
    const acc = sampleAccounts[i];
    const sellerId = sellerRecords[i % sellerRecords.length]?.id;
    const typeId = typeRecords[i % typeRecords.length]?.id;

    try {
      await prisma.account.upsert({
        where: { icloud: acc.icloud },
        update: {},
        create: {
          ...acc,
          sellerId,
          icloudTypeId: typeId,
          dateBuy: new Date('2025-12-24'),
        },
      });
      created++;
    } catch (e) {
      console.log(`Skipping ${acc.icloud}: already exists`);
    }
  }
  console.log(`Created ${created} sample accounts`);

  console.log('\nSeed complete!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
