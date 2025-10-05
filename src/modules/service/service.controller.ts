import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  Query,
  Param,
  ParseUUIDPipe,
  Delete,
  Put,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/role.guard';
import { Roles } from '../auth/roles/role.decorator';
import { Role } from '@prisma/client';
import { CreateServiceDto } from './dto/create-service.dto';
import { ServiceService } from './service.service';
import { FindServicesQueryDto } from './dto/find-services-query.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { QueryCacheInterceptor } from 'src/@shared/interceptors/CacheKey';

@Controller('services')
export class ServiceController {
  constructor(private readonly serviceService: ServiceService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  create(
    @Body() createServiceDto: CreateServiceDto,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.serviceService.create(createServiceDto, providerId);
  }

  @Get('suggest')
  getSuggestions(@Query('q') query: string) {
    console.log('Query:', query);
    return this.serviceService.getSuggestions(query);
  }

  @Get()
  @UseInterceptors(QueryCacheInterceptor)
  findAll(@Query() query: FindServicesQueryDto) {
    return this.serviceService.findAll(query);
  }

  @Get(':id/provider-details')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  getProviderServiceDetails(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.serviceService.findServiceForEditing(id, providerId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.serviceService.findOne(id);
  }

  @Get('provider/my-services')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  findMyServices(@Request() req: { user: { id: string } }) {
    const providerId = req.user.id;
    return this.serviceService.findServicesByProvider(providerId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    const providerId = req.user.id;
    return this.serviceService.remove(id, providerId);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateServiceDto: UpdateServiceDto,
    @Request() req: { user: { id: string } },
  ) {
    console.log('Updating service, service ID:', updateServiceDto);
    const providerId = req.user.id;
    return this.serviceService.update(id, providerId, updateServiceDto);
  }
}
