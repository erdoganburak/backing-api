import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
} from 'typeorm';

@Entity('loops')
export class LoopEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  styleFamily: string; // rock

  @Column()
  instrument: string;

  @Column()
  variation: string;

  @Column({ nullable: true })
  chord: string; // bass için A, F vs

  @Column({ default: 120 })
  bpm: number;

  @Column()
  fileKey: string; // data/loops/rock/drums/main.wav

  @Column({ default: 100 })
  weight: number;

  @Column({ default: 1.0 })
  defaultGain: number;

  @Column({ default: true })
  isActive: boolean;
}
