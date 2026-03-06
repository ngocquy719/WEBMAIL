import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SellersService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.seller.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async create(name: string) {
    return this.prisma.seller.create({
      data: { name },
    });
  }

  async update(id: number, name: string) {
    return this.prisma.seller.update({
      where: { id },
      data: { name },
    });
  }

  async remove(id: number) {
    return this.prisma.seller.delete({
      where: { id },
    });
  }
}
