import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { FindServicesQueryDto } from './dto/find-services-query.dto';
import { Prisma } from '@prisma/client';
import { UpdateServiceDto } from './dto/update-service.dto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { ElasticsearchService } from '@nestjs/elasticsearch';

@Injectable()
export class ServiceService {
  constructor(
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private elasticsearchService: ElasticsearchService,
  ) {}

  private async clearServicesCache(search?: string, serviceTypeId?: string) {
    const key = `services:${search || 'all'}:${serviceTypeId || 'none'}`;
    await this.cacheManager.del(key);
  }

  async create(createServiceDto: CreateServiceDto, providerId: string) {
    const { name, description, serviceTypeId, variations } = createServiceDto;

    const service = await this.prisma.service.create({
      data: {
        name,
        description,
        providerId,
        serviceTypeId,
        variations: {
          createMany: {
            data: variations,
          },
        },
      },
      include: {
        variations: true,
      },
    });

    await this.elasticsearchService.index({
      index: 'services',
      id: service.id,
      document: {
        name: service.name,
        description: service.description,
      },
    });

    await this.clearServicesCache();
    return service;
  }

  async findAll(query: FindServicesQueryDto) {
    const { serviceTypeId, search } = query;
    console.log('Search query:', search);

    if (search) {
      const { hits } = await this.elasticsearchService.search({
        index: 'services',
        query: {
          multi_match: {
            query: search,
            fields: ['name', 'description'],
          },
        },
      });
      const serviceIds = hits.hits
        .map((hit) => hit._id)
        .filter((id): id is string => !!id);

      return this.prisma.service.findMany({
        where: { id: { in: serviceIds } },
        include: {
          variations: true,
          provider: { select: { id: true, name: true } },
          serviceType: true,
        },
      });
    }

    const where: Prisma.ServiceWhereInput = {};

    if (serviceTypeId) {
      where.serviceTypeId = serviceTypeId;
    }

    return this.prisma.service.findMany({
      where,
      include: {
        variations: true,
        provider: {
          select: {
            id: true,
            name: true,
          },
        },
        serviceType: true,
      },
    });
  }

  async findOne(id: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: {
        variations: true,
        provider: {
          select: {
            id: true,
            name: true,
          },
        },
        serviceType: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Serviço não encontrado.');
    }
    return service;
  }

  findServicesByProvider(providerId: string) {
    return this.prisma.service.findMany({
      where: { providerId },
      include: {
        serviceType: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(id: string, providerId: string) {
    const service = await this.prisma.service.findUnique({ where: { id } });

    if (!service) throw new NotFoundException('Serviço não encontrado.');
    if (service.providerId !== providerId)
      throw new ForbiddenException('Acesso negado.');

    const deletedService = await this.prisma.service.delete({ where: { id } });

    await this.elasticsearchService.delete({
      index: 'services',
      id,
    });

    await this.clearServicesCache();
    return deletedService;
  }

  async findServiceForEditing(id: string, providerId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: { variations: true },
    });

    if (!service) throw new NotFoundException('Serviço não encontrado.');
    if (service.providerId !== providerId)
      throw new ForbiddenException('Acesso negado.');

    const serviceTypes = await this.prisma.serviceType.findMany({
      orderBy: { name: 'asc' },
    });

    return { service, serviceTypes };
  }

  async update(id: string, providerId: string, dto: UpdateServiceDto) {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service || service.providerId !== providerId) {
      throw new ForbiddenException('Acesso negado.');
    }

    const variationsToCreate = dto.variations.filter((v) => !v.id);
    const variationsToUpdate = dto.variations.filter((v) => v.id);

    const updatedService = await this.prisma.$transaction(async (tx) => {
      if (dto.variationIdsToDelete && dto.variationIdsToDelete.length > 0) {
        await tx.serviceVariation.deleteMany({
          where: { id: { in: dto.variationIdsToDelete }, serviceId: id },
        });
      }

      for (const variation of variationsToUpdate) {
        await tx.serviceVariation.update({
          where: { id: variation.id },
          data: {
            name: variation.name,
            price: variation.price,
            durationMinutes: variation.durationMinutes,
          },
        });
      }

      if (variationsToCreate.length > 0) {
        await tx.serviceVariation.createMany({
          data: variationsToCreate.map((v) => ({ ...v, serviceId: id })),
        });
      }

      return tx.service.update({
        where: { id },
        data: {
          name: dto.name,
          description: dto.description,
          serviceTypeId: dto.serviceTypeId,
          photos: dto.photos as Prisma.InputJsonValue,
        },
      });
    });

    await this.elasticsearchService.update({
      index: 'services',
      id: updatedService.id,
      doc: {
        name: updatedService.name,
        description: updatedService.description,
      },
    });

    await this.clearServicesCache();
    return updatedService;
  }

  async getSuggestions(query: string) {
    if (!query) {
      return [];
    }

    const { hits } = await this.elasticsearchService.search({
      index: 'services',
      query: {
        multi_match: {
          query,
          type: 'bool_prefix',
          fields: [
            'name',
            'name._2gram',
            'name._3gram',
            'description',
            'description._2gram',
            'description._3gram',
          ],
        },
      },
    });

    return hits.hits.map((hit) => hit._source);
  }
}
