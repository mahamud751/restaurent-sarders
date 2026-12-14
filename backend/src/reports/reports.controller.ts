import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MGMT, Roles } from '../common/decorators/auth.decorators';
import { DateRangeQueryDto } from '../common/dto/date-range.dto';
import {
  CategoryReportDto,
  DashboardReportDto,
  OrderTypeReportDto,
  PaymentMethodReportDto,
  SalesReportDto,
  SalesReportQueryDto,
  StaffReportDto,
  TopItemReportDto,
  TopItemsQueryDto,
} from './dto/reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  @Roles(...MGMT, Role.CASHIER)
  @ApiOperation({ summary: 'Dashboard KPIs, recent orders, top items, and hourly sales' })
  @ApiOkResponse({ type: DashboardReportDto })
  dashboard(@Query() query: DateRangeQueryDto) {
    return this.reports.dashboard(query);
  }

  @Get('sales')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Sales summary and time-series (grouped by day, week, or month)' })
  @ApiOkResponse({ type: SalesReportDto })
  sales(@Query() query: SalesReportQueryDto) {
    return this.reports.sales(query);
  }

  @Get('top-items')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Top selling menu items by revenue' })
  @ApiOkResponse({ type: [TopItemReportDto] })
  topItems(@Query() query: TopItemsQueryDto) {
    return this.reports.topItems(query);
  }

  @Get('categories')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Sales breakdown by menu category' })
  @ApiOkResponse({ type: [CategoryReportDto] })
  categories(@Query() query: DateRangeQueryDto) {
    return this.reports.categories(query);
  }

  @Get('payment-methods')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Payment breakdown by method (CASH, CARD, MOBILE)' })
  @ApiOkResponse({ type: [PaymentMethodReportDto] })
  paymentMethods(@Query() query: DateRangeQueryDto) {
    return this.reports.paymentMethods(query);
  }

  @Get('staff')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Sales performance by staff member' })
  @ApiOkResponse({ type: [StaffReportDto] })
  staff(@Query() query: DateRangeQueryDto) {
    return this.reports.staff(query);
  }

  @Get('order-types')
  @Roles(...MGMT)
  @ApiOperation({ summary: 'Sales breakdown by order type (DINE_IN, TAKEAWAY, DELIVERY)' })
  @ApiOkResponse({ type: [OrderTypeReportDto] })
  orderTypes(@Query() query: DateRangeQueryDto) {
    return this.reports.orderTypes(query);
  }
}
