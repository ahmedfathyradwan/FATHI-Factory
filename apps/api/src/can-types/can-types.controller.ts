import { Controller, Get, Query, ParseIntPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CanTypesService } from './can-types.service';

@ApiTags('can-types')
@Controller()
export class CanTypesController {
  constructor(private readonly canTypesService: CanTypesService) {}

  @Get('can-names')
  names(@Query('companyId', ParseIntPipe) companyId: number) {
    return this.canTypesService.names(companyId);
  }

  @Get('can-types/find')
  find(
    @Query('companyId', ParseIntPipe) companyId: number,
    @Query('name') name: string,
    @Query('sizeId', ParseIntPipe) sizeId: number,
  ) {
    return this.canTypesService.find(companyId, name ?? '', sizeId);
  }
}
