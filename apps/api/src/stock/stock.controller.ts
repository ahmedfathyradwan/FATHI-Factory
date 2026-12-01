import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StockService } from './stock.service';
import { ReceiveStockDto } from './dto/receive-stock.dto';

@ApiTags('stock')
@Controller('stock')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  @Post('receive')
  receive(@Body() dto: ReceiveStockDto) {
    return this.stockService.receive(dto);
  }

  @Get()
  list() {
    return this.stockService.list();
  }

  @Get('movements')
  movements() {
    return this.stockService.movements();
  }
}
