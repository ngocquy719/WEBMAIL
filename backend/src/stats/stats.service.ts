import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      total,
      liveCount,
      dieCount,
      unlockCount,
      availableCount,
      soldCount,
      checkCount,
      removeCount,
      bySeller,
      byType,
    ] = await Promise.all([
      this.prisma.account.count(),
      this.prisma.account.count({ where: { checkLive: 'LIVE' } }),
      this.prisma.account.count({ where: { checkLive: 'DIE' } }),
      this.prisma.account.count({ where: { checkLive: 'UNLOCK' } }),
      this.prisma.account.count({ where: { soldStatus: 'AVAILABLE' } }),
      this.prisma.account.count({ where: { soldStatus: 'SOLD' } }),
      this.prisma.account.count({ where: { soldStatus: 'CHECK' } }),
      this.prisma.account.count({ where: { soldStatus: 'REMOVE' } }),
      this.getStatsBySeller(),
      this.getStatsByType(),
    ]);

    return {
      totalAccounts: total,
      checkLiveStats: {
        LIVE: liveCount,
        DIE: dieCount,
        UNLOCK: unlockCount,
      },
      soldStatusStats: {
        AVAILABLE: availableCount,
        SOLD: soldCount,
        CHECK: checkCount,
        REMOVE: removeCount,
      },
      sellerDistribution: bySeller,
      typeDistribution: byType,
    };
  }

  private async getStatsBySeller() {
    const results = await this.prisma.account.groupBy({
      by: ['sellerId'],
      _count: {
        id: true,
      },
    });

    // Enrich with seller names
    const enriched = await Promise.all(
      results.map(async (r) => {
        if (!r.sellerId) return { name: 'Unknown', count: r._count.id };

        const seller = await this.prisma.seller.findUnique({
          where: { id: r.sellerId },
        });

        return {
          name: seller?.name || 'Unknown',
          count: r._count.id,
        };
      }),
    );

    return enriched.sort((a, b) => b.count - a.count);
  }

  private async getStatsByType() {
    const results = await this.prisma.account.groupBy({
      by: ['icloudTypeId'],
      _count: {
        id: true,
      },
    });

    // Enrich with type names
    const enriched = await Promise.all(
      results.map(async (r) => {
        if (!r.icloudTypeId) return { name: 'Unknown', count: r._count.id };

        const icloudType = await this.prisma.icloudType.findUnique({
          where: { id: r.icloudTypeId },
        });

        return {
          name: icloudType?.name || 'Unknown',
          count: r._count.id,
        };
      }),
    );

    return enriched.sort((a, b) => b.count - a.count);
  }
}
