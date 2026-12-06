import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { DATE_RE } from '../utils/date';

@Injectable()
export class ParseDatePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!DATE_RE.test(value)) throw new BadRequestException('Date must be YYYY-MM-DD');
    return value;
  }
}
