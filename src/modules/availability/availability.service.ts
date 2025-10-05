import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateAvailabilityDto } from './dto/create-availability.dto';

@Injectable()
export class AvailabilityService {
  constructor(private prisma: PrismaService) {}

  async create(
    createAvailabilityDto: CreateAvailabilityDto,
    providerId: string,
  ) {
    const availability = await this.prisma.availability.create({
      data: {
        startTime: new Date(createAvailabilityDto.startTime),
        endTime: new Date(createAvailabilityDto.endTime),
        providerId: providerId,
      },
    });
    return availability;
  }

  async findAvailabilitiesByProvider(providerId: string) {
    return this.prisma.availability.findMany({
      where: {
        providerId,
        startTime: { gte: new Date() },
      },
      orderBy: {
        startTime: 'asc',
      },
    });
  }

  async createMany(slots: CreateAvailabilityDto[], providerId: string) {
    const dataToInsert = slots.map((slot) => ({
      ...slot,
      providerId,
    }));
    return this.prisma.availability.createMany({
      data: dataToInsert,
    });
  }

  async remove(id: string, providerId: string) {
    const availability = await this.prisma.availability.findUnique({
      where: { id },
    });

    if (!availability || availability.providerId !== providerId) {
      throw new ForbiddenException(
        'Você não tem permissão para remover este horário.',
      );
    }

    return this.prisma.availability.delete({ where: { id } });
  }
}
