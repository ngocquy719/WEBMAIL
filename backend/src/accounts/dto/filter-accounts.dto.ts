import { IsOptional, IsString, IsInt, IsEnum, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export enum CheckLive {
  LIVE = 'LIVE',
  DIE = 'DIE',
  UNLOCK = 'UNLOCK',
}

export enum SoldStatus {
  AVAILABLE = 'AVAILABLE',
  SOLD = 'SOLD',
  REMOVE = 'REMOVE',
  CHECK = 'CHECK',
}

export class FilterAccountsDto {
  @IsOptional()
  @IsString()
  search?: string;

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

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  limit?: number = 50;
}
