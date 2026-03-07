import { IsOptional, IsString, IsEnum, IsArray, ValidateNested, IsDateString, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { CheckLive, SoldStatus } from './filter-accounts.dto';

export enum UpdateMode {
  LIVE_DIE = 'live_die',
  FULL_DATA = 'full_data',
  CUSTOM = 'custom',
  EMAIL_LIST = 'email_list',
}

export class LiveDieUpdateDto {
  @IsString()
  email: string;

  @IsOptional()
  @IsString()
  password?: string;

  @IsEnum(CheckLive)
  status: CheckLive;
}

export class FullDataUpdateDto {
  @IsString()
  email: string;

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsString()
  q1?: string;

  @IsOptional()
  @IsString()
  q2?: string;

  @IsOptional()
  @IsString()
  q3?: string;

  @IsOptional()
  @IsString()
  dob?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  garciaEric?: string;

  @IsOptional()
  @IsString()
  seller?: string;

  @IsOptional()
  @IsString()
  icloudType?: string;

  @IsOptional()
  @IsString()
  checkLive?: string;

  @IsOptional()
  @IsString()
  soldStatus?: string;

  @IsOptional()
  @IsString()
  customer?: string;

  @IsOptional()
  @IsString()
  dateBuy?: string;

  @IsOptional()
  @IsString()
  dateSell?: string;

  @IsOptional()
  @IsString()
  warrantyDate?: string;

  @IsOptional()
  @IsString()
  info1?: string;

  @IsOptional()
  @IsString()
  info2?: string;

  @IsOptional()
  @IsString()
  info3?: string;

  @IsOptional()
  @IsString()
  afterCheck?: string;

  @IsOptional()
  @IsString()
  created?: string;

  @IsOptional()
  @IsString()
  dateChange?: string;
}

export class CustomUpdateDto {
  @IsArray()
  ids: number[];

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsString()
  q1?: string;

  @IsOptional()
  @IsString()
  q2?: string;

  @IsOptional()
  @IsString()
  q3?: string;

  @IsOptional()
  @IsString()
  dob?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  seller?: string;

  @IsOptional()
  @IsString()
  icloudType?: string;

  @IsOptional()
  @IsString()
  warrantyDate?: string;

  @IsOptional()
  @IsEnum(CheckLive)
  checkLive?: CheckLive;

  @IsOptional()
  @IsEnum(SoldStatus)
  soldStatus?: SoldStatus;

  @IsOptional()
  @IsString()
  customer?: string;

  @IsOptional()
  @IsString()
  dateBuy?: string;

  @IsOptional()
  @IsString()
  dateSell?: string;

  @IsOptional()
  @IsString()
  info1?: string;

  @IsOptional()
  @IsString()
  info2?: string;

  @IsOptional()
  @IsString()
  info3?: string;
}

export class EmailListUpdateDto {
  @IsArray()
  @IsString({ each: true })
  emails: string[];

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsString()
  q1?: string;

  @IsOptional()
  @IsString()
  q2?: string;

  @IsOptional()
  @IsString()
  q3?: string;

  @IsOptional()
  @IsString()
  dob?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  seller?: string;

  @IsOptional()
  @IsString()
  icloudType?: string;

  @IsOptional()
  @IsString()
  warrantyDate?: string;

  @IsOptional()
  @IsEnum(CheckLive)
  checkLive?: CheckLive;

  @IsOptional()
  @IsEnum(SoldStatus)
  soldStatus?: SoldStatus;

  @IsOptional()
  @IsString()
  customer?: string;

  @IsOptional()
  @IsString()
  dateBuy?: string;

  @IsOptional()
  @IsString()
  dateSell?: string;

  @IsOptional()
  @IsString()
  info1?: string;

  @IsOptional()
  @IsString()
  info2?: string;

  @IsOptional()
  @IsString()
  info3?: string;
}

export class BatchUpdateDto {
  @IsEnum(UpdateMode)
  mode: UpdateMode;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LiveDieUpdateDto)
  liveDieUpdates?: LiveDieUpdateDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FullDataUpdateDto)
  fullDataUpdates?: FullDataUpdateDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => CustomUpdateDto)
  customUpdate?: CustomUpdateDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EmailListUpdateDto)
  emailListUpdate?: EmailListUpdateDto;

  @IsOptional()
  @IsBoolean()
  autoDieOthers?: boolean; // For live_die mode
}
