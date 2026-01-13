import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RenderDto } from './dto/render.dto';

import { execFile } from 'child_process';
import { promisify } from 'util';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { StyleEntity } from 'src/entities/style.entity';
import { LoopEntity } from 'src/entities/loop.entity';

const execFileAsync = promisify(execFile);

// ✅ proje root (backing-api klasörü)
const BASE_DIR = path.resolve(process.cwd());

function chordRoot(chord: string) {
  return chord
    .trim()
    .replace(/maj|min|dim|aug|sus|add/gi, '')
    .replace(/[0-9]/g, '')
    .replace(/m\b/gi, '')
    .trim();
}

@Injectable()
export class RenderService {
  private outDir = path.join(BASE_DIR, 'data', 'output');

  constructor(
    @InjectRepository(StyleEntity) private stylesRepo: Repository<StyleEntity>,
    @InjectRepository(LoopEntity) private loopsRepo: Repository<LoopEntity>,
  ) {}

  private weightedPick<T extends { weight: number }>(items: T[]): T {
    if (items.length === 1) return items[0];
    const total = items.reduce((s, i) => s + (i.weight ?? 0), 0) || 1;
    let r = Math.random() * total;
    for (const it of items) {
      r -= (it.weight ?? 0);
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  }

  // ✅ Tek yerden path çöz
  private resolveLoopPath(fileKey: string) {
    // DB’de bazen boşluk/quote kalabiliyor
    const cleaned = fileKey.trim();

    if (path.isAbsolute(cleaned)) return cleaned;

    // "data/..." gibi relative ise BASE_DIR ile resolve et
    return path.resolve(BASE_DIR, cleaned);
  }

  async renderMp3(dto: RenderDto): Promise<string> {
    console.log('=== renderMp3 START ===');
    console.log('DTO:', JSON.stringify(dto, null, 2));
    
    const bpm = dto.bpm ?? 120;
    console.log('BPM:', bpm);

    const style = await this.stylesRepo.findOne({ where: { key: dto.style } });
    if (!style) throw new Error(`Style not found: ${dto.style}`);
    console.log('Style found:', style);

    const key = crypto
      .createHash('md5')
      .update(
        JSON.stringify({
          style: style.key,
          family: style.family,
          fillEvery: style.fillEvery,
          bpm,
          variation: dto.variation,
          chords: dto.chords,
        }),
      )
      .digest('hex');
    console.log('Cache key:', key);

    fs.mkdirSync(this.outDir, { recursive: true });

    const finalAbs = path.join(this.outDir, `${key}.mp3`);
    console.log('Final output path:', finalAbs);
    
    if (!dto.forceRender && fs.existsSync(finalAbs)) return finalAbs;
    
    console.log('File does not exist, starting render process...');

    const drumMain = await this.loopsRepo.find({
      where: { styleFamily: style.family, instrument: 'drums', variation: 'main', bpm, isActive: true },
    });

    const drumFill = await this.loopsRepo.find({
      where: { styleFamily: style.family, instrument: 'drums', variation: 'fill', bpm, isActive: true },
    });
    
    console.log('drumMain found:', drumMain.length, 'loops');
    console.log('drumFill found:', drumFill.length, 'loops');
    
    if (!drumMain.length) throw new Error(`No drum main loops for family=${style.family}`);
    if (!drumFill.length) throw new Error(`No drum fill loops for family=${style.family}`);
    const barWavsAbs: string[] = [];

    for (let i = 0; i < dto.chords.length; i++) {
      const barIndex = i + 1;
      const isFillBar = style.fillEvery > 0 && barIndex % style.fillEvery === 0;

      const drumLoop = this.weightedPick(isFillBar ? drumFill : drumMain);

      const root = chordRoot(dto.chords[i]);
      const bassCandidates = await this.loopsRepo.find({
        where: {
          styleFamily: style.family,
          instrument: 'bass',
          variation: dto.variation,
          chord: root,
          bpm,
          isActive: true,
        },
      });
      console.log(`Bar ${barIndex}: root=${root}, family=${style.family}, variation=${dto.variation}`);
      console.log('bassCandidates found:', bassCandidates.length);
      
      if (!bassCandidates.length) {
        throw new Error(`No bass loop for root=${root} family=${style.family} variation=${dto.variation}`);
      }

      const bassLoop = this.weightedPick(bassCandidates);
      console.log('Selected bass loop:', bassLoop.fileKey);

      const barWavAbs = path.join(this.outDir, `${key}.bar${barIndex}.wav`);

      // ✅ path fix: tek yerden resolve
      const drumsPathAbs = this.resolveLoopPath(drumLoop.fileKey);
      const bassPathAbs = this.resolveLoopPath(bassLoop.fileKey);
      
      console.log('Drums path:', drumsPathAbs);
      console.log('Bass path:', bassPathAbs);

      // ✅ file var mı kontrol (debug için çok faydalı)
      if (!fs.existsSync(drumsPathAbs)) throw new Error(`Drums file not found: ${drumsPathAbs}`);
      if (!fs.existsSync(bassPathAbs)) throw new Error(`Bass file not found: ${bassPathAbs}`);
      
      console.log('Both files exist, mixing...');

      await this.mixBarToWav({
        drumsPath: drumsPathAbs,
        bassPath: bassPathAbs,
        outAbs: barWavAbs,
        drumsGain: drumLoop.defaultGain ?? 1.0,
        bassGain: bassLoop.defaultGain ?? 1.0,
      });

      barWavsAbs.push(barWavAbs);
    }

    const concatWavAbs = path.join(this.outDir, `${key}.concat.wav`);
    await this.concatWavs(barWavsAbs, concatWavAbs);

    console.log('Encoding to MP3...');
    await this.encodeMp3(concatWavAbs, finalAbs, 192);

    // cleanup temps
    for (const f of barWavsAbs) try { fs.unlinkSync(f); } catch {}
    try { fs.unlinkSync(concatWavAbs); } catch {}

    console.log('=== renderMp3 COMPLETE ===');
    console.log('Final output:', finalAbs);
    return finalAbs;
  }

  private async mixBarToWav(opts: {
    drumsPath: string;
    bassPath: string;
    outAbs: string;
    drumsGain: number;
    bassGain: number;
  }) {
    const filter =
      `[0:a]volume=${opts.drumsGain}[d];` +
      `[1:a]volume=${opts.bassGain}[b];` +
      // ✅ normalize=0 bass’i gömmesin
      `[d][b]amix=inputs=2:normalize=0:dropout_transition=0[aout]`;

    const args = [
      '-v', 'error',
      '-i', opts.drumsPath,
      '-i', opts.bassPath,
      '-filter_complex', filter,
      '-map', '[aout]',
      '-ar', '44100',
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      '-y',
      opts.outAbs,
    ];

    await execFileAsync('ffmpeg', args);
  }

  private async concatWavs(filesAbs: string[], outAbs: string) {
    const listPath = path.join(this.outDir, `concat_${path.basename(outAbs)}.txt`);
    fs.writeFileSync(
      listPath,
      filesAbs.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8',
    );

    const args = ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c:a', 'pcm_s16le', '-y', outAbs];
    await execFileAsync('ffmpeg', args);

    try { fs.unlinkSync(listPath); } catch {}
  }

  private async encodeMp3(inWavAbs: string, outMp3Abs: string, kbps = 192) {
    const args = [
      '-v', 'error',
      '-i', inWavAbs,
      '-c:a', 'libmp3lame',
      '-b:a', `${kbps}k`,
      '-ar', '44100',
      '-ac', '2',
      '-y',
      outMp3Abs,
    ];

    await execFileAsync('ffmpeg', args);
  }
}
