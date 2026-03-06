import { IsOptional, IsString, IsInt, IsEnum, IsBoolean, IsDateString, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { CheckLive, SoldStatus } from './filter-accounts.dto';

export enum ExportFormat {
  CSV = 'csv',
  TXT = 'txt',
  JSON = 'json',
}

export enum PostExportAction {
  NONE = 'none',
  MARK_SOLD = 'mark_sold',
  MARK_CHECK = 'mark_check',
  MARK_REMOVE = 'mark_remove',
}

export class ExportAccountsDto {
  // Filters
  @IsOptional()
  @IsInt()
  idFrom?: number;

  @IsOptional()
  @IsInt()
  idTo?: number;

  @IsOptional()
  @IsInt()
  limit?: number;

  @IsOptional()
  @IsString()
  icloudType?: string;

  @IsOptional()
  @IsString()
  seller?: string;

  @IsOptional()
  @IsEnum(CheckLive)
  checkLive?: CheckLive;

  @IsOptional()
  @IsEnum(SoldStatus)
  soldStatus?: SoldStatus;

  // Post-export action
  @IsEnum(PostExportAction)
  postAction: PostExportAction;

  @IsOptional()
  @IsString()
  customer?: string;

  @IsOptional()
  @IsDateString()
  dateSell?: string;

  // Export format
  @IsEnum(ExportFormat)
  format: ExportFormat;

  @IsOptional()
  @IsString()
  template?: string; // Custom template like "{icloud}|{password}|{q1}|{q2}|{q3}|{dob}"

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  fields?: string[]; // Specific fields to export
}
