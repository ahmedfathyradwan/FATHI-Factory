import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { totalCans } from '../common/calc';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { UpdateCanTypeDto } from './dto/update-can-type.dto';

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

  async update(id: number, dto: UpdateCanTypeDto) {
    const hasParcelFields =
      dto.sheets !== undefined || dto.cansPerSheet !== undefined;
    if (hasParcelFields && (dto.sheets === undefined || dto.cansPerSheet === undefined)) {
      throw new BadRequestException('يجب إدخال عدد الأفرخ وعبوات/فرخ معًا');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const canType = await tx.canType.findUnique({ where: { id } });
        if (!canType) throw new NotFoundException('نوع العبوة غير موجود');

        const company = await tx.company.findUnique({
          where: { id: dto.companyId },
        });
        if (!company) throw new BadRequestException('الشركة غير موجودة');

        const size = await tx.canSize.findUnique({ where: { id: dto.sizeId } });
        if (!size) throw new BadRequestException('حجم العبوة غير موجود');

        const duplicate = await tx.canType.findUnique({
          where: {
            companyId_name_sizeId: {
              companyId: dto.companyId,
              name: dto.name,
              sizeId: dto.sizeId,
            },
          },
        });
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException({
            message: 'يوجد طرد آخر بنفس الاسم والحجم لنفس الشركة',
            code: 'CAN_TYPE_EXISTS',
            existingId: duplicate.id,
          });
        }

        if (hasParcelFields) {
          const lastReceive = await tx.stockMovement.findFirst({
            where: { canTypeId: id, type: 'RECEIVE' },
            orderBy: { createdAt: 'desc' },
          });
          if (!lastReceive) {
            throw new BadRequestException({
              message: 'لا يوجد طرد مسجل لهذا النوع لتعديل أفرخه',
              code: 'NO_PARCEL',
            });
          }

          await tx.stockMovement.update({
            where: { id: lastReceive.id },
            data: {
              sheets: dto.sheets,
              cansPerSheet: dto.cansPerSheet,
              cans: totalCans(dto.sheets!, dto.cansPerSheet!),
            },
          });
        }

        const updated = await tx.canType.update({
          where: { id },
          data: {
            companyId: dto.companyId,
            name: dto.name,
            sizeId: dto.sizeId,
            stockCans: dto.stockCans,
          },
          include: { company: true, size: true },
        });

        const delta = dto.stockCans - canType.stockCans;
        if (delta !== 0) {
          await tx.stockMovement.create({
            data: { canTypeId: id, type: 'ADJUST', cans: delta },
          });
        }

        return { canType: updated, before: canType.stockCans, after: updated.stockCans };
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

    const latestByType = new Map<
      number,
      { sheets: number | null; cansPerSheet: number | null }
    >();
    for (const movement of latestReceives) {
      latestByType.set(movement.canTypeId, {
        sheets: movement.sheets,
        cansPerSheet: movement.cansPerSheet,
      });
    }

    return types.map((type) => {
      const latest = latestByType.get(type.id);
      return {
        ...type,
        lastSheets: latest?.sheets ?? null,
        lastCansPerSheet: latest?.cansPerSheet ?? null,
      };
    });
  }

  movements() {
    return this.prisma.stockMovement.findMany({
      include: { canType: { include: { company: true, size: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
