import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { Client } from '@elastic/elasticsearch';

const prisma = new PrismaClient();
const esClient = new Client({
  node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
});

async function main() {
  console.log('Start seeding ...');

  // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
  await prisma.review.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.availability.deleteMany();
  await prisma.serviceVariation.deleteMany();
  await prisma.service.deleteMany();
  await prisma.serviceType.deleteMany();
  await prisma.user.deleteMany();

  console.log('Database cleared.');

  console.log('Clearing Elasticsearch index...');
  const indexExists = await esClient.indices.exists({ index: 'services' });
  if (indexExists) {
    await esClient.indices.delete({ index: 'services' });
  }

  await esClient.indices.create({
    index: 'services',
    body: {
      settings: {
        analysis: {
          analyzer: {
            autocomplete_analyzer: {
              type: 'custom',
              tokenizer: 'standard',
              filter: ['lowercase', 'autocomplete_filter'],
            },
          },
          filter: {
            autocomplete_filter: {
              type: 'edge_ngram',
              min_gram: 1,
              max_gram: 20,
            },
          },
        },
      },
      mappings: {
        properties: {
          name: {
            type: 'text',
            analyzer: 'autocomplete_analyzer',
            search_analyzer: 'standard',
          },
          description: {
            type: 'text',
            analyzer: 'autocomplete_analyzer',
            search_analyzer: 'standard',
          },
        },
      },
    },
  });
  console.log('Elasticsearch index "services" created.');

  const manicureType = await prisma.serviceType.create({
    data: { name: 'Manicure' },
  });
  const pintorType = await prisma.serviceType.create({
    data: { name: 'Pintura' },
  });
  const eletricistaType = await prisma.serviceType.create({
    data: { name: 'Elétrica' },
  });

  console.log('Service types created.');

  const password = await bcrypt.hash('12345678', 10);

  const providerAna = await prisma.user.create({
    data: {
      email: 'ana.silva@provider.com',
      name: 'Ana Silva',
      password,
      role: Role.PROVIDER,
    },
  });

  const providerJoao = await prisma.user.create({
    data: {
      email: 'joao.costa@provider.com',
      name: 'João Costa',
      password,
      role: Role.PROVIDER,
    },
  });

  await prisma.user.create({
    data: {
      email: 'carlos@client.com',
      name: 'Carlos Pereira',
      password,
      role: Role.CLIENT,
    },
  });

  await prisma.user.create({
    data: {
      email: 'marcos@client.com',
      name: 'Marcos Silva',
      password,
      role: Role.CLIENT,
    },
  });

  await prisma.user.create({
    data: {
      email: 'maria@client.com',
      name: 'Maria Oliveira',
      password,
      role: Role.CLIENT,
    },
  });

  console.log('Users created.');

  const servicesToCreate = [
    {
      name: 'Manicure e Pedicure Profissional',
      description: 'Unhas perfeitas com os melhores produtos do mercado.',
      providerId: providerAna.id,
      serviceTypeId: manicureType.id,
      photos: ['https://exemplo.com/foto_manicure.jpg'],
      variations: {
        createMany: {
          data: [
            { name: 'Pé', price: 25.0, durationMinutes: 30 },
            { name: 'Mão', price: 30.0, durationMinutes: 45 },
            { name: 'Pé e Mão', price: 50.0, durationMinutes: 75 },
          ],
        },
      },
    },
    {
      name: 'Pintura Residencial Externa',
      description: 'Renove seus ambientes com uma pintura de alta qualidade.',
      providerId: providerJoao.id,
      serviceTypeId: pintorType.id,
      photos: [],
      variations: {
        createMany: {
          data: [
            {
              name: 'Pintura por cômodo (até 10m²)',
              price: 450.0,
              durationMinutes: 260,
            },
            { name: 'Pintura por m²', price: 45.0, durationMinutes: 70 },
          ],
        },
      },
    },
    {
      name: 'Pintura Residencial Interna',
      description: 'Renove seus ambientes com uma pintura de alta qualidade.',
      providerId: providerJoao.id,
      serviceTypeId: pintorType.id,
      photos: [],
      variations: {
        createMany: {
          data: [
            {
              name: 'Pintura por cômodo (até 10m²)',
              price: 350.0,
              durationMinutes: 240,
            },
            { name: 'Pintura por m²', price: 35.0, durationMinutes: 60 },
          ],
        },
      },
    },
    {
      name: 'Serviços de Eletricista Residencial',
      description:
        'Instalações, reparos e manutenção elétrica com segurança e eficiência.',
      providerId: providerJoao.id,
      serviceTypeId: eletricistaType.id,
      photos: [],
      variations: {
        createMany: {
          data: [
            {
              name: 'Reparo Elétrico Simples',
              price: 100.0,
              durationMinutes: 60,
            },
            {
              name: 'Instalação de Tomadas e Interruptores',
              price: 150.0,
              durationMinutes: 90,
            },
            {
              name: 'Revisão Elétrica Completa',
              price: 300.0,
              durationMinutes: 180,
            },
          ],
        },
      },
    },
  ];

  const createdServices: Awaited<ReturnType<typeof prisma.service.create>>[] =
    [];
  for (const serviceData of servicesToCreate) {
    const service = await prisma.service.create({
      data: serviceData,
    });
    createdServices.push(service);
  }

  console.log(`${createdServices.length} services created in database.`);

  if (createdServices.length > 0) {
    console.log('Indexing services in Elasticsearch...');

    const bulkBody = createdServices.flatMap((service) => [
      { index: { _index: 'services', _id: service.id } },
      { name: service.name, description: service.description },
    ]);

    await esClient.bulk({ refresh: true, body: bulkBody });

    console.log('Services indexed.');
  }

  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  await prisma.availability.createMany({
    data: [
      {
        providerId: providerAna.id,
        startTime: new Date(`${today.toISOString().split('T')[0]}T09:00:00`),
        endTime: new Date(`${today.toISOString().split('T')[0]}T18:00:00`),
      },
      {
        providerId: providerAna.id,
        startTime: new Date(`${tomorrow.toISOString().split('T')[0]}T09:00:00`),
        endTime: new Date(`${tomorrow.toISOString().split('T')[0]}T12:00:00`),
      },
      {
        providerId: providerJoao.id,
        startTime: new Date(`${today.toISOString().split('T')[0]}T08:00:00`),
        endTime: new Date(`${today.toISOString().split('T')[0]}T17:00:00`),
      },
      {
        providerId: providerJoao.id,
        startTime: new Date(`${tomorrow.toISOString().split('T')[0]}T08:00:00`),
        endTime: new Date(`${tomorrow.toISOString().split('T')[0]}T17:00:00`),
      },
      {
        providerId: providerJoao.id,
        startTime: new Date(`${tomorrow.toISOString().split('T')[0]}T18:00:00`),
        endTime: new Date(`${tomorrow.toISOString().split('T')[0]}T20:00:00`),
      },
    ],
  });

  console.log('Availabilities created.');
  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  .finally(async () => {
    await prisma.$disconnect();
  });
