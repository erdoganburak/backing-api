import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RenderController } from './render.controller';
import { RenderService } from './render.service';
import { LoopEntity } from '../entities/loop.entity';
import { StyleEntity } from '../entities/style.entity';

@Module({
  imports: [TypeOrmModule.forFeature([LoopEntity, StyleEntity])],
  controllers: [RenderController],
  providers: [RenderService],
})
export class RenderModule {}
