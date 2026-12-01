import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { totalCans } from '../common/calc';
import { ReceiveStockDto } from './dto/receive-stock.dto';

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  async receive(dto: ReceiveStockDto) {
    return this.prisma.$transaction(
      async (tx) => {
        const company = await tx.company.findUnique({
          where: { id: dto.companyId },
        });
        if (!company) throw new BadRequestException('الشركة غير موجودة');

        const size = await tx.canSize.findUnique({ where: { id: dto.sizeId } });
        if (!size) throw new BadRequestException('حجم العبوة غير موجود');

        const cans = totalCans(dto.sheets, dto.cansPerSheet);

        const existing = await tx.canType.findUnique({
          where: {
            companyId_name_sizeId: {
              companyId: dto.companyId,
              name: dto.name,
              sizeId: dto.sizeId,
            },
          },
        });

        const canType =
          existing ??
          (await tx.canType.create({
            data: {
              companyId: dto.companyId,
              name: dto.name,
              sizeId: dto.sizeId,
              stockCans: 0,
            },
          }));

        const updated = await tx.canType.update({
          where: { id: canType.id },
          data: { stockCans: { increment: cans } },
          include: { company: true, size: true },
        });

        const movement = await tx.stockMovement.create({
          data: {
            canTypeId: canType.id,
            type: 'RECEIVE',
            sheets: dto.sheets,
            cansPerSheet: dto.cansPerSheet,
            cans,
          },
        });

        return {
          canType: updated,
          movement,
          before: existing?.stockCans ?? 0,
          after: updated.stockCans,
        };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  async list() {
    const [types, latestReceives] = await Promise.all([
      this.prisma.canType.findMany({
        include: { company: true, size: true },
        orderBy: [
          { company: { name: 'asc' } },
          { size: { sortValue: 'asc' } },
          { name: 'asc' },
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

    return types.map((type) => ({
      ...type,
      lastCansPerSheet: cansPerSheetByType.get(type.id) ?? null,
    }));
  }

  movements() {
    return this.prisma.stockMovement.findMany({
      include: { canType: { include: { company: true, size: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
