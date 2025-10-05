/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateReviewDto } from './create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  async create(clientId: string, bookingId: string, dto: CreateReviewDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { review: true },
    });

    if (!booking) throw new NotFoundException('Contratação não encontrada.');
    if (booking.clientId !== clientId)
      throw new ForbiddenException('Você não pode avaliar esta contratação.');
    if (booking.status !== 'COMPLETED')
      throw new BadRequestException(
        'Só é possível avaliar serviços concluídos.',
      );
    if (booking.review)
      throw new BadRequestException('Este serviço já foi avaliado.');

    return this.prisma.review.create({
      data: {
        rating: dto.rating,
        comment: dto.comment,
        bookingId: bookingId,
        clientId: clientId,
      },
    });
  }

  async findByService(serviceId: string) {
    return await this.prisma.review.findMany({
      where: {
        booking: {
          serviceVariation: {
            serviceId: serviceId,
          },
        },
      },
      include: {
        client: {
          select: { name: true },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
