import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('styles')
export class StyleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  key: string; // rock_basic, rock_alt

  @Column()
  name: string; // "Rock", "Alt Rock"

  @Column()
  family: string; // rock

  @Column({ default: 4 })
  fillEvery: number; // 4. bar fill

  @CreateDateColumn()
  createdAt: Date;
}
