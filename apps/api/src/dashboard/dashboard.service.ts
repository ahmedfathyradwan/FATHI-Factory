import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { DisplayStatus } from '../common/display-status';

const EMPTY_COUNTS: Record<DisplayStatus, number> = {
  UNAVAILABLE: 0,
  PRINTING: 0,
  READY: 0,
  DONE: 0,
  CANCELLED: 0,
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
  ) {}

  async get() {
    const [orders, stockSum] = await Promise.all([
      this.ordersService.findAll(),
      this.prisma.canType.aggregate({ _sum: { stockCans: true } }),
    ]);

    const counts: Record<DisplayStatus, number> = { ...EMPTY_COUNTS };
    for (const order of orders) {
      counts[order.displayStatus] += 1;
    }

    const shortfalls = orders
      .filter((order) => order.status === 'OPEN' && order.shortfallCans > 0)
      .map((order) => ({
        orderId: order.id,
        canTypeId: order.canTypeId,
        company: order.company,
        name: order.name,
        sizeLabel: order.sizeLabel,
        sizeSortValue: order.sizeSortValue,
        requiredCans: order.quantityCans,
        availableCans: order.stockCans,
        shortfallCans: order.shortfallCans,
        suggestedSheets: order.suggestedSheets,
        displayStatus: order.displayStatus,
        daysSince: order.daysSince,
        needsAlert: order.needsAlert,
      }));

    return {
      counts,
      totalOrders: orders.length,
      openOrders: orders.filter((order) => order.status === 'OPEN').length,
      totalStockCans: stockSum._sum.stockCans ?? 0,
      shortfalls,
    };
  }
}
