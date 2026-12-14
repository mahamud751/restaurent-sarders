import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { MGMT, Public, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { AuthUser } from '../common/types';
import {
  CreateReservationDto,
  PublicReservationDto,
  ReservationEntity,
  ReservationQueryDto,
  ReservationStatusDto,
  UpdateReservationDto,
} from './dto/reservation.dto';
import { ReservationsService } from './reservations.service';

@ApiTags('Reservations')
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'List reservations ordered by dateTime' })
  @ApiOkResponse({ type: [ReservationEntity] })
  findAll(@Query() query: ReservationQueryDto) {
    return this.reservations.findAll(query);
  }

  @Public()
  @Post('public')
  @ApiOperation({ summary: 'Public website booking (status PENDING)' })
  @ApiCreatedResponse({ type: ReservationEntity })
  createPublic(@Body() dto: PublicReservationDto) {
    return this.reservations.createPublic(dto);
  }

  @ApiBearerAuth()
  @Get(':id')
  @ApiOperation({ summary: 'Get a reservation' })
  @ApiOkResponse({ type: ReservationEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservations.findOne(id);
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Create a reservation (staff)' })
  @ApiCreatedResponse({ type: ReservationEntity })
  create(@Body() dto: CreateReservationDto, @CurrentUser() user: AuthUser) {
    return this.reservations.create(dto, user.id);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Update a reservation' })
  @ApiOkResponse({ type: ReservationEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateReservationDto, @CurrentUser() user: AuthUser) {
    return this.reservations.update(id, dto, user.id);
  }

  @ApiBearerAuth()
  @Patch(':id/status')
  @ApiOperation({ summary: 'Change reservation status (SEATED → table OCCUPIED, CONFIRMED within 2h → RESERVED)' })
  @ApiOkResponse({ type: ReservationEntity })
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReservationStatusDto, @CurrentUser() user: AuthUser) {
    return this.reservations.setStatus(id, dto.status, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a reservation (Mgmt)' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.reservations.remove(id, user.id);
  }
}
