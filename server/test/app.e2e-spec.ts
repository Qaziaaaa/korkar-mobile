import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AppValidationPipe } from '../src/common/pipes/validation.pipe';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';

describe('App E2E (System Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new AppValidationPipe());
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /api/v1/health returns service health payload', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    const body = res.body?.data ?? res.body;
    expect(body).toEqual(
      expect.objectContaining({
        status: 'ok',
        db: expect.any(String),
        redis: expect.any(String),
      }),
    );
  });

  it('GET /api/v1/auth/me rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('POST /api/v1/auth/admin/login rejects invalid credentials with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login')
      .send({ email: 'nonexistent@workerfix.pk', password: 'wrongpassword' })
      .expect(401);
  });
});
