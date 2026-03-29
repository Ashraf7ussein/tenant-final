import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: RedisClientType | null = null;

  async onModuleInit() {
    this.client = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error', err);
    });

    await this.client.connect();
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }

  async get(key: string) {
    if (!this.client) {
      throw new Error('Redis client is not connected');
    }

    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    if (!this.client) {
      throw new Error('Redis client is not connected');
    }

    if (ttlSeconds) {
      await this.client.set(key, value, {
        EX: ttlSeconds,
      });
      return;
    }

    await this.client.set(key, value);
  }

  async del(key: string) {
    if (!this.client) {
      throw new Error('Redis client is not connected');
    }

    await this.client.del(key);
  }
}