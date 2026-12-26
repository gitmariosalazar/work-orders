import { Module } from '@nestjs/common';
import { KafkaServiceModule } from '../../../../../shared/kafka/kafka-service.module';
import { DatabasePersistenceModule } from '../../../../../shared/connections/database/database-persistence.module';
import { CREW_REPOSITORY_TOKEN } from '../../../domain/contracts/crew.interface.repository';
import { CrewService } from '../../../application/services/crew.service';
import { CrewController } from '../../controllers/crew.controller';
import { PostgresqlCrewPersistence } from '../../repositories/postgresql/persistence/postgresql.crew.persistence';

@Module({
  imports: [KafkaServiceModule, DatabasePersistenceModule],
  controllers: [CrewController],
  providers: [
    CrewService,
    {
      provide: CREW_REPOSITORY_TOKEN,
      useClass: PostgresqlCrewPersistence,
    },
  ],
  exports: [CrewService, CREW_REPOSITORY_TOKEN],
})
export class PostgreSqlCrewModule {}
