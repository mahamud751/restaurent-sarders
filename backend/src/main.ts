import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as fs from 'fs';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Ensure uploads directory exists for static serving
  fs.mkdirSync(path.join(process.cwd(), 'uploads'), { recursive: true });

  const app = await NestFactory.create(AppModule);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Sarder's Kitchen POS API")
    .setDescription(
      "REST API & Realtime backend for Sarder's Kitchen Restaurant POS (Web, Mobile, Kitchen Display).",
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Health')
    .addTag('Auth')
    .addTag('Users')
    .addTag('Categories')
    .addTag('Menu Items')
    .addTag('Tables')
    .addTag('Customers')
    .addTag('Orders')
    .addTag('Reservations')
    .addTag('Inventory')
    .addTag('Discounts')
    .addTag('Expenses')
    .addTag('Reports')
    .addTag('Settings')
    .addTag('Activity Logs')
    .addTag('Uploads')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  app.enableShutdownHooks();

  const port = Number(process.env.PORT) || 4000;
  await app.listen(port);
  logger.log(`Restaurant POS API listening on http://localhost:${port}/api`);
  logger.log(`Swagger docs available at http://localhost:${port}/api/docs`);
}

bootstrap();
