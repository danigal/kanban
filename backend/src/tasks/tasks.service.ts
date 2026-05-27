import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: { projectId?: string; status?: TaskStatus }) {
    return this.prisma.task.findMany({
      where: {
        projectId: filters.projectId,
        status: filters.status,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async create(createTaskDto: CreateTaskDto) {
    return this.prisma.task.create({
      data: {
        ...createTaskDto,
        dueDate: createTaskDto.dueDate ? new Date(createTaskDto.dueDate) : undefined,
      },
    });
  }

  async update(id: string, updateTaskDto: UpdateTaskDto) {
    await this.ensureTask(id);

    return this.prisma.task.update({
      where: { id },
      data: this.toTaskUpdateData(updateTaskDto),
    });
  }

  async updateStatus(id: string, status: TaskStatus) {
    await this.ensureTask(id);

    return this.prisma.task.update({
      where: { id },
      data: { status },
    });
  }

  private async ensureTask(id: string) {
    const task = await this.prisma.task.findUnique({ where: { id }, select: { id: true } });

    if (!task) {
      throw new NotFoundException(`Task ${id} was not found`);
    }
  }

  private toTaskUpdateData(task: UpdateTaskDto): Prisma.TaskUncheckedUpdateInput {
    return {
      ...task,
      dueDate: task.dueDate ? new Date(task.dueDate) : task.dueDate,
    };
  }
}
