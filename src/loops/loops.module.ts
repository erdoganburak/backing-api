import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoopEntity } from '../entities/loop.entity';

@Module({
  imports: [TypeOrmModule.forFeature([LoopEntity])],
  exports: [TypeOrmModule],
})
export class LoopsModule {}
