import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { Booking, Prisma } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private prisma: PrismaService) {}

  async create(
    createBookingDto: CreateBookingDto,
    clientId: string,
  ): Promise<Booking> {
    const { serviceVariationId, startTime } = createBookingDto;
    const bookingStartTime = new Date(startTime);

    return await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const serviceVariation = await tx.serviceVariation.findUnique({
          where: { id: serviceVariationId },
          include: { service: true },
        });

        if (!serviceVariation) {
          throw new NotFoundException('Variação de serviço não encontrada.');
        }

        const { durationMinutes, service } = serviceVariation;
        const providerId = service.providerId;

        const bookingEndTime = new Date(
          bookingStartTime.getTime() + durationMinutes * 60000,
        );

        const overlappingBooking = await tx.booking.findFirst({
          where: {
            providerId,
            status: 'CONFIRMED',
            startTime: {
              lt: bookingEndTime,
            },
            endTime: {
              gt: bookingStartTime,
            },
          },
        });

        if (overlappingBooking) {
          throw new ConflictException(
            'O horário selecionado não está mais disponível.',
          );
        }

        const availabilityBlock = await tx.availability.findFirst({
          where: {
            providerId: providerId,
            startTime: { lte: bookingStartTime },
            endTime: { gte: bookingEndTime },
          },
        });

        if (!availabilityBlock) {
          throw new BadRequestException(
            'O prestador não está disponível neste horário.',
          );
        } else {
          await tx.availability.update({
            where: { id: availabilityBlock.id },
            data: { available: false },
          });
        }

        const newBooking = await tx.booking.create({
          data: {
            startTime: bookingStartTime,
            endTime: bookingEndTime,
            clientId: clientId,
            providerId: providerId,
            serviceVariationId: serviceVariationId,
          },
        });

        return newBooking;
      },
    );
  }

  async findAll(clientId: string): Promise<Booking[]> {
    return this.prisma.booking.findMany({
      where: { clientId: clientId },
      include: {
        serviceVariation: {
          include: {
            service: { include: { provider: true } },
          },
        },
        review: true,
      },
    });
  }

  async findBookingsByProvider(providerId: string, status?: string) {
    const where: Prisma.BookingWhereInput = { providerId };
    if (status && status !== 'all') {
      where.status = status;
    }

    return this.prisma.booking.findMany({
      where,
      include: {
        client: { select: { name: true, id: true } },
        serviceVariation: {
          include: {
            service: { select: { name: true } },
          },
        },
        review: true,
      },
      orderBy: {
        startTime: 'asc',
      },
    });
  }

  async findBookingForReview(bookingId: string, clientId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        review: true,
        serviceVariation: { include: { service: true } },
      },
    });

    if (!booking) throw new NotFoundException('Contratação não encontrada.');
    if (booking.clientId !== clientId)
      throw new ForbiddenException('Acesso negado.');

    return booking;
  }

  async updateBookingStatus(
    bookingId: string,
    providerId: string,
    status: 'CANCELLED' | 'COMPLETED',
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Reserva não encontrada.');
    }
    if (booking.providerId !== providerId) {
      throw new ForbiddenException('Acesso negado.');
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: { status },
    });
  }
}
