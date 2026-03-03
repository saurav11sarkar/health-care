import { Injectable, NotFoundException } from '@nestjs/common';
import { title } from 'node:process';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { fileUpload } from 'src/app/helper/fileUpload';

@Injectable()
export class DoctorService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllDoctors(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const { searchTerm, ...filterData } = params;

    const andConditions: Prisma.DoctorWhereInput[] = [];
    const searchableFields = [
      'name',
      'email',
      'contactNumber',
      'address',
      'registationNumber',
      'qualification',
      'currentWorkPlace',
      'designation',
    ];

    if (searchTerm) {
      andConditions.push({
        OR: [
          ...searchableFields.map((field) => ({
            [field]: { contains: searchTerm, mode: 'insensitive' },
          })),
          {
            doctorSpecialies: {
              some: {
                specialies: {
                  title: {
                    contains: searchTerm,
                    mode: 'insensitive',
                  },
                },
              },
            },
          },
        ],
      });
    }

    if (Object.keys(filterData).length) {
      andConditions.push({
        AND: Object.entries(filterData).map(([field, value]) => ({
          [field]: { equals: value },
        })),
      });
    }

    const whereConditions: Prisma.DoctorWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const result = await this.prisma.doctor.findMany({
      where: whereConditions,
      skip: skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        doctorSpecialies: {
          include: {
            specialies: true,
          },
        },
      },
    });

    const total = await this.prisma.doctor.count({ where: whereConditions });

    return {
      data: result,
      meta: {
        total,
        page,
        limit,
      },
    };
  }

  async updateDoctor(
    id: string,
    updateDoctorDto: UpdateDoctorDto,
    file?: Express.Multer.File,
  ) {
    const doctor = await this.prisma.doctor.findUnique({ where: { id } });
    if (!doctor) throw new NotFoundException('Doctor profile not found');

    if (file) {
      const doctorImage = await fileUpload.uploadToCloudinary(file);
      updateDoctorDto.profilePhoto = doctorImage.url;
    }

    const { specialies, ...doctorData } = updateDoctorDto;

    const result = await this.prisma.$transaction(async (tnx) => {
      if (specialies?.length) {
        for (const s of specialies) {
          if (s.isDeleted) {
            // remove specialty
            await tnx.doctorSpecialies.deleteMany({
              where: { doctorId: id, specialiesId: s.specialtyId },
            });
          } else {
            // add specialty (skip if already exists)
            await tnx.doctorSpecialies.upsert({
              where: {
                specialiesId_doctorId: {
                  doctorId: id,
                  specialiesId: s.specialtyId,
                },
              },
              create: { doctorId: id, specialiesId: s.specialtyId },
              update: {}, // nothing to update
            });
          }
        }
      }

      const result = await tnx.doctor.update({
        where: { id },
        data: doctorData,
        include: {
          doctorSpecialies: {
            include: {
              specialies: true,
            },
          },
        },
      });

      return result;
    });

    return result;
  }

  async doctorSuggestion(payload: { symptoms: string }) {}
}
