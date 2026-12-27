import { StorageConfig } from '../../../config/s3.config';
import { createStorage } from './storage.provider';
import { LocalStorage } from './local.storage';
import { CloudinaryStorage } from './cloudinary.storage';

function testConfig(overrides: Partial<StorageConfig> = {}): StorageConfig {
  return {
    driver: 'local',
    localPath: './test-uploads',
    publicBaseUrl: 'http://localhost:4000/uploads',
    cloudName: 'test-cloud',
    apiKey: 'test-key',
    apiSecret: 'test-secret',
    ...overrides,
  };
}

describe('createStorage', () => {
  it('builds a LocalStorage client when driver is local', () => {
    const storage = createStorage(testConfig({ driver: 'local' }));
    expect(storage.driver).toBe('local');
    expect(storage).toBeInstanceOf(LocalStorage);
    expect(storage.getPublicUrl('photos/test.jpg')).toBe(
      'http://localhost:4000/uploads/photos/test.jpg',
    );
  });

  it('builds a CloudinaryStorage client when driver is cloudinary', () => {
    const storage = createStorage(testConfig({ driver: 'cloudinary' }));
    expect(storage.driver).toBe('cloudinary');
    expect(storage).toBeInstanceOf(CloudinaryStorage);
  });

  it('rejects an unknown driver', () => {
    expect(() => createStorage(testConfig({ driver: 's3' as any }))).toThrow(
      /Unsupported storage driver/,
    );
  });
});
