import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const ALERT_DAYS_KEY = 'alertDays';
const DEFAULT_ALERT_DAYS = 7;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAlertDays(): Promise<number> {
    const setting = await this.prisma.setting.findUnique({ where: { key: ALERT_DAYS_KEY } });
    const value = Number(setting?.value);
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_ALERT_DAYS;
  }

  async get() {
    return { alertDays: await this.getAlertDays() };
  }

  async updateAlertDays(alertDays: number) {
    await this.prisma.setting.upsert({
      where: { key: ALERT_DAYS_KEY },
      update: { value: String(alertDays) },
      create: { key: ALERT_DAYS_KEY, value: String(alertDays) },
    });
    return { alertDays };
  }
}
