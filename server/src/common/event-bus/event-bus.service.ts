import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkerFixDomainEvents, WorkerFixEventName } from './events';

// Thin typed wrapper over NestJS EventEmitter2.
// Modules emit domain events here; the Notifications module subscribes to them.
@Injectable()
export class EventBusService {
  constructor(private readonly emitter: EventEmitter2) {}

  emit<K extends WorkerFixEventName>(event: K, payload: WorkerFixDomainEvents[K]): boolean {
    return this.emitter.emit(event, payload);
  }

  on<K extends WorkerFixEventName>(
    event: K,
    handler: (payload: WorkerFixDomainEvents[K]) => void | Promise<void>,
  ): void {
    this.emitter.on(event, handler);
  }
}
