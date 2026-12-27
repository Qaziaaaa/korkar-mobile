export interface StorageClient {
  readonly driver: 'local' | 'cloudinary';
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}
