import { Body, Controller, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import { RenderService } from './render.service';
import { RenderDto } from './dto/render.dto';

@Controller()
export class RenderController {
    constructor(private renderService: RenderService) { }

    @Post('render')
    @Post('render')
    async render(@Body() dto: RenderDto, @Res() res: Response) {
        const outAbs = await this.renderService.renderMp3(dto);

        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');

        return res.sendFile(outAbs);
    }
}
