import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterAccountsDto } from './dto/filter-accounts.dto';
import { ExportAccountsDto, PostExportAction, ExportFormat } from './dto/export-accounts.dto';
import { BatchUpdateDto, UpdateMode } from './dto/update-accounts.dto';

// Smart date parser: handles many messy formats
// DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD, DD.MM.YYYY, YYYYMMDD, "Jan 1 1990", etc.
function tryParseDate(value: string): Date | null {
  if (!value || !value.trim()) return null;
  const s = value.trim();

  // ISO or standard format JS can parse
  const direct = new Date(s);
  if (!isNaN(direct.getTime()) && direct.getFullYear() > 1900 && direct.getFullYear() < 2100) {
    return direct;
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (4-digit year)
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const ai = parseInt(m[1]), bi = parseInt(m[2]), yi = parseInt(m[3]);
    if (ai > 12 && bi <= 12) return new Date(yi, bi - 1, ai);
    if (bi > 12 && ai <= 12) return new Date(yi, ai - 1, bi);
    // Ambiguous: assume DD/MM/YYYY
    return new Date(yi, bi - 1, ai);
  }

  // DD/MM/YY or DD-MM-YY (2-digit year)
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2})$/);
  if (m) {
    const ai = parseInt(m[1]), bi = parseInt(m[2]);
    const yi = parseInt(m[3]) + (parseInt(m[3]) > 50 ? 1900 : 2000);
    if (ai > 12 && bi <= 12) return new Date(yi, bi - 1, ai);
    if (bi > 12 && ai <= 12) return new Date(yi, ai - 1, bi);
    return new Date(yi, bi - 1, ai);
  }

  // YYYY/MM/DD
  m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
  if (m) {
    const d = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
    if (!isNaN(d.getTime())) return d;
  }

  // YYYYMMDD compact
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    const d = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
    if (!isNaN(d.getTime())) return d;
  }

  // Month name formats: "Jan 1, 1990", "1 Jan 1990", etc.
  if (/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d;
  }

  return null;
}

@Injectable()
export class AccountsService {
  constructor(private prisma: PrismaService) {}

  async findAll(filterDto: FilterAccountsDto) {
    const { search, icloudType, seller, checkLive, soldStatus, sortBy = 'id', sortOrder = 'desc', page = 1, limit = 50 } = filterDto;

    const where: any = {};

    if (search) {
      where.OR = [
        { icloud: { contains: search } },
        { customer: { contains: search } },
      ];
    }

    if (icloudType) {
      where.icloudType = { name: icloudType };
    }

    if (seller) {
      where.seller = { name: seller };
    }

    if (checkLive) {
      where.checkLive = checkLive;
    }

    if (soldStatus) {
      where.soldStatus = soldStatus;
    }

    const [total, accounts] = await Promise.all([
      this.prisma.account.count({ where }),
      this.prisma.account.findMany({
        where,
        include: { seller: true, icloudType: true },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: accounts,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const account = await this.prisma.account.findUnique({
      where: { id },
      include: { seller: true, icloudType: true },
    });
    if (!account) throw new NotFoundException(`Account #${id} not found`);
    return account;
  }

  async create(data: any) {
    return this.prisma.account.create({
      data,
      include: { seller: true, icloudType: true },
    });
  }

  async update(id: number, data: any) {
    try {
      return await this.prisma.account.update({
        where: { id },
        data,
        include: { seller: true, icloudType: true },
      });
    } catch {
      throw new NotFoundException(`Account #${id} not found`);
    }
  }

  async remove(id: number) {
    try {
      return await this.prisma.account.delete({ where: { id } });
    } catch {
      throw new NotFoundException(`Account #${id} not found`);
    }
  }

  async bulkDelete(ids: number[]) {
    const result = await this.prisma.account.deleteMany({
      where: { id: { in: ids } },
    });
    return { deleted: result.count };
  }

  async exportAccounts(exportDto: ExportAccountsDto) {
    const { idFrom, idTo, limit, icloudType, seller, checkLive, soldStatus, postAction, customer, dateSell, format, template, fields } = exportDto;

    const where: any = {};

    if (idFrom || idTo) {
      where.id = {};
      if (idFrom) where.id.gte = idFrom;
      if (idTo) where.id.lte = idTo;
    }
    if (icloudType) where.icloudType = { name: icloudType };
    if (seller) where.seller = { name: seller };
    if (checkLive) where.checkLive = checkLive;
    if (soldStatus) where.soldStatus = soldStatus;

    const accounts = await this.prisma.account.findMany({
      where,
      include: { seller: true, icloudType: true },
      take: limit || undefined,
      orderBy: { id: 'asc' },
    });

    if (postAction !== PostExportAction.NONE && accounts.length > 0) {
      const ids = accounts.map((a) => a.id);
      const updateData: any = {};

      switch (postAction) {
        case PostExportAction.MARK_SOLD:
          updateData.soldStatus = 'SOLD';
          if (customer) updateData.customer = customer;
          updateData.dateSell = dateSell ? new Date(dateSell) : new Date();
          break;
        case PostExportAction.MARK_CHECK:
          updateData.soldStatus = 'CHECK';
          break;
        case PostExportAction.MARK_REMOVE:
          updateData.soldStatus = 'REMOVE';
          break;
      }

      await this.prisma.account.updateMany({
        where: { id: { in: ids } },
        data: updateData,
      });
    }

    return this.formatExport(accounts, format, template, fields);
  }

  private formatExport(accounts: any[], format: ExportFormat, template?: string, fields?: string[]) {
    if (format === ExportFormat.JSON) {
      return { data: accounts };
    }

    const rows = accounts.map((account) => {
      if (template) {
        return this.applyTemplate(template, account);
      } else if (fields && fields.length > 0) {
        const row: any = {};
        fields.forEach((f) => { row[f] = account[f] || ''; });
        return row;
      } else {
        return {
          id: account.id,
          icloud: account.icloud,
          password: account.password,
          q1: account.q1,
          q2: account.q2,
          q3: account.q3,
          dob: account.dob || '',
          country: account.country || '',
          seller: account.seller?.name || '',
          icloudType: account.icloudType?.name || '',
          checkLive: account.checkLive,
          soldStatus: account.soldStatus,
        };
      }
    });

    if (format === ExportFormat.CSV) {
      if (typeof rows[0] === 'string') {
        return { data: rows.join('\n') };
      }
      const headers = Object.keys(rows[0] || {});
      const csvLines = [
        headers.join(','),
        ...rows.map((r: any) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
      ];
      return { data: csvLines.join('\n') };
    } else if (format === ExportFormat.TXT) {
      if (template) {
        return { data: (rows as string[]).join('\n') };
      }
      const headers = Object.keys(rows[0] || {});
      const lines = rows.map((r: any) => headers.map((h) => r[h] ?? '').join('|'));
      return { data: lines.join('\n') };
    }

    return { data: rows };
  }

  private applyTemplate(template: string, account: any): string {
    let result = template;
    const matches = template.match(/\{([^}]+)\}/g);
    if (matches) {
      matches.forEach((match) => {
        const field = match.slice(1, -1);
        let value = account[field];
        if (field === 'seller') value = account.seller?.name || '';
        else if (field === 'icloudType' || field === 'type') value = account.icloudType?.name || '';
        result = result.replace(match, value || '');
      });
    }
    return result;
  }

  async bulkCreate(accounts: any[]) {
    const results = { created: 0, skipped: 0, errors: [] as string[] };

    // Cache sellers and types to avoid repeated lookups
    const sellerCache = new Map<string, number>();
    const typeCache = new Map<string, number>();

    for (const acc of accounts) {
      try {
        const data: any = {
          icloud: acc.email || acc.icloud,
          password: acc.password || '',
          q1: acc.q1 || '',
          q2: acc.q2 || '',
          q3: acc.q3 || '',
        };

        if (!data.icloud) {
          results.errors.push(`Skipped: missing email`);
          results.skipped++;
          continue;
        }

        // DOB is String field — always keep raw text as-is
        if (acc.dob) data.dob = acc.dob;
        if (acc.country) data.country = acc.country;
        if (acc.checkLive) data.checkLive = acc.checkLive;
        if (acc.soldStatus) data.soldStatus = acc.soldStatus;
        if (acc.customer) data.customer = acc.customer;
        if (acc.info1) data.info1 = acc.info1;
        if (acc.info2) data.info2 = acc.info2;
        if (acc.info3) data.info3 = acc.info3;
        if (acc.garciaEric) data.garciaEric = acc.garciaEric;
        if (acc.afterCheck) data.afterCheck = acc.afterCheck;

        // DateTime fields — use smart parser, skip if unparseable
        if (acc.dateBuy) { const d = tryParseDate(acc.dateBuy); if (d) data.dateBuy = d; }
        if (acc.dateSell) { const d = tryParseDate(acc.dateSell); if (d) data.dateSell = d; }
        if (acc.warrantyDate) { const d = tryParseDate(acc.warrantyDate); if (d) data.warrantyDate = d; }
        if (acc.created) { const d = tryParseDate(acc.created); if (d) data.created = d; }
        if (acc.dateChange) { const d = tryParseDate(acc.dateChange); if (d) data.dateChange = d; }

        // Resolve seller by name (auto-create if needed)
        const sellerName = acc.seller || acc.sellerName;
        if (sellerName) {
          if (sellerCache.has(sellerName)) {
            data.sellerId = sellerCache.get(sellerName);
          } else {
            let seller = await this.prisma.seller.findUnique({ where: { name: sellerName } });
            if (!seller) {
              seller = await this.prisma.seller.create({ data: { name: sellerName } });
            }
            sellerCache.set(sellerName, seller.id);
            data.sellerId = seller.id;
          }
        } else if (acc.sellerId) {
          data.sellerId = parseInt(acc.sellerId);
        }

        // Resolve type by name (auto-create if needed)
        const typeName = acc.type || acc.icloudType || acc.typeName;
        if (typeName) {
          if (typeCache.has(typeName)) {
            data.icloudTypeId = typeCache.get(typeName);
          } else {
            let iType = await this.prisma.icloudType.findUnique({ where: { name: typeName } });
            if (!iType) {
              iType = await this.prisma.icloudType.create({ data: { name: typeName } });
            }
            typeCache.set(typeName, iType.id);
            data.icloudTypeId = iType.id;
          }
        } else if (acc.icloudTypeId) {
          data.icloudTypeId = parseInt(acc.icloudTypeId);
        }

        // Check duplicate
        const existing = await this.prisma.account.findUnique({ where: { icloud: data.icloud } });
        if (existing) {
          results.errors.push(`Skipped duplicate: ${data.icloud}`);
          results.skipped++;
          continue;
        }

        await this.prisma.account.create({ data });
        results.created++;
      } catch (error: any) {
        results.errors.push(`Error: ${acc.email || acc.icloud || 'unknown'} - ${error.message}`);
        results.skipped++;
      }
    }

    return results;
  }

  async batchUpdate(batchDto: BatchUpdateDto) {
    const { mode, liveDieUpdates, fullDataUpdates, customUpdate, emailListUpdate } = batchDto;
    const results: any = { updated: 0, notFound: 0, errors: [] };

    try {
      if (mode === UpdateMode.LIVE_DIE && liveDieUpdates) {
        for (const update of liveDieUpdates) {
          try {
            const updateData: any = { checkLive: update.status };
            if (update.password) updateData.password = update.password;

            const account = await this.prisma.account.updateMany({
              where: { icloud: update.email },
              data: updateData,
            });

            if (account.count > 0) results.updated++;
            else results.notFound++;
          } catch (error: any) {
            results.errors.push({ email: update.email, error: error.message });
          }
        }
      } else if (mode === UpdateMode.FULL_DATA && fullDataUpdates) {
        // Cache sellers and types to avoid repeated lookups
        const sellerCache = new Map<string, number>();
        const typeCache = new Map<string, number>();

        for (const update of fullDataUpdates) {
          try {
            const { email, seller, icloudType, dateBuy, dateSell, warrantyDate, created, dateChange, ...updateFields } = update as any;
            const cleanedData: any = {};

            // Handle simple string fields (dob stays as raw text)
            Object.entries(updateFields).forEach(([key, value]) => {
              if (value !== undefined && value !== null && value !== '') {
                cleanedData[key] = value;
              }
            });

            // Resolve seller by name
            if (seller) {
              if (sellerCache.has(seller)) {
                cleanedData.sellerId = sellerCache.get(seller);
              } else {
                let s = await this.prisma.seller.findUnique({ where: { name: seller } });
                if (!s) s = await this.prisma.seller.create({ data: { name: seller } });
                sellerCache.set(seller, s.id);
                cleanedData.sellerId = s.id;
              }
            }

            // Resolve type by name
            if (icloudType) {
              if (typeCache.has(icloudType)) {
                cleanedData.icloudTypeId = typeCache.get(icloudType);
              } else {
                let t = await this.prisma.icloudType.findUnique({ where: { name: icloudType } });
                if (!t) t = await this.prisma.icloudType.create({ data: { name: icloudType } });
                typeCache.set(icloudType, t.id);
                cleanedData.icloudTypeId = t.id;
              }
            }

            // DateTime fields — smart parse, skip if unparseable
            if (dateBuy) { const d = tryParseDate(dateBuy); if (d) cleanedData.dateBuy = d; }
            if (dateSell) { const d = tryParseDate(dateSell); if (d) cleanedData.dateSell = d; }
            if (warrantyDate) { const d = tryParseDate(warrantyDate); if (d) cleanedData.warrantyDate = d; }
            if (created) { const d = tryParseDate(created); if (d) cleanedData.created = d; }
            if (dateChange) { const d = tryParseDate(dateChange); if (d) cleanedData.dateChange = d; }

            if (Object.keys(cleanedData).length > 0) {
              const account = await this.prisma.account.updateMany({
                where: { icloud: email },
                data: cleanedData,
              });
              if (account.count > 0) results.updated++;
              else results.notFound++;
            }
          } catch (error: any) {
            results.errors.push({ email: update.email, error: error.message });
          }
        }
      } else if (mode === UpdateMode.CUSTOM && customUpdate) {
        const { ids, password, q1, q2, q3, dob, country, seller, icloudType, warrantyDate, checkLive, soldStatus, customer, dateBuy, dateSell, info1, info2, info3 } = customUpdate;
        const updateData: any = {};

        if (password !== undefined) updateData.password = password;
        if (q1 !== undefined) updateData.q1 = q1;
        if (q2 !== undefined) updateData.q2 = q2;
        if (q3 !== undefined) updateData.q3 = q3;
        if (dob !== undefined) updateData.dob = dob;
        if (country !== undefined) updateData.country = country;
        if (seller) {
          let s = await this.prisma.seller.findUnique({ where: { name: seller } });
          if (!s) s = await this.prisma.seller.create({ data: { name: seller } });
          updateData.sellerId = s.id;
        }
        if (icloudType) {
          let t = await this.prisma.icloudType.findUnique({ where: { name: icloudType } });
          if (!t) t = await this.prisma.icloudType.create({ data: { name: icloudType } });
          updateData.icloudTypeId = t.id;
        }
        if (warrantyDate) { const d = tryParseDate(warrantyDate); if (d) updateData.warrantyDate = d; }
        if (checkLive) updateData.checkLive = checkLive;
        if (soldStatus) updateData.soldStatus = soldStatus;
        if (customer !== undefined) updateData.customer = customer;
        if (dateBuy) { const d = tryParseDate(dateBuy); if (d) updateData.dateBuy = d; }
        if (dateSell) { const d = tryParseDate(dateSell); if (d) updateData.dateSell = d; }
        if (info1 !== undefined) updateData.info1 = info1;
        if (info2 !== undefined) updateData.info2 = info2;
        if (info3 !== undefined) updateData.info3 = info3;

        const result = await this.prisma.account.updateMany({
          where: { id: { in: ids } },
          data: updateData,
        });
        results.updated = result.count;
      } else if (mode === UpdateMode.EMAIL_LIST && emailListUpdate) {
        const { emails, password, q1, q2, q3, dob, country, seller, icloudType, warrantyDate, checkLive, soldStatus, customer, dateBuy, dateSell, info1, info2, info3 } = emailListUpdate;
        const updateData: any = {};

        if (password !== undefined) updateData.password = password;
        if (q1 !== undefined) updateData.q1 = q1;
        if (q2 !== undefined) updateData.q2 = q2;
        if (q3 !== undefined) updateData.q3 = q3;
        if (dob !== undefined) updateData.dob = dob;
        if (country !== undefined) updateData.country = country;
        if (seller) {
          let s = await this.prisma.seller.findUnique({ where: { name: seller } });
          if (!s) s = await this.prisma.seller.create({ data: { name: seller } });
          updateData.sellerId = s.id;
        }
        if (icloudType) {
          let t = await this.prisma.icloudType.findUnique({ where: { name: icloudType } });
          if (!t) t = await this.prisma.icloudType.create({ data: { name: icloudType } });
          updateData.icloudTypeId = t.id;
        }
        if (warrantyDate) { const d = tryParseDate(warrantyDate); if (d) updateData.warrantyDate = d; }
        if (checkLive) updateData.checkLive = checkLive;
        if (soldStatus) updateData.soldStatus = soldStatus;
        if (customer !== undefined) updateData.customer = customer;
        if (dateBuy) { const d = tryParseDate(dateBuy); if (d) updateData.dateBuy = d; }
        if (dateSell) { const d = tryParseDate(dateSell); if (d) updateData.dateSell = d; }
        if (info1 !== undefined) updateData.info1 = info1;
        if (info2 !== undefined) updateData.info2 = info2;
        if (info3 !== undefined) updateData.info3 = info3;

        // Clean emails and update by matching icloud field
        const cleanEmails = emails.map(e => e.trim().toLowerCase()).filter(e => e);
        const result = await this.prisma.account.updateMany({
          where: { icloud: { in: cleanEmails } },
          data: updateData,
        });
        results.updated = result.count;
        results.notFound = cleanEmails.length - result.count;
      }
    } catch (error: any) {
      throw new BadRequestException(`Batch update failed: ${error.message}`);
    }

    return results;
  }
}
