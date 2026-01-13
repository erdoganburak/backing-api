import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StyleEntity } from '../entities/style.entity';

@Module({
  imports: [TypeOrmModule.forFeature([StyleEntity])],
  exports: [TypeOrmModule],
})
export class StylesModule {}
