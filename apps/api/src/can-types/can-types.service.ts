import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CanTypesService {
  constructor(private readonly prisma: PrismaService) {}

  async names(companyId: number): Promise<string[]> {
    const rows = await this.prisma.canType.findMany({
      where: { companyId },
      select: { name: true },
      distinct: ['name'],
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => row.name);
  }

  async find(companyId: number, name: string, sizeId: number) {
    const canType = await this.prisma.canType.findUnique({
      where: { companyId_name_sizeId: { companyId, name, sizeId } },
      include: { company: true, size: true },
    });

    if (!canType) {
      return { canType: null, stockCans: 0, lastCansPerSheet: null };
    }

    const lastReceive = await this.prisma.stockMovement.findFirst({
      where: { canTypeId: canType.id, type: 'RECEIVE' },
      orderBy: { createdAt: 'desc' },
    });

    return {
      canType,
      stockCans: canType.stockCans,
      lastCansPerSheet: lastReceive?.cansPerSheet ?? null,
    };
  }
}
