import { type ArgumentMetadata, Injectable, NotFoundException, type PipeTransform } from "@nestjs/common";
import { isValidId } from "../firebase/firestore.js";

/** Firestore document ids (case-sensitive). A malformed id can never match a document, so it is a 404. */
@Injectable()
export class IdPipe implements PipeTransform<string, string> {
  transform(value: string, _metadata: ArgumentMetadata): string {
    if (!isValidId(value)) throw new NotFoundException("Not found");
    return value;
  }
}

export const idParam = (): IdPipe => new IdPipe();
