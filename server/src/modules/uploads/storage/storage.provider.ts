import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageConfig } from '../../../config/s3.config';
import { StorageClient } from './storage.interface';
import { LocalStorage } from './local.storage';
import { CloudinaryStorage } from './cloudinary.storage';

export const STORAGE = Symbol('STORAGE');

export function createStorage(config: StorageConfig): StorageClient {
  if (config.driver === 'local') {
    return new LocalStorage(config);
  }
  if (config.driver === 'cloudinary') {
    return new CloudinaryStorage(config);
  }
  throw new Error(`Unsupported storage driver: ${String(config.driver)}`);
}

export const storageProvider: Provider = {
  provide: STORAGE,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => createStorage(config.get<StorageConfig>('storage')),
};
