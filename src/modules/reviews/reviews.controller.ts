import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { Roles } from '../auth/roles/role.decorator';
import { Role } from '@prisma/client';
import { RolesGuard } from '../auth/roles/role.guard';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './create-review.dto';

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('bookings/:bookingId/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CLIENT)
  create(
    @Request() req: { user: { id: string } },
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() createReviewDto: CreateReviewDto,
  ) {
    const clientId = req.user.id;
    return this.reviewsService.create(clientId, bookingId, createReviewDto);
  }

  @Get('services/:serviceId/reviews')
  findByService(@Param('serviceId', ParseUUIDPipe) serviceId: string) {
    return this.reviewsService.findByService(serviceId);
  }
}
