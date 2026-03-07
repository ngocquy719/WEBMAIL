import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class IcloudTypesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const types = await this.prisma.icloudType.findMany({
      orderBy: { name: 'asc' },
    });
    return types.map((t) => ({ ...t, keywords: JSON.parse(t.keywords || '[]') }));
  }

  async create(name: string, keywords: string[], color?: string) {
    return this.prisma.icloudType.create({
      data: {
        name,
        keywords: JSON.stringify(keywords || []),
        color: color || '#6b7280',
      },
    });
  }

  async update(id: number, name: string, keywords: string[], color?: string) {
    const data: any = {
      name,
      keywords: JSON.stringify(keywords || []),
    };
    if (color !== undefined) data.color = color;
    return this.prisma.icloudType.update({
      where: { id },
      data,
    });
  }

  async remove(id: number) {
    return this.prisma.icloudType.delete({
      where: { id },
    });
  }

  async searchByKeyword(keyword: string) {
    const all = await this.prisma.icloudType.findMany();
    const kw = keyword.toUpperCase();
    return all
      .filter((t) => {
        const arr: string[] = JSON.parse(t.keywords || '[]');
        return arr.some((k) => k.toUpperCase().includes(kw));
      })
      .map((t) => ({ ...t, keywords: JSON.parse(t.keywords || '[]') }));
  }
}
