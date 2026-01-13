import { IsArray, IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class RenderDto {
  @IsString()
  style: string; // rock_alt

  @IsString()
  variation: string; // örn: "power" (gtr için), drums için main/fill seçimini biz yapacağız

  @IsOptional()
  @IsInt()
  bpm?: number;

  @IsArray()
  @IsString({ each: true })
  chords: string[]; // ["Am","F","G","E"]
  @IsBoolean()
  forceRender?: boolean; // ✅
}
