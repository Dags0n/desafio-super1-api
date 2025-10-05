import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  Delete,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/role.guard';
import { Roles } from '../auth/roles/role.decorator';
import { Role } from '@prisma/client';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { AvailabilityService } from './availability.service';

@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  create(
    @Body() createAvailabilityDto: CreateAvailabilityDto,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.availabilityService.create(createAvailabilityDto, providerId);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  findMine(@Request() req: { user: { id: string } }) {
    const providerId = req.user.id;
    return this.availabilityService.findAvailabilitiesByProvider(providerId);
  }

  @Get('provider/:providerId')
  findAvailabilityByProvider(
    @Param('providerId', ParseUUIDPipe) providerId: string,
  ) {
    return this.availabilityService.findAvailabilitiesByProvider(providerId);
  }

  @Post('bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  createBulk(
    @Body() slots: CreateAvailabilityDto[],
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.availabilityService.createMany(slots, providerId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.availabilityService.remove(id, providerId);
  }
}
