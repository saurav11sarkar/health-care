import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { DoctorService } from './doctor.service';

import type { Request } from 'express';
import pick from 'src/app/helper/pick';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { fileUpload } from 'src/app/helper/fileUpload';

@Controller('doctor')
export class DoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async getAllDoctors(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'name',
      'email',
      'contactNumber',
      'address',
      'registationNumber',
      'gender',
      'qualification',
      'currentWorkPlace',
      'designation',
      'doctorSpecialies',
    ]);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.doctorService.getAllDoctors(filters, options);

    return {
      message: 'Doctors retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('profilePhoto', fileUpload.uploadConfig))
  async updateDoctor(
    @Param('id') id: string,
    @Body() updateDoctorDto: UpdateDoctorDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const result = await this.doctorService.updateDoctor(
      id,
      updateDoctorDto,
      file,
    );

    return {
      message: 'Doctor updated successfully',
      data: result,
    };
  }
}
