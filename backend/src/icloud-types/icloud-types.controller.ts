import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseIntPipe } from '@nestjs/common';
import { IcloudTypesService } from './icloud-types.service';

@Controller('icloud-types')
export class IcloudTypesController {
  constructor(private readonly icloudTypesService: IcloudTypesService) {}

  @Get()
  findAll() {
    return this.icloudTypesService.findAll();
  }

  @Get('search')
  searchByKeyword(@Query('keyword') keyword: string) {
    return this.icloudTypesService.searchByKeyword(keyword);
  }

  @Post()
  create(@Body('name') name: string, @Body('keywords') keywords: string[]) {
    return this.icloudTypesService.create(name, keywords);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body('name') name: string, @Body('keywords') keywords: string[]) {
    return this.icloudTypesService.update(id, name, keywords);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.icloudTypesService.remove(id);
  }
}
