import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StockService } from './stock.service';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { UpdateCanTypeDto } from './dto/update-can-type.dto';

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

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCanTypeDto,
  ) {
    return this.stockService.update(id, dto);
  }
}
