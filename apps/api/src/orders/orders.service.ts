import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Order, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { displayStatus, DisplayStatus } from '../common/display-status';
import {
  daysSince,
  shortfallCans,
  suggestedSheets,
  thousandsToCans,
} from '../common/calc';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';

export type OrderWithType = Prisma.OrderGetPayload<{
  include: {
    canType: { include: { company: true; size: true } };
  };
}>;

export interface OrderView {
  id: number;
  canTypeId: number;
  companyId: number;
  company: string;
  name: string;
  sizeId: number;
  sizeLabel: string;
  sizeSortValue: number;
  quantityCans: number;
  stockCans: number;
  shortfallCans: number;
  suggestedSheets: number | null;
  orderDate: Date;
  daysSince: number;
  status: OrderStatus;
  displayStatus: DisplayStatus;
  inPrinting: boolean;
  needsAlert: boolean;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async create(dto: CreateOrderDto) {
    const quantityCans = thousandsToCans(dto.quantityThousands);
    const orderDate = new Date(dto.orderDate);
    if (Number.isNaN(orderDate.getTime())) {
      throw new BadRequestException('تاريخ الطلب غير صالح');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const company = await tx.company.findUnique({
          where: { id: dto.companyId },
        });
        if (!company) throw new BadRequestException('الشركة غير موجودة');

        const size = await tx.canSize.findUnique({ where: { id: dto.sizeId } });
        if (!size) throw new BadRequestException('حجم العبوة غير موجود');

        const canType = await tx.canType.upsert({
          where: {
            companyId_name_sizeId: {
              companyId: dto.companyId,
              name: dto.name,
              sizeId: dto.sizeId,
            },
          },
          update: {},
          create: {
            companyId: dto.companyId,
            name: dto.name,
            sizeId: dto.sizeId,
            stockCans: 0,
          },
        });

        const openOrder = await tx.order.findFirst({
          where: { canTypeId: canType.id, status: 'OPEN' },
        });

        if (openOrder) {
          if (openOrder.inPrinting && !dto.confirmPrintingMerge) {
            throw new ConflictException({
              message:
                'هذا النوع تحت الطباعة بالفعل، والكمية الإضافية غالبًا لم تُطبع بعد. هل تريد إضافتها للطلب المفتوح؟',
              code: 'ORDER_IN_PRINTING',
            });
          }

          const merged = await tx.order.update({
            where: { id: openOrder.id },
            data: { quantityCans: { increment: quantityCans } },
          });
          return { merged: true, order: merged };
        }

        const created = await tx.order.create({
          data: {
            canTypeId: canType.id,
            quantityCans,
            orderDate,
            status: 'OPEN',
          },
        });
        return { merged: false, order: created };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  async update(id: number, dto: UpdateOrderDto) {
    const quantityCans = thousandsToCans(dto.quantityThousands);
    const orderDate = new Date(dto.orderDate);
    if (Number.isNaN(orderDate.getTime())) {
      throw new BadRequestException('تاريخ الطلب غير صالح');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({ where: { id } });
        if (!order) throw new NotFoundException('الطلب غير موجود');
        if (order.status !== 'OPEN') {
          throw new BadRequestException({
            message: 'لا يمكن تعديل طلب غير مفتوح',
            code: 'ORDER_NOT_OPEN',
          });
        }

        const company = await tx.company.findUnique({
          where: { id: dto.companyId },
        });
        if (!company) throw new BadRequestException('الشركة غير موجودة');

        const size = await tx.canSize.findUnique({ where: { id: dto.sizeId } });
        if (!size) throw new BadRequestException('حجم العبوة غير موجود');

        const canType = await tx.canType.upsert({
          where: {
            companyId_name_sizeId: {
              companyId: dto.companyId,
              name: dto.name,
              sizeId: dto.sizeId,
            },
          },
          update: {},
          create: {
            companyId: dto.companyId,
            name: dto.name,
            sizeId: dto.sizeId,
            stockCans: 0,
          },
        });

        if (canType.id !== order.canTypeId) {
          const targetOpen = await tx.order.findFirst({
            where: { canTypeId: canType.id, status: 'OPEN' },
          });

          if (targetOpen) {
            if (targetOpen.inPrinting && !dto.confirmPrintingMerge) {
              throw new ConflictException({
                message:
                  'يوجد طلب مفتوح لهذا النوع تحت الطباعة بالفعل. هل تريد إضافة الكمية إليه؟',
                code: 'ORDER_IN_PRINTING',
              });
            }

            const merged = await tx.order.update({
              where: { id: targetOpen.id },
              data: { quantityCans: { increment: quantityCans } },
            });
            await tx.order.delete({ where: { id } });
            return { merged: true, order: merged };
          }
        }

        const updated = await tx.order.update({
          where: { id },
          data: { canTypeId: canType.id, quantityCans, orderDate },
        });
        return { merged: false, order: updated };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  async findAll(): Promise<OrderView[]> {
    const alertDays = await this.settings.getAlertDays();

    const [orders, latestReceives] = await Promise.all([
      this.prisma.order.findMany({
        include: { canType: { include: { company: true, size: true } } },
        orderBy: [
          { canType: { size: { sortValue: 'asc' } } },
          { orderDate: 'asc' },
          { id: 'asc' },
        ],
      }),
      this.prisma.stockMovement.findMany({
        where: { type: 'RECEIVE' },
        orderBy: { createdAt: 'desc' },
        distinct: ['canTypeId'],
      }),
    ]);

    const cansPerSheetByType = new Map<number, number | null>();
    for (const movement of latestReceives) {
      cansPerSheetByType.set(movement.canTypeId, movement.cansPerSheet);
    }

    const views = orders.map((order) =>
      this.toView(
        order,
        alertDays,
        cansPerSheetByType.get(order.canTypeId) ?? null,
      ),
    );

    return views.sort(
      (a, b) =>
        Number(a.status !== 'OPEN') - Number(b.status !== 'OPEN') ||
        a.sizeSortValue - b.sizeSortValue ||
        a.orderDate.getTime() - b.orderDate.getTime() ||
        a.id - b.id,
    );
  }

  private toView(
    order: OrderWithType,
    alertDays: number,
    cansPerSheet: number | null,
  ): OrderView {
    const stockCans = order.canType.stockCans;
    const computed = displayStatus(
      {
        status: order.status,
        inPrinting: order.inPrinting,
        quantityCans: order.quantityCans,
      },
      stockCans,
    );

    const shortfall =
      order.status === 'OPEN'
        ? shortfallCans(order.quantityCans, stockCans)
        : 0;

    const days = daysSince(order.orderDate);
    const needsAlert =
      order.status === 'OPEN' && computed !== 'READY' && days > alertDays;

    return {
      id: order.id,
      canTypeId: order.canTypeId,
      companyId: order.canType.companyId,
      company: order.canType.company.name,
      name: order.canType.name,
      sizeId: order.canType.sizeId,
      sizeLabel: order.canType.size.label,
      sizeSortValue: order.canType.size.sortValue,
      quantityCans: order.quantityCans,
      stockCans,
      shortfallCans: shortfall,
      suggestedSheets: suggestedSheets(shortfall, cansPerSheet),
      orderDate: order.orderDate,
      daysSince: days,
      status: order.status,
      displayStatus: computed,
      inPrinting: order.inPrinting,
      needsAlert,
    };
  }

  async setPrinting(id: number, inPrinting: boolean) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('الطلب غير موجود');
    if (order.status !== 'OPEN') {
      throw new BadRequestException({
        message: 'لا يمكن تعديل حالة الطباعة لطلب غير مفتوح',
        code: 'ORDER_NOT_OPEN',
      });
    }

    const updated: Order = await this.prisma.order.update({
      where: { id },
      data: { inPrinting },
    });
    return updated;
  }

  async complete(id: number) {
    return this.prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id },
          include: { canType: true },
        });
        if (!order) throw new NotFoundException('الطلب غير موجود');
        if (order.status !== 'OPEN') {
          throw new BadRequestException({
            message: 'لا يمكن تصنيع طلب غير مفتوح',
            code: 'ORDER_NOT_OPEN',
          });
        }

        const deducted = await tx.canType.updateMany({
          where: {
            id: order.canTypeId,
            stockCans: { gte: order.quantityCans },
          },
          data: { stockCans: { decrement: order.quantityCans } },
        });

        if (deducted.count === 0) {
          const shortfall = order.quantityCans - order.canType.stockCans;
          throw new BadRequestException({
            message: `رصيد المخزن غير كافٍ، الناقص ${shortfall} عبوة`,
            code: 'INSUFFICIENT_STOCK',
            requiredCans: order.quantityCans,
            availableCans: order.canType.stockCans,
            shortfallCans: Math.max(0, shortfall),
          });
        }

        await tx.stockMovement.create({
          data: {
            canTypeId: order.canTypeId,
            type: 'CONSUME',
            cans: order.quantityCans,
            orderId: order.id,
          },
        });

        return tx.order.update({
          where: { id },
          data: { status: 'DONE', inPrinting: false },
          include: { canType: { include: { company: true, size: true } } },
        });
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  async remove(id: number) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('الطلب غير موجود');
    if (order.status !== 'OPEN') {
      throw new BadRequestException({
        message: 'لا يمكن حذف طلب غير مفتوح',
        code: 'ORDER_NOT_OPEN',
      });
    }

    await this.prisma.order.delete({ where: { id } });
    return { ok: true };
  }
}
