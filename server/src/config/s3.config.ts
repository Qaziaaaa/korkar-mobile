export type StorageDriver = 'local' | 'cloudinary';

export interface StorageConfig {
  driver: StorageDriver;
  publicBaseUrl?: string;
  localPath?: string;
  cloudName?: string;
  apiKey?: string;
  apiSecret?: string;
}

export default () => {
  const env = process.env.NODE_ENV ?? 'development';

  const driver: StorageDriver =
    (process.env.STORAGE_DRIVER as StorageDriver | undefined) ??
    (env === 'production' ? 'cloudinary' : 'local');

  const storageConfig: StorageConfig = {
    driver,
    publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL || undefined,
    localPath: process.env.STORAGE_LOCAL_PATH ?? './uploads',
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };

  return { storage: storageConfig };
};
