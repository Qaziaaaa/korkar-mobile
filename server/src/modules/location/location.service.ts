import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';

const LOCATION_CACHE_TTL_SECONDS = 600; // 10 minutes

@Injectable()
export class LocationService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async getActiveCities() {
    const cacheKey = 'perf:locations:cities:active';
    if (this.redis) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {}
      }
    }

    const result = await this.prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        nameUrdu: true,
        areas: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, nameUrdu: true },
        },
      },
    });

    if (this.redis) {
      await this.redis.set(cacheKey, JSON.stringify(result), LOCATION_CACHE_TTL_SECONDS);
    }
    return result;
  }

  async getActiveAreas(cityName?: string) {
    const normalizedCity = cityName?.trim().toLowerCase() || 'all';
    const cacheKey = `perf:locations:areas:${normalizedCity}`;
    if (this.redis) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {}
      }
    }

    const result = await this.prisma.area.findMany({
      where: {
        isActive: true,
        city: {
          isActive: true,
          ...(cityName ? { name: { equals: cityName, mode: 'insensitive' } } : {}),
        },
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        nameUrdu: true,
        cityId: true,
        city: { select: { id: true, name: true, nameUrdu: true } },
      },
    });

    if (this.redis) {
      await this.redis.set(cacheKey, JSON.stringify(result), LOCATION_CACHE_TTL_SECONDS);
    }
    return result;
  }
}
