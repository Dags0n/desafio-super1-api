import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  Patch,
  Query,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/role.guard';
import { Roles } from '../auth/roles/role.decorator';
import { Role } from '@prisma/client';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CLIENT)
  create(
    @Body() createBookingDto: CreateBookingDto,
    @Request() req: { user: { id: string } },
  ) {
    const clientId = req.user.id;
    return this.bookingsService.create(createBookingDto, clientId);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CLIENT)
  findAll(@Request() req: { user: { id: string } }) {
    const clientId = req.user.id;
    return this.bookingsService.findAll(clientId);
  }

  @Get('provider')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  findProviderBookings(
    @Request() req: { user: { id: string } },
    @Query('status') status?: string,
  ) {
    const providerId = req.user.id;
    return this.bookingsService.findBookingsByProvider(providerId, status);
  }

  @Get(':id/details')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CLIENT)
  findBookingDetailsForReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const clientId = req.user.id;
    return this.bookingsService.findBookingForReview(id, clientId);
  }

  @Patch(':id/provider-cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  providerCancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.bookingsService.updateBookingStatus(
      id,
      providerId,
      'CANCELLED',
    );
  }

  @Patch(':id/complete')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  completeBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.bookingsService.updateBookingStatus(
      id,
      providerId,
      'COMPLETED',
    );
  }
}
