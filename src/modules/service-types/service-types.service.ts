import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ServiceTypesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.serviceType.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  }
}
