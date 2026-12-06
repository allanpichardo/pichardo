import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "works" ADD COLUMN "hero_media_id" integer;
  ALTER TABLE "_works_v" ADD COLUMN "version_hero_media_id" integer;
  ALTER TABLE "events" ADD COLUMN "hero_media_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_hero_media_id" integer;
  ALTER TABLE "posts" ADD COLUMN "hero_media_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_hero_media_id" integer;
  ALTER TABLE "pages" ADD COLUMN "hero_media_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_hero_media_id" integer;
  ALTER TABLE "works" ADD CONSTRAINT "works_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_works_v" ADD CONSTRAINT "_works_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "works_hero_media_idx" ON "works" USING btree ("hero_media_id");
  CREATE INDEX "_works_v_version_version_hero_media_idx" ON "_works_v" USING btree ("version_hero_media_id");
  CREATE INDEX "events_hero_media_idx" ON "events" USING btree ("hero_media_id");
  CREATE INDEX "_events_v_version_version_hero_media_idx" ON "_events_v" USING btree ("version_hero_media_id");
  CREATE INDEX "posts_hero_media_idx" ON "posts" USING btree ("hero_media_id");
  CREATE INDEX "_posts_v_version_version_hero_media_idx" ON "_posts_v" USING btree ("version_hero_media_id");
  CREATE INDEX "pages_hero_media_idx" ON "pages" USING btree ("hero_media_id");
  CREATE INDEX "_pages_v_version_version_hero_media_idx" ON "_pages_v" USING btree ("version_hero_media_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "works" DROP CONSTRAINT "works_hero_media_id_media_id_fk";
  
  ALTER TABLE "_works_v" DROP CONSTRAINT "_works_v_version_hero_media_id_media_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT "events_hero_media_id_media_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_hero_media_id_media_id_fk";
  
  ALTER TABLE "posts" DROP CONSTRAINT "posts_hero_media_id_media_id_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT "_posts_v_version_hero_media_id_media_id_fk";
  
  ALTER TABLE "pages" DROP CONSTRAINT "pages_hero_media_id_media_id_fk";
  
  ALTER TABLE "_pages_v" DROP CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk";
  
  DROP INDEX "works_hero_media_idx";
  DROP INDEX "_works_v_version_version_hero_media_idx";
  DROP INDEX "events_hero_media_idx";
  DROP INDEX "_events_v_version_version_hero_media_idx";
  DROP INDEX "posts_hero_media_idx";
  DROP INDEX "_posts_v_version_version_hero_media_idx";
  DROP INDEX "pages_hero_media_idx";
  DROP INDEX "_pages_v_version_version_hero_media_idx";
  ALTER TABLE "works" DROP COLUMN "hero_media_id";
  ALTER TABLE "_works_v" DROP COLUMN "version_hero_media_id";
  ALTER TABLE "events" DROP COLUMN "hero_media_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_hero_media_id";
  ALTER TABLE "posts" DROP COLUMN "hero_media_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_hero_media_id";
  ALTER TABLE "pages" DROP COLUMN "hero_media_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hero_media_id";`)
}
