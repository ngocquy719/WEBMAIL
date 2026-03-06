import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseIntPipe, HttpCode, HttpStatus } from '@nestjs/common';
import { AccountsService } from './accounts.service';
import { FilterAccountsDto } from './dto/filter-accounts.dto';
import { ExportAccountsDto } from './dto/export-accounts.dto';
import { BatchUpdateDto } from './dto/update-accounts.dto';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  // GET /accounts - List all accounts with filters
  @Get()
  findAll(@Query() filterDto: FilterAccountsDto) {
    return this.accountsService.findAll(filterDto);
  }

  // GET /accounts/:id - Get single account
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.accountsService.findOne(id);
  }

  // POST /accounts - Create new account
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: any) {
    return this.accountsService.create(createDto);
  }

  // PUT /accounts/:id - Update account
  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() updateDto: any) {
    return this.accountsService.update(id, updateDto);
  }

  // DELETE /accounts/:id - Delete account
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.accountsService.remove(id);
  }

  // POST /accounts/bulk-delete - Bulk delete accounts
  @Post('bulk-delete')
  bulkDelete(@Body() body: { ids: number[] }) {
    return this.accountsService.bulkDelete(body.ids);
  }

  // POST /accounts/bulk-create - Bulk create accounts
  @Post('bulk-create')
  bulkCreate(@Body() body: { accounts: any[] }) {
    return this.accountsService.bulkCreate(body.accounts);
  }

  // POST /accounts/export - Export accounts with filters and actions
  @Post('export')
  exportAccounts(@Body() exportDto: ExportAccountsDto) {
    return this.accountsService.exportAccounts(exportDto);
  }

  // POST /accounts/batch-update - Batch update (live/die, full data, custom)
  @Post('batch-update')
  batchUpdate(@Body() batchDto: BatchUpdateDto) {
    return this.accountsService.batchUpdate(batchDto);
  }
}
